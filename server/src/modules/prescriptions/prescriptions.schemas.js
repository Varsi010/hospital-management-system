'use strict';

const { z, requiredText, optionalText, id, optionalId, optionalDate, positiveInt, listQuery, emptyToNull } = require('../../utils/validators');

const STATUSES = ['PENDING', 'PARTIALLY_DISPENSED', 'DISPENSED', 'CANCELLED'];

const create = z.object({
  patientId: id,
  medicalRecordId: optionalId,
  notes: optionalText(500),
  items: z
    .array(
      z.object({
        medicineId: id,
        dosage: requiredText(60, 'Dosage is required'),
        frequency: requiredText(60, 'Frequency is required'),
        durationDays: z.preprocess(emptyToNull, z.coerce.number().int().min(1).max(365).nullable().optional()),
        quantity: positiveInt('Quantity', 10000),
        instructions: optionalText(255),
      })
    )
    .min(1, 'Add at least one medicine')
    .max(30),
});

const list = listQuery({
  status: z.preprocess(emptyToNull, z.enum(STATUSES).nullable().optional()),
  patientId: optionalId,
  doctorId: optionalId,
  dateFrom: optionalDate,
  dateTo: optionalDate,
  pendingOnly: z.preprocess((v) => (v === 'true' ? true : v === 'false' || v === '' ? undefined : v), z.boolean().optional()),
});

const dispense = z.object({
  items: z
    .array(
      z.object({
        prescriptionItemId: id,
        quantity: z.coerce.number().int().min(0).max(10000),
      })
    )
    .min(1),
});

const cancel = z.object({ reason: requiredText(255, 'Please give a reason') });

module.exports = { create, list, dispense, cancel, STATUSES };
