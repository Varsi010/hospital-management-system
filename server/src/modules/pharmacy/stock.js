'use strict';

/**
 * Stock operations shared by pharmacy and prescription processing.
 * Must be called inside a transaction: batch rows are locked (FOR UPDATE) so
 * concurrent dispensing cannot oversell, and any failure rolls back everything.
 */
const ApiError = require('../../utils/api-error');
const { toSqlDate } = require('../../utils/dates');

/** Deducts stock from non-expired batches, earliest expiry first (FEFO). */
async function deductStock(trx, { medicineId, quantity, movementType, referenceType, referenceId, notes, userId }) {
  const medicine = await trx('medicines').where({ id: medicineId }).first('id', 'name', 'strength');
  if (!medicine) throw ApiError.notFound('Medicine not found');

  const batches = await trx('medicine_batches')
    .where({ medicine_id: medicineId })
    .where('quantity_available', '>', 0)
    .where('expiry_date', '>=', toSqlDate(new Date()))
    .orderBy([{ column: 'expiry_date', order: 'asc' }, { column: 'id', order: 'asc' }])
    .forUpdate();

  const available = batches.reduce((sum, b) => sum + Number(b.quantityAvailable), 0);
  if (available < quantity) {
    const label = [medicine.name, medicine.strength].filter(Boolean).join(' ');
    throw ApiError.conflict(
      `Insufficient stock for ${label}: requested ${quantity}, available ${available} (non-expired).`,
      'INSUFFICIENT_STOCK',
      { medicineId, requested: quantity, available }
    );
  }

  let remaining = quantity;
  for (const batch of batches) {
    if (remaining <= 0) break;
    const take = Math.min(Number(batch.quantityAvailable), remaining);
    const balance = Number(batch.quantityAvailable) - take;
    await trx('medicine_batches').where({ id: batch.id }).update({ quantity_available: balance });
    await trx('stock_movements').insert({
      medicine_id: medicineId,
      batch_id: batch.id,
      movement_type: movementType,
      quantity: -take,
      balance_after: balance,
      reference_type: referenceType ?? null,
      reference_id: referenceId ?? null,
      notes: notes ?? null,
      performed_by: userId,
    });
    remaining -= take;
  }
  return { deducted: quantity };
}

module.exports = { deductStock };
