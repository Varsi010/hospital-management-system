'use strict';

/** Inpatient admissions and wards (deliberately simple bed tracking). */
const db = require('../../database/db');
const ApiError = require('../../utils/api-error');
const { paginate, like } = require('../../utils/pagination');
const { writeAudit } = require('../../utils/audit');
const { nextNumber } = require('../../utils/sequence');
const { toSqlDateTime } = require('../../utils/dates');
const { admissionDays } = require('../billing/billing.service');

/* -------------------------------- Wards -------------------------------- */

function wardQuery() {
  return db('wards as w').select(
    'w.*',
    db.raw("(SELECT COUNT(*) FROM admissions a WHERE a.ward_id = w.id AND a.status = 'ADMITTED') as occupied")
  );
}

async function listWards() {
  const wards = await wardQuery().orderBy('w.name');
  return wards.map((w) => ({ ...w, occupied: Number(w.occupied), available: Math.max(0, w.capacity - Number(w.occupied)) }));
}

async function assertUniqueWard(name, excludeId) {
  const q = db('wards').where({ name });
  if (excludeId) q.whereNot('id', excludeId);
  if (await q.first('id')) throw ApiError.conflict('A ward with this name already exists.', 'DUPLICATE', [{ field: 'name', message: 'Name already exists' }]);
}

function wardRow(data) {
  const row = { name: data.name, ward_type: data.wardType, daily_rate: data.dailyRate, capacity: data.capacity };
  if (data.isActive !== undefined) row.is_active = data.isActive;
  return row;
}

async function createWard(data, ctx) {
  await assertUniqueWard(data.name);
  await db.transaction(async (trx) => {
    const [id] = await trx('wards').insert(wardRow(data));
    await writeAudit(trx, ctx, 'WARD_CREATED', 'ward', id, { name: data.name });
  });
  return listWards();
}

async function updateWard(id, data, ctx) {
  const ward = await wardQuery().where('w.id', id).first();
  if (!ward) throw ApiError.notFound('Ward not found');
  await assertUniqueWard(data.name, id);
  if (data.capacity < Number(ward.occupied)) {
    throw ApiError.validation(`Capacity cannot be lower than current occupancy (${ward.occupied}).`, [{ field: 'capacity', message: 'Below current occupancy' }]);
  }
  await db.transaction(async (trx) => {
    await trx('wards').where({ id }).update(wardRow(data));
    await writeAudit(trx, ctx, 'WARD_UPDATED', 'ward', id);
  });
  return listWards();
}

/* ------------------------------ Admissions ------------------------------ */

function baseQuery() {
  return db('admissions as ad')
    .join('patients as p', 'p.id', 'ad.patient_id')
    .join('doctors as doc', 'doc.id', 'ad.doctor_id')
    .join('employees as e', 'e.id', 'doc.employee_id')
    .join('wards as w', 'w.id', 'ad.ward_id')
    .leftJoin('users as du', 'du.id', 'ad.discharged_by')
    .select(
      'ad.*',
      'p.patient_no',
      'p.first_name as patient_first_name',
      'p.last_name as patient_last_name',
      'p.gender as patient_gender',
      'p.date_of_birth as patient_date_of_birth',
      'e.first_name as doctor_first_name',
      'e.last_name as doctor_last_name',
      'w.name as ward_name',
      'w.ward_type',
      'w.daily_rate',
      'du.full_name as discharged_by_name'
    );
}

async function list(q) {
  const query = baseQuery();
  if (q.status) query.where('ad.status', q.status);
  if (q.wardId) query.where('ad.ward_id', q.wardId);
  if (q.patientId) query.where('ad.patient_id', q.patientId);
  if (q.doctorId) query.where('ad.doctor_id', q.doctorId);
  if (q.dateFrom) query.where('ad.admitted_at', '>=', `${q.dateFrom} 00:00:00`);
  if (q.dateTo) query.where('ad.admitted_at', '<=', `${q.dateTo} 23:59:59`);
  if (q.search) {
    const s = like(q.search);
    query.where((b) =>
      b.where('ad.admission_no', 'like', s).orWhere('p.patient_no', 'like', s).orWhereRaw("CONCAT(p.first_name, ' ', p.last_name) LIKE ?", [s])
    );
  }
  return paginate(query, q, { admittedAt: 'ad.admitted_at', dischargedAt: 'ad.discharged_at', ward: 'w.name', status: 'ad.status' }, { by: 'admittedAt', dir: 'desc' });
}

async function getById(id) {
  const admission = await baseQuery().where('ad.id', id).first();
  if (!admission) throw ApiError.notFound('Admission not found');
  admission.lengthOfStayDays = admissionDays(admission.admittedAt, admission.dischargedAt);
  admission.invoice =
    (await db('invoice_items as ii')
      .join('invoices as i', 'i.id', 'ii.invoice_id')
      .where({ 'ii.source_type': 'ADMISSION', 'ii.source_id': id })
      .whereNot('i.status', 'CANCELLED')
      .first('i.id', 'i.invoice_no', 'i.status')) || null;
  return admission;
}

async function assertWardAvailable(trx, wardId, bedNumber, excludeAdmissionId) {
  const ward = await trx('wards').where({ id: wardId }).forUpdate().first();
  if (!ward || !ward.isActive) throw ApiError.validation('Ward not found or inactive.', [{ field: 'wardId', message: 'Ward unavailable' }]);
  const occQuery = trx('admissions').where({ ward_id: wardId, status: 'ADMITTED' });
  if (excludeAdmissionId) occQuery.whereNot('id', excludeAdmissionId);
  const occ = await occQuery.clone().count({ total: '*' }).first();
  if (Number(occ.total) >= ward.capacity) throw ApiError.conflict(`${ward.name} is full (${ward.capacity} beds).`, 'WARD_FULL', [{ field: 'wardId', message: 'Ward is full' }]);
  if (bedNumber) {
    const bedTaken = await occQuery.clone().where({ bed_number: bedNumber }).first('admission_no');
    if (bedTaken) throw ApiError.conflict(`Bed ${bedNumber} in ${ward.name} is occupied (${bedTaken.admissionNo}).`, 'BED_OCCUPIED', [{ field: 'bedNumber', message: 'Bed is occupied' }]);
  }
  return ward;
}

async function admit(data, ctx) {
  const admittedAt = data.admittedAt || toSqlDateTime(new Date());
  if (admittedAt > toSqlDateTime(new Date())) throw ApiError.validation('Admission time cannot be in the future.', [{ field: 'admittedAt', message: 'Future time' }]);

  const id = await db.transaction(async (trx) => {
    const patient = await trx('patients').where({ id: data.patientId }).forUpdate().first('id', 'is_active');
    if (!patient || !patient.isActive) throw ApiError.validation('Patient not found or archived.', [{ field: 'patientId', message: 'Patient not found' }]);
    const current = await trx('admissions').where({ patient_id: data.patientId, status: 'ADMITTED' }).first('admission_no');
    if (current) throw ApiError.conflict(`This patient is already admitted (${current.admissionNo}).`, 'ALREADY_ADMITTED');
    const doctor = await trx('doctors').where({ id: data.doctorId }).first('id', 'is_active');
    if (!doctor || !doctor.isActive) throw ApiError.validation('Doctor not available.', [{ field: 'doctorId', message: 'Doctor not found or inactive' }]);
    await assertWardAvailable(trx, data.wardId, data.bedNumber);

    const admissionNo = await nextNumber(trx, 'ADM');
    const [newId] = await trx('admissions').insert({
      admission_no: admissionNo,
      patient_id: data.patientId,
      doctor_id: data.doctorId,
      ward_id: data.wardId,
      bed_number: data.bedNumber ?? null,
      admitted_at: admittedAt,
      reason: data.reason,
      status: 'ADMITTED',
      created_by: ctx.user.id,
    });
    await writeAudit(trx, ctx, 'PATIENT_ADMITTED', 'admission', newId, { admissionNo, wardId: data.wardId });
    return newId;
  });
  return getById(id);
}

/** Update attending doctor / transfer ward or bed while admitted. */
async function update(id, data, ctx) {
  await db.transaction(async (trx) => {
    const adm = await trx('admissions').where({ id }).forUpdate().first();
    if (!adm) throw ApiError.notFound('Admission not found');
    if (adm.status !== 'ADMITTED') throw ApiError.conflict('Only current admissions can be updated.', 'INVALID_STATUS');
    const doctor = await trx('doctors').where({ id: data.doctorId }).first('id', 'is_active');
    if (!doctor || !doctor.isActive) throw ApiError.validation('Doctor not available.', [{ field: 'doctorId', message: 'Doctor not found or inactive' }]);
    if (adm.wardId !== data.wardId || (adm.bedNumber || null) !== (data.bedNumber || null)) {
      await assertWardAvailable(trx, data.wardId, data.bedNumber, id);
    }
    await trx('admissions').where({ id }).update({
      doctor_id: data.doctorId,
      ward_id: data.wardId,
      bed_number: data.bedNumber ?? null,
      reason: data.reason,
    });
    await writeAudit(trx, ctx, adm.wardId !== data.wardId ? 'PATIENT_TRANSFERRED' : 'ADMISSION_UPDATED', 'admission', id, {
      fromWard: adm.wardId,
      toWard: data.wardId,
    });
  });
  return getById(id);
}

async function discharge(id, data, ctx) {
  await db.transaction(async (trx) => {
    const adm = await trx('admissions').where({ id }).forUpdate().first();
    if (!adm) throw ApiError.notFound('Admission not found');
    if (adm.status !== 'ADMITTED') throw ApiError.conflict('This patient has already been discharged.', 'INVALID_STATUS');
    const dischargedAt = data.dischargedAt || toSqlDateTime(new Date());
    if (dischargedAt < adm.admittedAt) throw ApiError.validation('Discharge time cannot be before admission time.', [{ field: 'dischargedAt', message: 'Before admission time' }]);
    if (dischargedAt > toSqlDateTime(new Date())) throw ApiError.validation('Discharge time cannot be in the future.', [{ field: 'dischargedAt', message: 'Future time' }]);
    await trx('admissions').where({ id }).update({
      status: 'DISCHARGED',
      discharged_at: dischargedAt,
      discharge_summary: data.dischargeSummary,
      discharged_by: ctx.user.id,
    });
    await writeAudit(trx, ctx, 'PATIENT_DISCHARGED', 'admission', id);
  });
  return getById(id);
}

module.exports = { listWards, createWard, updateWard, list, getById, admit, update, discharge };
