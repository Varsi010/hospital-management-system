'use strict';

const db = require('../../database/db');
const ApiError = require('../../utils/api-error');
const { paginate, like } = require('../../utils/pagination');
const { writeAudit } = require('../../utils/audit');
const { nextNumber } = require('../../utils/sequence');
const { toSqlDate, toSqlDateTime } = require('../../utils/dates');
const { deductStock } = require('../pharmacy/stock');

function baseQuery() {
  return db('prescriptions as rx')
    .join('patients as p', 'p.id', 'rx.patient_id')
    .join('doctors as doc', 'doc.id', 'rx.doctor_id')
    .join('employees as e', 'e.id', 'doc.employee_id')
    .select(
      'rx.*',
      'p.patient_no',
      'p.first_name as patient_first_name',
      'p.last_name as patient_last_name',
      'p.allergies as patient_allergies',
      'p.date_of_birth as patient_date_of_birth',
      'p.gender as patient_gender',
      'e.first_name as doctor_first_name',
      'e.last_name as doctor_last_name',
      'doc.license_no',
      db.raw('(SELECT COUNT(*) FROM prescription_items i WHERE i.prescription_id = rx.id) as item_count')
    );
}

async function list(q) {
  const query = baseQuery();
  if (q.status) query.where('rx.status', q.status);
  if (q.pendingOnly) query.whereIn('rx.status', ['PENDING', 'PARTIALLY_DISPENSED']);
  if (q.patientId) query.where('rx.patient_id', q.patientId);
  if (q.doctorId) query.where('rx.doctor_id', q.doctorId);
  if (q.dateFrom) query.where('rx.created_at', '>=', `${q.dateFrom} 00:00:00`);
  if (q.dateTo) query.where('rx.created_at', '<=', `${q.dateTo} 23:59:59`);
  if (q.search) {
    const s = like(q.search);
    query.where((b) =>
      b.where('rx.prescription_no', 'like', s).orWhere('p.patient_no', 'like', s).orWhereRaw("CONCAT(p.first_name, ' ', p.last_name) LIKE ?", [s])
    );
  }
  return paginate(query, q, { createdAt: 'rx.created_at', status: 'rx.status', prescriptionNo: 'rx.prescription_no' }, { by: 'createdAt', dir: 'desc' });
}

async function getById(id) {
  const rx = await baseQuery()
    .leftJoin('users as du', 'du.id', 'rx.last_dispensed_by')
    .select('du.full_name as last_dispensed_by_name')
    .where('rx.id', id)
    .first();
  if (!rx) throw ApiError.notFound('Prescription not found');
  const today = toSqlDate(new Date());
  rx.items = await db('prescription_items as i')
    .join('medicines as m', 'm.id', 'i.medicine_id')
    .where('i.prescription_id', id)
    .select(
      'i.*',
      'm.code as medicine_code',
      'm.name as medicine_name',
      'm.strength',
      'm.form',
      'm.unit',
      db.raw(
        '(SELECT CAST(COALESCE(SUM(b.quantity_available), 0) AS SIGNED) FROM medicine_batches b WHERE b.medicine_id = m.id AND b.expiry_date >= ?) as stock_available',
        [today]
      )
    )
    .orderBy('i.id');
  return rx;
}

async function create(data, ctx) {
  if (!ctx.user.doctorId) {
    throw ApiError.forbidden('Only user accounts linked to a doctor profile can write prescriptions.', 'DOCTOR_PROFILE_REQUIRED');
  }
  const patient = await db('patients').where({ id: data.patientId }).first('id', 'is_active');
  if (!patient || !patient.isActive) throw ApiError.validation('Patient not found or archived.', [{ field: 'patientId', message: 'Patient not found' }]);
  if (data.medicalRecordId) {
    const rec = await db('medical_records').where({ id: data.medicalRecordId }).first('patient_id');
    if (!rec || rec.patientId !== data.patientId) throw ApiError.validation('Medical record does not belong to this patient.');
  }
  const medicineIds = [...new Set(data.items.map((i) => i.medicineId))];
  if (medicineIds.length !== data.items.length) {
    throw ApiError.validation('Each medicine can only appear once per prescription.', [{ field: 'items', message: 'Duplicate medicine' }]);
  }
  const medicines = await db('medicines').whereIn('id', medicineIds).where('is_active', true).select('id', 'unit_price');
  if (medicines.length !== medicineIds.length) {
    throw ApiError.validation('One or more medicines are unavailable.', [{ field: 'items', message: 'Invalid medicine selection' }]);
  }
  const priceById = new Map(medicines.map((m) => [m.id, m.unitPrice]));

  const id = await db.transaction(async (trx) => {
    const prescriptionNo = await nextNumber(trx, 'RX');
    const [newId] = await trx('prescriptions').insert({
      prescription_no: prescriptionNo,
      patient_id: data.patientId,
      doctor_id: ctx.user.doctorId,
      medical_record_id: data.medicalRecordId ?? null,
      status: 'PENDING',
      notes: data.notes ?? null,
      created_by: ctx.user.id,
    });
    await trx('prescription_items').insert(
      data.items.map((i) => ({
        prescription_id: newId,
        medicine_id: i.medicineId,
        dosage: i.dosage,
        frequency: i.frequency,
        duration_days: i.durationDays ?? null,
        quantity: i.quantity,
        quantity_dispensed: 0,
        unit_price: priceById.get(i.medicineId),
        instructions: i.instructions ?? null,
      }))
    );
    await writeAudit(trx, ctx, 'PRESCRIPTION_CREATED', 'prescription', newId, { prescriptionNo, items: data.items.length });
    return newId;
  });
  return getById(id);
}

async function cancel(id, reason, ctx) {
  await db.transaction(async (trx) => {
    const rx = await trx('prescriptions').where({ id }).forUpdate().first();
    if (!rx) throw ApiError.notFound('Prescription not found');
    if (rx.status !== 'PENDING') throw ApiError.conflict('Only prescriptions that have not been dispensed can be cancelled.', 'INVALID_STATUS');
    if (rx.doctorId !== ctx.user.doctorId) throw ApiError.forbidden('Only the prescribing doctor can cancel this prescription.');
    await trx('prescriptions').where({ id }).update({ status: 'CANCELLED', cancel_reason: reason });
    await writeAudit(trx, ctx, 'PRESCRIPTION_CANCELLED', 'prescription', id);
  });
  return getById(id);
}

/**
 * Dispense (fully or partially). Runs in ONE transaction: if any line has
 * insufficient stock, nothing is dispensed and no stock changes are saved.
 */
async function dispense(id, { items }, ctx) {
  await db.transaction(async (trx) => {
    const rx = await trx('prescriptions').where({ id }).forUpdate().first();
    if (!rx) throw ApiError.notFound('Prescription not found');
    if (!['PENDING', 'PARTIALLY_DISPENSED'].includes(rx.status)) {
      throw ApiError.conflict(`This prescription is ${rx.status.replace('_', ' ').toLowerCase()} and cannot be dispensed.`, 'INVALID_STATUS');
    }
    const lines = await trx('prescription_items').where({ prescription_id: id }).forUpdate();
    const byId = new Map(lines.map((l) => [l.id, l]));
    let dispensedSomething = false;
    const summary = [];

    for (const entry of items) {
      if (!entry.quantity) continue;
      const line = byId.get(entry.prescriptionItemId);
      if (!line) throw ApiError.validation('A dispensing line does not belong to this prescription.');
      const remaining = Number(line.quantity) - Number(line.quantityDispensed);
      if (entry.quantity > remaining) {
        throw ApiError.validation(`Cannot dispense ${entry.quantity}; only ${remaining} remaining for this item.`, [
          { field: `items.${entry.prescriptionItemId}`, message: `Maximum ${remaining}` },
        ]);
      }
      await deductStock(trx, {
        medicineId: line.medicineId,
        quantity: entry.quantity,
        movementType: 'DISPENSE',
        referenceType: 'PRESCRIPTION',
        referenceId: id,
        notes: rx.prescriptionNo,
        userId: ctx.user.id,
      });
      line.quantityDispensed = Number(line.quantityDispensed) + entry.quantity;
      await trx('prescription_items').where({ id: line.id }).update({ quantity_dispensed: line.quantityDispensed });
      dispensedSomething = true;
      summary.push({ itemId: line.id, quantity: entry.quantity });
    }
    if (!dispensedSomething) throw ApiError.validation('Enter a quantity for at least one item.');

    const complete = lines.every((l) => Number(l.quantityDispensed) >= Number(l.quantity));
    await trx('prescriptions').where({ id }).update({
      status: complete ? 'DISPENSED' : 'PARTIALLY_DISPENSED',
      dispensed_at: toSqlDateTime(new Date()),
      last_dispensed_by: ctx.user.id,
    });
    await writeAudit(trx, ctx, 'PRESCRIPTION_DISPENSED', 'prescription', id, { lines: summary, complete });
  });
  return getById(id);
}

module.exports = { list, getById, create, cancel, dispense };
