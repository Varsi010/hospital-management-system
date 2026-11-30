'use strict';

const { dateTimeString, money, optionalText, timeString, dateString } = require('../../src/utils/validators');
const { passwordSchema, hashPassword, verifyPassword, generatePassword } = require('../../src/utils/password');
const { daysBetweenInclusive, parseSqlDateTime, toSqlDateTime } = require('../../src/utils/dates');

describe('validators', () => {
  test('normalises datetime-local values', () => {
    expect(dateTimeString.parse('2026-05-01T09:30')).toBe('2026-05-01 09:30:00');
    expect(dateTimeString.parse('2026-05-01 09:30:15')).toBe('2026-05-01 09:30:15');
    expect(dateTimeString.safeParse('2026-02-30T09:30').success).toBe(false);
  });

  test('validates dates and times', () => {
    expect(dateString.safeParse('2026-12-31').success).toBe(true);
    expect(dateString.safeParse('2026-13-01').success).toBe(false);
    expect(timeString.parse('08:15')).toBe('08:15:00');
    expect(timeString.safeParse('25:00').success).toBe(false);
  });

  test('money accepts up to two decimals only', () => {
    expect(money.parse('1500')).toBe('1500');
    expect(money.parse(12.5)).toBe('12.5');
    expect(money.safeParse('12.345').success).toBe(false);
    expect(money.safeParse('-5').success).toBe(false);
    expect(money.safeParse('abc').success).toBe(false);
  });

  test('optional text converts empty strings to null', () => {
    expect(optionalText(10).parse('')).toBeNull();
    expect(optionalText(10).parse('  hi ')).toBe('hi');
    expect(optionalText(10).parse(undefined)).toBeUndefined();
  });
});

describe('password handling', () => {
  test('policy requires length, a letter and a number', () => {
    expect(passwordSchema.safeParse('short1').success).toBe(false);
    expect(passwordSchema.safeParse('longpassword').success).toBe(false);
    expect(passwordSchema.safeParse('12345678').success).toBe(false);
    expect(passwordSchema.safeParse('Hospital2026').success).toBe(true);
  });

  test('generated passwords satisfy the policy', () => {
    for (let i = 0; i < 20; i += 1) {
      expect(passwordSchema.safeParse(generatePassword()).success).toBe(true);
    }
  });

  test('passwords are hashed with bcrypt, never stored in plain text', async () => {
    const hash = await hashPassword('Hospital2026');
    expect(hash).not.toContain('Hospital2026');
    expect(hash.startsWith('$2')).toBe(true);
    await expect(verifyPassword('Hospital2026', hash)).resolves.toBe(true);
    await expect(verifyPassword('wrong-password1', hash)).resolves.toBe(false);
  });
});

describe('date helpers', () => {
  test('counts inclusive days', () => {
    expect(daysBetweenInclusive('2026-01-01', '2026-01-01')).toBe(1);
    expect(daysBetweenInclusive('2026-01-30', '2026-02-02')).toBe(4);
  });

  test('round-trips SQL datetime strings in local time', () => {
    expect(toSqlDateTime(parseSqlDateTime('2026-03-04 05:06:07'))).toBe('2026-03-04 05:06:07');
  });
});
