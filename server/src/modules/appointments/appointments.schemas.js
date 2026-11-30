'use strict';

const { z, requiredText, optionalText, id, optionalId, dateString, optionalDate, timeString, listQuery, emptyToNull } = require('../../utils/validators');

const STATUSES = ['SCHEDULED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED', 'NO_SHOW'];

const duration = z.coerce.number().int().min(5, 'Minimum duration is 5 minutes').max(240, 'Maximum duration is 4 hours').default(15);

const create = z.object({
  patientId: id,
  doctorId: id,
  date: dateString,
  startTime: timeString,
  durationMinutes: duration,
  reason: optionalText(255),
});

const reschedule = z.object({
  date: dateString,
  startTime: timeString,
  durationMinutes: duration,
  note: optionalText(255),
});

const cancel = z.object({ reason: requiredText(255, 'Please give a cancellation reason') });

const list = listQuery({
  dateFrom: optionalDate,
  dateTo: optionalDate,
  doctorId: optionalId,
  patientId: optionalId,
  departmentId: optionalId,
  status: z.preprocess(emptyToNull, z.enum(STATUSES).nullable().optional()),
});

const calendar = z
  .object({
    dateFrom: dateString,
    dateTo: dateString,
    doctorId: optionalId,
    departmentId: optionalId,
  })
  .refine((q) => q.dateFrom <= q.dateTo, { message: 'Start date must be before end date', path: ['dateTo'] });

module.exports = { create, reschedule, cancel, list, calendar, STATUSES };
