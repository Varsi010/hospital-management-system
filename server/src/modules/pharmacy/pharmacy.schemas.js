'use strict';

const { z, requiredText, optionalText, id, optionalId, dateString, optionalDate, money, optionalBoolean, positiveInt, listQuery, emptyToNull } = require('../../utils/validators');

const FORMS = ['TABLET', 'CAPSULE', 'SYRUP', 'INJECTION', 'CREAM', 'DROPS', 'INHALER', 'SACHET', 'OTHER'];

const medicineBody = z.object({
  code: z.string({ required_error: 'Code is required' }).trim().toUpperCase().min(2).max(20).regex(/^[A-Z0-9_-]+$/, 'Use letters, numbers, dash or underscore'),
  name: requiredText(120),
  genericName: optionalText(120),
  form: z.enum(FORMS, { errorMap: () => ({ message: 'Select a dosage form' }) }),
  strength: optionalText(50),
  unit: requiredText(20),
  unitPrice: money,
  reorderLevel: z.coerce.number().int().min(0).max(1000000),
  isActive: optionalBoolean,
});

const medicineList = listQuery({
  form: z.preprocess(emptyToNull, z.enum(FORMS).nullable().optional()),
  stock: z.preprocess(emptyToNull, z.enum(['low', 'out', 'ok']).nullable().optional()),
  status: z.preprocess((v) => (v === '' ? undefined : v), z.enum(['active', 'inactive']).optional()),
});

const medicineOptions = z.object({ search: optionalText(100) });

const stockIn = z.object({
  batchNo: requiredText(50),
  expiryDate: dateString,
  quantity: positiveInt('Quantity'),
  costPrice: z.preprocess(emptyToNull, money.nullable().optional()),
  supplier: optionalText(120),
  notes: optionalText(255),
});

const adjust = z.object({
  batchId: id,
  adjustmentType: z.enum(['ADJUSTMENT_IN', 'ADJUSTMENT_OUT', 'EXPIRED_REMOVAL']),
  quantity: positiveInt('Quantity'),
  reason: requiredText(255, 'A reason is required for stock adjustments'),
});

const movements = listQuery({
  medicineId: optionalId,
  movementType: z.preprocess(emptyToNull, z.enum(['STOCK_IN', 'DISPENSE', 'ADJUSTMENT_IN', 'ADJUSTMENT_OUT', 'EXPIRED_REMOVAL']).nullable().optional()),
  dateFrom: optionalDate,
  dateTo: optionalDate,
});

module.exports = { medicineBody, medicineList, medicineOptions, stockIn, adjust, movements, FORMS };
