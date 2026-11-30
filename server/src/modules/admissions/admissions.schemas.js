'use strict';

const { z, requiredText, optionalText, id, optionalId, optionalDate, dateTimeString, optionalDateTime, money, optionalBoolean, listQuery, emptyToNull } = require('../../utils/validators');

const WARD_TYPES = ['GENERAL', 'PRIVATE', 'ICU', 'MATERNITY', 'PEDIATRIC', 'SURGICAL', 'OTHER'];

const wardBody = z.object({
  name: requiredText(80),
  wardType: z.enum(WARD_TYPES),
  dailyRate: money,
  capacity: z.coerce.number().int().min(1, 'Capacity must be at least 1').max(1000),
  isActive: optionalBoolean,
});

const admit = z.object({
  patientId: id,
  doctorId: id,
  wardId: id,
  bedNumber: optionalText(20),
  admittedAt: optionalDateTime,
  reason: requiredText(255, 'Reason for admission is required'),
});

const update = z.object({
  doctorId: id,
  wardId: id,
  bedNumber: optionalText(20),
  reason: requiredText(255, 'Reason for admission is required'),
});

const discharge = z.object({
  dischargedAt: optionalDateTime,
  dischargeSummary: requiredText(5000, 'Discharge summary is required'),
});

const list = listQuery({
  status: z.preprocess(emptyToNull, z.enum(['ADMITTED', 'DISCHARGED']).nullable().optional()),
  wardId: optionalId,
  patientId: optionalId,
  doctorId: optionalId,
  dateFrom: optionalDate,
  dateTo: optionalDate,
});

module.exports = { wardBody, admit, update, discharge, list, WARD_TYPES, dateTimeString };
