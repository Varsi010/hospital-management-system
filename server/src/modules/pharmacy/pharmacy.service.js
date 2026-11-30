'use strict';

const db = require('../../database/db');
const ApiError = require('../../utils/api-error');
const { config } = require('../../config/env');
const { paginate, like } = require('../../utils/pagination');
const { writeAudit } = require('../../utils/audit');
const { toSqlDate, toSqlDateTime, addDays } = require('../../utils/dates');

const STOCK_SQL = '(SELECT CAST(COALESCE(SUM(b.quantity_available), 0) AS SIGNED) FROM medicine_batches b WHERE b.medicine_id = m.id AND b.expiry_date >= ?)';
const EXPIRED_SQL = '(SELECT CAST(COALESCE(SUM(b.quantity_available), 0) AS SIGNED) FROM medicine_batches b WHERE b.medicine_id = m.id AND b.expiry_date < ?)';
const NEAREST_EXPIRY_SQL = '(SELECT MIN(b.expiry_date) FROM medicine_batches b WHERE b.medicine_id = m.id AND b.quantity_available > 0 AND b.expiry_date >= ?)';

function medicineQuery() {
  const today = toSqlDate(new Date());
  return db('medicines as m').select(
    'm.*',
    db.raw(`${STOCK_SQL} as stock_quantity`, [today]),
    db.raw(`${EXPIRED_SQL} as expired_quantity`, [today]),
    db.raw(`${NEAREST_EXPIRY_SQL} as nearest_expiry`, [today])
  );
}

async function listMedicines(q) {
  const today = toSqlDate(new Date());
  const query = medicineQuery();
  if (q.search) {
    const s = like(q.search);
    query.where((b) => b.where('m.name', 'like', s).orWhere('m.generic_name', 'like', s).orWhere('m.code', 'like', s));
  }
  if (q.form) query.where('m.form', q.form);
  if (q.status === 'active') query.where('m.is_active', true);
  if (q.status === 'inactive') query.where('m.is_active', false);
  if (q.stock === 'out') query.whereRaw(`${STOCK_SQL} = 0`, [today]);
  if (q.stock === 'low') query.whereRaw(`${STOCK_SQL} <= m.reorder_level`, [today]);
  if (q.stock === 'ok') query.whereRaw(`${STOCK_SQL} > m.reorder_level`, [today]);
  return paginate(
    query,
    q,
    { name: 'm.name', code: 'm.code', stock: 'stock_quantity', unitPrice: 'm.unit_price', nearestExpiry: 'nearest_expiry' },
    { by: 'name', dir: 'asc' }
  );
}

/** For prescription forms: active medicines with current stock. */
async function medicineOptions({ search }) {
  const q = medicineQuery().where('m.is_active', true).orderBy('m.name').limit(50);
  if (search) {
    const s = like(search);
    q.where((b) => b.where('m.name', 'like', s).orWhere('m.generic_name', 'like', s).orWhere('m.code', 'like', s));
  }
  return q;
}

async function getMedicine(id) {
  const medicine = await medicineQuery().where('m.id', id).first();
  if (!medicine) throw ApiError.notFound('Medicine not found');
  medicine.batches = await db('medicine_batches')
    .where({ medicine_id: id })
    .select('*')
    .orderBy([{ column: 'expiry_date', order: 'asc' }]);
  medicine.recentMovements = await db('stock_movements as sm')
    .leftJoin('medicine_batches as b', 'b.id', 'sm.batch_id')
    .leftJoin('users as u', 'u.id', 'sm.performed_by')
    .where('sm.medicine_id', id)
    .select('sm.*', 'b.batch_no', 'u.full_name as performed_by_name')
    .orderBy('sm.id', 'desc')
    .limit(25);
  return medicine;
}

async function assertUniqueCode(code, excludeId) {
  const q = db('medicines').where({ code });
  if (excludeId) q.whereNot('id', excludeId);
  if (await q.first('id')) throw ApiError.conflict('Medicine code already exists.', 'DUPLICATE', [{ field: 'code', message: 'Code already exists' }]);
}

function medicineRow(data) {
  const row = {
    code: data.code,
    name: data.name,
    generic_name: data.genericName ?? null,
    form: data.form,
    strength: data.strength ?? null,
    unit: data.unit,
    unit_price: data.unitPrice,
    reorder_level: data.reorderLevel,
  };
  if (data.isActive !== undefined) row.is_active = data.isActive;
  return row;
}

async function createMedicine(data, ctx) {
  await assertUniqueCode(data.code);
  const id = await db.transaction(async (trx) => {
    const [newId] = await trx('medicines').insert(medicineRow(data));
    await writeAudit(trx, ctx, 'MEDICINE_CREATED', 'medicine', newId, { code: data.code });
    return newId;
  });
  return getMedicine(id);
}

async function updateMedicine(id, data, ctx) {
  const existing = await db('medicines').where({ id }).first();
  if (!existing) throw ApiError.notFound('Medicine not found');
  await assertUniqueCode(data.code, id);
  await db.transaction(async (trx) => {
    await trx('medicines').where({ id }).update(medicineRow(data));
    await writeAudit(trx, ctx, 'MEDICINE_UPDATED', 'medicine', id, existing.unitPrice !== data.unitPrice ? { unitPrice: { from: existing.unitPrice, to: data.unitPrice } } : undefined);
  });
  return getMedicine(id);
}

/** Receive stock into a (new or existing) batch. */
async function stockIn(medicineId, data, ctx) {
  if (data.expiryDate <= toSqlDate(new Date())) {
    throw ApiError.validation('Expired stock cannot be received.', [{ field: 'expiryDate', message: 'Expiry date must be in the future' }]);
  }
  await db.transaction(async (trx) => {
    const medicine = await trx('medicines').where({ id: medicineId }).forUpdate().first('id');
    if (!medicine) throw ApiError.notFound('Medicine not found');
    const existing = await trx('medicine_batches').where({ medicine_id: medicineId, batch_no: data.batchNo }).forUpdate().first();
    let batchId;
    let balance;
    if (existing) {
      if (existing.expiryDate !== data.expiryDate) {
        throw ApiError.conflict('This batch number already exists with a different expiry date.', 'BATCH_MISMATCH', [
          { field: 'batchNo', message: `Existing batch expires on ${existing.expiryDate}` },
        ]);
      }
      batchId = existing.id;
      balance = Number(existing.quantityAvailable) + data.quantity;
      await trx('medicine_batches').where({ id: batchId }).update({
        quantity_received: Number(existing.quantityReceived) + data.quantity,
        quantity_available: balance,
      });
    } else {
      balance = data.quantity;
      [batchId] = await trx('medicine_batches').insert({
        medicine_id: medicineId,
        batch_no: data.batchNo,
        expiry_date: data.expiryDate,
        quantity_received: data.quantity,
        quantity_available: data.quantity,
        cost_price: data.costPrice ?? null,
        supplier: data.supplier ?? null,
        received_at: toSqlDateTime(new Date()),
        created_by: ctx.user.id,
      });
    }
    await trx('stock_movements').insert({
      medicine_id: medicineId,
      batch_id: batchId,
      movement_type: 'STOCK_IN',
      quantity: data.quantity,
      balance_after: balance,
      reference_type: 'BATCH',
      reference_id: batchId,
      notes: data.notes ?? (data.supplier ? `Supplier: ${data.supplier}` : null),
      performed_by: ctx.user.id,
    });
    await writeAudit(trx, ctx, 'STOCK_RECEIVED', 'medicine', medicineId, { batchNo: data.batchNo, quantity: data.quantity });
  });
  return getMedicine(medicineId);
}

/** Manual adjustments (count corrections, damage, expired removal). */
async function adjustStock(medicineId, data, ctx) {
  await db.transaction(async (trx) => {
    const batch = await trx('medicine_batches').where({ id: data.batchId, medicine_id: medicineId }).forUpdate().first();
    if (!batch) throw ApiError.validation('Batch not found for this medicine.', [{ field: 'batchId', message: 'Batch not found' }]);
    const current = Number(batch.quantityAvailable);
    const isOut = data.adjustmentType !== 'ADJUSTMENT_IN';
    if (isOut && data.quantity > current) {
      throw ApiError.conflict(`Cannot remove ${data.quantity}; only ${current} available in batch ${batch.batchNo}.`, 'INSUFFICIENT_STOCK', [
        { field: 'quantity', message: `Maximum ${current}` },
      ]);
    }
    const balance = isOut ? current - data.quantity : current + data.quantity;
    await trx('medicine_batches').where({ id: batch.id }).update({ quantity_available: balance });
    await trx('stock_movements').insert({
      medicine_id: medicineId,
      batch_id: batch.id,
      movement_type: data.adjustmentType,
      quantity: isOut ? -data.quantity : data.quantity,
      balance_after: balance,
      reference_type: 'ADJUSTMENT',
      notes: data.reason,
      performed_by: ctx.user.id,
    });
    await writeAudit(trx, ctx, 'STOCK_ADJUSTED', 'medicine', medicineId, { batchNo: batch.batchNo, type: data.adjustmentType, quantity: data.quantity, reason: data.reason });
  });
  return getMedicine(medicineId);
}

async function listMovements(q) {
  const query = db('stock_movements as sm')
    .join('medicines as m', 'm.id', 'sm.medicine_id')
    .leftJoin('medicine_batches as b', 'b.id', 'sm.batch_id')
    .leftJoin('users as u', 'u.id', 'sm.performed_by')
    .select('sm.*', 'm.code as medicine_code', 'm.name as medicine_name', 'm.strength', 'm.unit', 'b.batch_no', 'u.full_name as performed_by_name');
  if (q.medicineId) query.where('sm.medicine_id', q.medicineId);
  if (q.movementType) query.where('sm.movement_type', q.movementType);
  if (q.dateFrom) query.where('sm.created_at', '>=', `${q.dateFrom} 00:00:00`);
  if (q.dateTo) query.where('sm.created_at', '<=', `${q.dateTo} 23:59:59`);
  if (q.search) {
    const s = like(q.search);
    query.where((b) => b.where('m.name', 'like', s).orWhere('m.code', 'like', s).orWhere('b.batch_no', 'like', s));
  }
  return paginate(query, q, { createdAt: 'sm.created_at', medicine: 'm.name', type: 'sm.movement_type' }, { by: 'createdAt', dir: 'desc' });
}

/** Low-stock, near-expiry and expired alerts. */
async function alerts() {
  const today = toSqlDate(new Date());
  const horizon = toSqlDate(addDays(new Date(), config.app.nearExpiryDays));
  const lowStock = await medicineQuery()
    .where('m.is_active', true)
    .whereRaw(`${STOCK_SQL} <= m.reorder_level`, [today])
    .orderBy('stock_quantity', 'asc');
  const batchQuery = () =>
    db('medicine_batches as b')
      .join('medicines as m', 'm.id', 'b.medicine_id')
      .where('b.quantity_available', '>', 0)
      .select('b.id', 'b.batch_no', 'b.expiry_date', 'b.quantity_available', 'm.id as medicine_id', 'm.code', 'm.name', 'm.strength', 'm.unit')
      .orderBy('b.expiry_date', 'asc');
  const nearExpiry = await batchQuery().where('b.expiry_date', '>=', today).where('b.expiry_date', '<=', horizon);
  const expired = await batchQuery().where('b.expiry_date', '<', today);
  return { nearExpiryDays: config.app.nearExpiryDays, lowStock, nearExpiry, expired };
}

module.exports = { listMedicines, medicineOptions, getMedicine, createMedicine, updateMedicine, stockIn, adjustStock, listMovements, alerts };
