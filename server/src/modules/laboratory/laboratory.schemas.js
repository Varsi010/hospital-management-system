'use strict';

const { z, requiredText, optionalText, id, optionalId, optionalDate, money, boolean, optionalBoolean, listQuery, emptyToNull } = require('../../utils/validators');

const REQUEST_STATUSES = ['REQUESTED', 'SAMPLE_COLLECTED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'];

const testBody = z.object({
  code: z.string({ required_error: 'Code is required' }).trim().toUpperCase().min(2).max(20).regex(/^[A-Z0-9_-]+$/, 'Use letters, numbers, dash or underscore'),
  name: requiredText(120),
  category: optionalText(60),
  sampleType: optionalText(60),
  unit: optionalText(30),
  referenceRange: optionalText(120),
  price: money,
  isActive: optionalBoolean,
});

const testList = z.object({ search: optionalText(100), activeOnly: optionalBoolean });

const requestList = listQuery({
  status: z.preprocess(emptyToNull, z.enum(REQUEST_STATUSES).nullable().optional()),
  priority: z.preprocess(emptyToNull, z.enum(['ROUTINE', 'URGENT']).nullable().optional()),
  patientId: optionalId,
  doctorId: optionalId,
  dateFrom: optionalDate,
  dateTo: optionalDate,
  pendingOnly: optionalBoolean,
});

const requestCreate = z.object({
  patientId: id,
  doctorId: optionalId, // defaults to the signed-in doctor
  medicalRecordId: optionalId,
  priority: z.enum(['ROUTINE', 'URGENT']).default('ROUTINE'),
  clinicalNotes: optionalText(500),
  testIds: z.array(id).min(1, 'Select at least one test').max(30),
});

const collectSample = z.object({ notes: optionalText(255) });

const results = z.object({
  items: z
    .array(
      z.object({
        itemId: id,
        resultValue: requiredText(255, 'Result value is required'),
        resultUnit: optionalText(30),
        referenceRange: optionalText(120),
        resultNotes: optionalText(500),
        isAbnormal: boolean.default(false),
      })
    )
    .min(1, 'Enter at least one result'),
});

const cancel = z.object({ reason: requiredText(255, 'Please give a reason') });

module.exports = { testBody, testList, requestList, requestCreate, collectSample, results, cancel };
