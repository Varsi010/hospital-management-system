'use strict';

/** Outpatient (OPD) visits: created on appointment check-in or as walk-ins. */
const db = require('../../database/db');
const ApiError = require('../../utils/api-error');
const { paginate, like } = require('../../utils/pagination');
const { writeAudit } = require('../../utils/audit');
const { nextNumber } = require('../../utils/sequence');
const { isRole } = require('../../utils/context');
const { toSqlDateTime } = require('../../utils/dates');

function baseQuery() {
  return db('outpatient_visits as v')
    .join('patients as p', 'p.id', 'v.patient_id')
    .leftJoin('doctors as doc', 'doc.id', 'v.doctor_id')
    .leftJoin('employees as e', 'e.id', 'doc.employee_id')
    .leftJoin('appointments as a', 'a.id', 'v.appointment_id')
    .select(
      'v.*',
      'p.patient_no',
      'p.first_name as patient_first_name',
      'p.last_name as patient_last_name',
      'e.first_name as doctor_first_name',
      'e.last_name as doctor_last_name',
      'a.appointment_no'
    );
}

async function list(q, ctx) {
  const query = baseQuery();
  if (isRole(ctx.user, 'DOCTOR') && ctx.user.doctorId && !q.patientId) query.where('v.doctor_id', ctx.user.doctorId);
  if (q.dateFrom) query.where('v.visit_at', '>=', `${q.dateFrom} 00:00:00`);
  if (q.dateTo) query.where('v.visit_at', '<=', `${q.dateTo} 23:59:59`);
  if (q.doctorId) query.where('v.doctor_id', q.doctorId);
  if (q.patientId) query.where('v.patient_id', q.patientId);
  if (q.status) query.where('v.status', q.status);
  if (q.search) {
    const s = like(q.search);
    query.where((b) =>
      b.where('v.visit_no', 'like', s).orWhere('p.patient_no', 'like', s).orWhereRaw("CONCAT(p.first_name, ' ', p.last_name) LIKE ?", [s])
    );
  }
  return paginate(query, q, { visitAt: 'v.visit_at', status: 'v.status', visitNo: 'v.visit_no' }, { by: 'visitAt', dir: 'desc' });
}

async function getById(id) {
  const visit = await baseQuery().where('v.id', id).first();
  if (!visit) throw ApiError.notFound('Visit not found');
  return visit;
}

async function create(data, ctx) {
  const patient = await db('patients').where({ id: data.patientId }).first('id', 'is_active');
  if (!patient || !patient.isActive) throw ApiError.validation('Patient not found or archived.', [{ field: 'patientId', message: 'Patient not found' }]);
  if (data.doctorId) {
    const doctor = await db('doctors').where({ id: data.doctorId }).first('id', 'is_active');
    if (!doctor || !doctor.isActive) throw ApiError.validation('Doctor not available.', [{ field: 'doctorId', message: 'Doctor not found or inactive' }]);
  }
  const id = await db.transaction(async (trx) => {
    const visitNo = await nextNumber(trx, 'OPD');
    const [newId] = await trx('outpatient_visits').insert({
      visit_no: visitNo,
      patient_id: data.patientId,
      doctor_id: data.doctorId ?? null,
      visit_at: toSqlDateTime(new Date()),
      reason: data.reason ?? null,
      notes: data.notes ?? null,
      status: 'WAITING',
      created_by: ctx.user.id,
    });
    await writeAudit(trx, ctx, 'VISIT_CREATED', 'visit', newId, { visitNo });
    return newId;
  });
  return getById(id);
}

const TRANSITIONS = {
  WAITING: ['IN_CONSULTATION', 'COMPLETED', 'CANCELLED'],
  IN_CONSULTATION: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

async function setStatus(id, { status, notes }, ctx) {
  const visit = await getById(id);
  if (!TRANSITIONS[visit.status].includes(status)) {
    throw ApiError.conflict(`A ${visit.status.toLowerCase()} visit cannot be changed to ${status.toLowerCase()}.`, 'INVALID_STATUS');
  }
  await db.transaction(async (trx) => {
    await trx('outpatient_visits').where({ id }).update({ status, notes: notes ?? visit.notes });
    await writeAudit(trx, ctx, 'VISIT_STATUS_CHANGED', 'visit', id, { from: visit.status, to: status });
  });
  return getById(id);
}

module.exports = { list, getById, create, setStatus };
