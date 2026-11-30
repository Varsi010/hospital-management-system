'use strict';

const { z, optionalText, id, optionalId, optionalDate, listQuery, emptyToNull } = require('../../utils/validators');

const STATUSES = ['WAITING', 'IN_CONSULTATION', 'COMPLETED', 'CANCELLED'];

const list = listQuery({
  dateFrom: optionalDate,
  dateTo: optionalDate,
  doctorId: optionalId,
  patientId: optionalId,
  status: z.preprocess(emptyToNull, z.enum(STATUSES).nullable().optional()),
});

const create = z.object({
  patientId: id,
  doctorId: optionalId,
  reason: optionalText(255),
  notes: optionalText(500),
});

const status = z.object({ status: z.enum(STATUSES), notes: optionalText(500) });

module.exports = { list, create, status, STATUSES };
