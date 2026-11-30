'use strict';

const { toCents, fromCents, lineTotalCents } = require('../../src/utils/money');

describe('money helpers (decimal-safe)', () => {
  test('converts decimal strings to integer cents', () => {
    expect(toCents('1500.00')).toBe(150000);
    expect(toCents('0.1')).toBe(10);
    expect(toCents('19.99')).toBe(1999);
    expect(toCents(25)).toBe(2500);
    expect(toCents('')).toBe(0);
    expect(toCents(null)).toBe(0);
    expect(toCents('-5.50')).toBe(-550);
  });

  test('converts cents back to 2-decimal strings', () => {
    expect(fromCents(150000)).toBe('1500.00');
    expect(fromCents(5)).toBe('0.05');
    expect(fromCents(0)).toBe('0.00');
    expect(fromCents(-550)).toBe('-5.50');
  });

  test('avoids floating point errors', () => {
    // 0.1 + 0.2 !== 0.3 in floating point, but is exact in cents
    expect(fromCents(toCents('0.1') + toCents('0.2'))).toBe('0.30');
    expect(fromCents(lineTotalCents('19.99', 3))).toBe('59.97');
  });
});
