'use strict';

const { z, requiredText, optionalText, id, optionalId, dateString, optionalDate, optionalDateTime, listQuery, emptyToNull, optionalBoolean } = require('../../utils/validators');

const recordBody = z
  .object({
    patientId: id,
    appointmentId: optionalId,
    admissionId: optionalId,
    visitDate: dateString,
    chiefComplaint: optionalText(500),
    diagnosis: requiredText(500, 'Diagnosis is required'),
    treatment: optionalText(5000),
    clinicalNotes: optionalText(5000),
    followUpDate: optionalDate,
  })
  .refine((d) => !d.followUpDate || d.followUpDate >= d.visitDate, {
    message: 'Follow-up date must be on or after the visit date',
    path: ['followUpDate'],
  });

const list = listQuery({
  patientId: optionalId,
  doctorId: optionalId,
  dateFrom: optionalDate,
  dateTo: optionalDate,
  mine: optionalBoolean,
});

const optNum = (min, max, label) =>
  z.preprocess(
    emptyToNull,
    z.coerce.number({ invalid_type_error: `${label} must be a number` }).min(min, `${label} looks too low`).max(max, `${label} looks too high`).nullable().optional()
  );

const nursingBody = z.object({
  patientId: id,
  admissionId: optionalId,
  temperature: optNum(30, 45, 'Temperature'),
  pulse: optNum(20, 250, 'Pulse'),
  bpSystolic: optNum(50, 260, 'Systolic BP'),
  bpDiastolic: optNum(30, 160, 'Diastolic BP'),
  respiratoryRate: optNum(5, 80, 'Respiratory rate'),
  spo2: optNum(50, 100, 'SpO2'),
  notes: requiredText(5000, 'Observation notes are required'),
  recordedAt: optionalDateTime,
});

const nursingList = listQuery({ patientId: optionalId, admissionId: optionalId });

module.exports = { recordBody, list, nursingBody, nursingList };
