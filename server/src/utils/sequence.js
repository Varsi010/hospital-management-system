'use strict';

/**
 * Generates human-readable unique numbers such as PAT-2026-000001 using the
 * `sequences` table. MUST be called inside a transaction (row is locked).
 */
async function nextNumber(trx, prefix, { yearly = true, pad = 6 } = {}) {
  const name = yearly ? `${prefix}-${new Date().getFullYear()}` : prefix;
  await trx.raw('INSERT IGNORE INTO sequences (name, current_value) VALUES (?, 0)', [name]);
  const row = await trx('sequences').where({ name }).forUpdate().first();
  // Works with both camelized (runtime) and raw (seed) knex instances.
  const current = Number(row.currentValue ?? row.current_value ?? 0);
  const next = current + 1;
  await trx('sequences').where({ name }).update({ current_value: next });
  return `${name}-${String(next).padStart(pad, '0')}`;
}

module.exports = { nextNumber };
