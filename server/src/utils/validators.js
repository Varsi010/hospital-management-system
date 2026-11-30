'use strict';

/**
 * Reusable zod building blocks for request validation.
 * Empty strings coming from HTML forms are normalised to null.
 */
const { z } = require('zod');
const { isValidDateString } = require('./dates');

const emptyToNull = (v) => (typeof v === 'string' && v.trim() === '' ? null : v);
const toBool = (v) => {
  if (v === 'true' || v === '1' || v === 1) return true;
  if (v === 'false' || v === '0' || v === 0) return false;
  if (v === '') return undefined;
  return v;
};

const requiredText = (max = 255, message = 'This field is required') =>
  z
    .string({ required_error: message, invalid_type_error: message })
    .trim()
    .min(1, message)
    .max(max, `Must be at most ${max} characters`);

const optionalText = (max = 255) =>
  z.preprocess(
    emptyToNull,
    z.string().trim().max(max, `Must be at most ${max} characters`).nullable().optional()
  );

const id = z.coerce.number({ invalid_type_error: 'Invalid id' }).int().positive('Invalid id');
const optionalId = z.preprocess(emptyToNull, z.coerce.number().int().positive().nullable().optional());

const dateString = z
  .string({ required_error: 'Date is required' })
  .trim()
  .refine(isValidDateString, 'Enter a valid date (YYYY-MM-DD)');
const optionalDate = z.preprocess(emptyToNull, dateString.nullable().optional());

const timeString = z
  .string({ required_error: 'Time is required' })
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'Enter a valid time (HH:MM)')
  .transform((v) => (v.length === 5 ? `${v}:00` : v));
const optionalTime = z.preprocess(emptyToNull, timeString.nullable().optional());

const dateTimeString = z
  .string({ required_error: 'Date and time are required' })
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?$/, 'Enter a valid date and time')
  .transform((v) => {
    const s = v.replace('T', ' ');
    return s.length === 16 ? `${s}:00` : s;
  })
  .refine((v) => isValidDateString(v.slice(0, 10)), 'Enter a valid date and time');
const optionalDateTime = z.preprocess(emptyToNull, dateTimeString.nullable().optional());

const money = z.preprocess(
  (v) => (typeof v === 'number' ? String(v) : v),
  z
    .string({ required_error: 'Amount is required', invalid_type_error: 'Enter a valid amount' })
    .trim()
    .regex(/^\d{1,10}(\.\d{1,2})?$/, 'Enter a valid amount (up to 2 decimal places)')
);

const boolean = z.preprocess(toBool, z.boolean());
const optionalBoolean = z.preprocess(toBool, z.boolean().optional());

const positiveInt = (label = 'Value', max = 1000000) =>
  z.coerce
    .number({ invalid_type_error: `${label} must be a number` })
    .int(`${label} must be a whole number`)
    .min(1, `${label} must be at least 1`)
    .max(max, `${label} is too large`);

const email = z.preprocess(
  emptyToNull,
  z.string().trim().toLowerCase().email('Enter a valid email address').max(150).nullable().optional()
);

const PHONE_RE = /^[+0-9()\-\s]{7,20}$/;
const phone = (required = false) =>
  required
    ? z
        .string({ required_error: 'Phone number is required' })
        .trim()
        .min(1, 'Phone number is required')
        .regex(PHONE_RE, 'Enter a valid phone number')
    : z.preprocess(emptyToNull, z.string().trim().regex(PHONE_RE, 'Enter a valid phone number').nullable().optional());

const idParams = z.object({ id });

/** Standard list query: pagination + search + sorting (+ module-specific extras). */
const listQuery = (extra = {}) =>
  z.object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
    search: optionalText(100),
    sortBy: optionalText(50),
    sortDir: z.preprocess(emptyToNull, z.enum(['asc', 'desc']).nullable().optional()),
    ...extra,
  });

const dateRangeQuery = (extra = {}) =>
  z
    .object({ dateFrom: optionalDate, dateTo: optionalDate, ...extra })
    .refine((q) => !q.dateFrom || !q.dateTo || q.dateFrom <= q.dateTo, {
      message: 'Start date must be on or before end date',
      path: ['dateTo'],
    });

module.exports = {
  z,
  emptyToNull,
  requiredText,
  optionalText,
  id,
  optionalId,
  dateString,
  optionalDate,
  timeString,
  optionalTime,
  dateTimeString,
  optionalDateTime,
  money,
  boolean,
  optionalBoolean,
  positiveInt,
  email,
  phone,
  idParams,
  listQuery,
  dateRangeQuery,
};
