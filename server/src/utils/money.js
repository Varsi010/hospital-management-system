'use strict';

/**
 * Decimal-safe money helpers. All arithmetic is done in integer cents; values
 * are stored in MySQL as DECIMAL(12,2) and travel as strings ("1500.00").
 */
function toCents(value) {
  if (value === null || value === undefined || value === '') return 0;
  const s = String(value).trim();
  const negative = s.startsWith('-');
  const abs = negative ? s.slice(1) : s;
  const [whole, frac = ''] = abs.split('.');
  const cents = parseInt(whole || '0', 10) * 100 + parseInt((frac + '00').slice(0, 2), 10);
  return negative ? -cents : cents;
}

function fromCents(cents) {
  const negative = cents < 0;
  const abs = Math.abs(Math.round(cents));
  const s = `${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
  return negative ? `-${s}` : s;
}

/** unit price (string/number) x integer quantity -> cents */
function lineTotalCents(unitPrice, quantity) {
  return toCents(unitPrice) * Number(quantity);
}

module.exports = { toCents, fromCents, lineTotalCents };
