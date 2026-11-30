'use strict';

/**
 * Electronic medical records. Only users linked to a doctor profile can create
 * records, and only the authoring doctor can edit a record. No automated
 * diagnosis or treatment recommendations are implemented (out of scope).
 */
const db = require('../../database/db');
const ApiError = require('../../utils/api-error');
const { paginate, like } = require('../../utils/pagination');
const { writeAudit, changedFields } = require('../../utils/audit');
const { toSqlDateTime } = require('../../utils/dates');

function baseQuery() {
  return db('medical_records as m')
    .join('patients as p', 'p.id', 'm.patient_id')
    .join('doctors as doc', 'doc.id', 'm.doctor_id')
    .join('employees as e', 'e.id', 'doc.employee_id')
    .leftJoin('departments as d', 'd.id', 'e.department_id')
    .leftJoin('appointments as a', 'a.id', 'm.appointment_id')
    .leftJoin('admissions as ad', 'ad.id', 'm.admission_id')
    .leftJoin('users as uu', 'uu.id', 'm.updated_by')
    .select(
      'm.*',
      'p.patient_no',
      'p.first_name as patient_first_name',
      'p.last_name as patient_last_name',
      'p.gender as patient_gender',
      'p.date_of_birth as patient_date_of_birth',
      'p.allergies as patient_allergies',
      'p.blood_group as patient_blood_group',
      'e.first_name as doctor_first_name',
      'e.last_name as doctor_last_name',
      'doc.specialization',
      'doc.license_no',
      'd.name as department_name',
      'a.appointment_no',
      'ad.admission_no',
      'uu.full_name as updated_by_name'
    );
}

async function list(q, ctx) {
  const query = baseQuery();
  if (q.mine && ctx.user.doctorId) query.where('m.doctor_id', ctx.user.doctorId);
  if (q.patientId) query.where('m.patient_id', q.patientId);
  if (q.doctorId) query.where('m.doctor_id', q.doctorId);
  if (q.dateFrom) query.where('m.visit_date', '>=', q.dateFrom);
  if (q.dateTo) query.where('m.visit_date', '<=', q.dateTo);
  if (q.search) {
    const s = like(q.search);
    query.where((b) =>
      b
        .where('m.diagnosis', 'like', s)
        .orWhere('p.patient_no', 'like', s)
        .orWhereRaw("CONCAT(p.first_name, ' ', p.last_name) LIKE ?", [s])
    );
  }
  return paginate(query, q, { visitDate: 'm.visit_date', patient: 'p.first_name', doctor: 'e.first_name', createdAt: 'm.created_at' }, { by: 'visitDate', dir: 'desc' });
}

async function getById(id, ctx) {
  const record = await baseQuery().where('m.id', id).first();
  if (!record) throw ApiError.notFound('Medical record not found');
  record.canEdit = Boolean(ctx && ctx.user.doctorId && ctx.user.doctorId === record.doctorId && ctx.user.permissions.includes('medical_records.create'));

  record.prescriptions = await db('prescriptions').where({ medical_record_id: id }).select('id', 'prescription_no', 'status', 'created_at').orderBy('id');
  if (record.prescriptions.length) {
    const items = await db('prescription_items as pi')
      .join('medicines as med', 'med.id', 'pi.medicine_id')
      .whereIn('pi.prescription_id', record.prescriptions.map((p) => p.id))
      .select('pi.*', 'med.name as medicine_name', 'med.strength', 'med.form');
    record.prescriptions.forEach((p) => {
      p.items = items.filter((i) => i.prescriptionId === p.id);
    });
  }
  record.labRequests = await db('lab_requests as lr')
    .where('lr.medical_record_id', id)
    .select('lr.id', 'lr.request_no', 'lr.status', 'lr.priority', 'lr.created_at')
    .orderBy('lr.id');
  return record;
}

async function assertLinks(data) {
  const patient = await db('patients').where({ id: data.patientId }).first('id');
  if (!patient) throw ApiError.validation('Patient not found.', [{ field: 'patientId', message: 'Patient not found' }]);
  if (data.appointmentId) {
    const appt = await db('appointments').where({ id: data.appointmentId }).first('patient_id');
    if (!appt || appt.patientId !== data.patientId) {
      throw ApiError.validation('The appointment does not belong to this patient.', [{ field: 'appointmentId', message: 'Invalid appointment' }]);
    }
  }
  if (data.admissionId) {
    const adm = await db('admissions').where({ id: data.admissionId }).first('patient_id');
    if (!adm || adm.patientId !== data.patientId) {
      throw ApiError.validation('The admission does not belong to this patient.', [{ field: 'admissionId', message: 'Invalid admission' }]);
    }
  }
}

function toRow(data) {
  return {
    patient_id: data.patientId,
    appointment_id: data.appointmentId ?? null,
    admission_id: data.admissionId ?? null,
    visit_date: data.visitDate,
    chief_complaint: data.chiefComplaint ?? null,
    diagnosis: data.diagnosis,
    treatment: data.treatment ?? null,
    clinical_notes: data.clinicalNotes ?? null,
    follow_up_date: data.followUpDate ?? null,
  };
}

function requireDoctor(ctx) {
  if (!ctx.user.doctorId) {
    throw ApiError.forbidden('Only user accounts linked to a doctor profile can write clinical records.', 'DOCTOR_PROFILE_REQUIRED');
  }
}

async function create(data, ctx) {
  requireDoctor(ctx);
  await assertLinks(data);
  const id = await db.transaction(async (trx) => {
    const [newId] = await trx('medical_records').insert({ ...toRow(data), doctor_id: ctx.user.doctorId, created_by: ctx.user.id, updated_by: ctx.user.id });
    // Audit identifiers only; clinical content is not copied into logs.
    await writeAudit(trx, ctx, 'MEDICAL_RECORD_CREATED', 'medical_record', newId, { patientId: data.patientId });
    return newId;
  });
  return getById(id, ctx);
}

async function update(id, data, ctx) {
  requireDoctor(ctx);
  const existing = await db('medical_records').where({ id }).first();
  if (!existing) throw ApiError.notFound('Medical record not found');
  if (existing.doctorId !== ctx.user.doctorId) throw ApiError.forbidden('Only the doctor who wrote this record can edit it.', 'NOT_AUTHOR');
  if (existing.patientId !== data.patientId) throw ApiError.validation('The patient of a record cannot be changed.');
  await assertLinks(data);

  const row = toRow(data);
  const before = {
    patient_id: existing.patientId,
    appointment_id: existing.appointmentId,
    admission_id: existing.admissionId,
    visit_date: existing.visitDate,
    chief_complaint: existing.chiefComplaint,
    diagnosis: existing.diagnosis,
    treatment: existing.treatment,
    clinical_notes: existing.clinicalNotes,
    follow_up_date: existing.followUpDate,
  };
  await db.transaction(async (trx) => {
    await trx('medical_records').where({ id }).update({ ...row, updated_by: ctx.user.id });
    await writeAudit(trx, ctx, 'MEDICAL_RECORD_UPDATED', 'medical_record', id, { fields: changedFields(before, row) });
  });
  return getById(id, ctx);
}

/* --------------------------- Nursing notes --------------------------- */

async function listNursingNotes(q) {
  const query = db('nursing_notes as n')
    .join('patients as p', 'p.id', 'n.patient_id')
    .leftJoin('admissions as ad', 'ad.id', 'n.admission_id')
    .leftJoin('users as u', 'u.id', 'n.recorded_by')
    .select('n.*', 'p.patient_no', 'p.first_name as patient_first_name', 'p.last_name as patient_last_name', 'ad.admission_no', 'u.full_name as recorded_by_name');
  if (q.patientId) query.where('n.patient_id', q.patientId);
  if (q.admissionId) query.where('n.admission_id', q.admissionId);
  if (q.search) {
    const s = like(q.search);
    query.where((b) => b.where('p.patient_no', 'like', s).orWhereRaw("CONCAT(p.first_name, ' ', p.last_name) LIKE ?", [s]));
  }
  return paginate(query, q, { recordedAt: 'n.recorded_at' }, { by: 'recordedAt', dir: 'desc' });
}

async function createNursingNote(data, ctx) {
  const patient = await db('patients').where({ id: data.patientId }).first('id');
  if (!patient) throw ApiError.validation('Patient not found.', [{ field: 'patientId', message: 'Patient not found' }]);
  if (data.admissionId) {
    const adm = await db('admissions').where({ id: data.admissionId }).first('patient_id');
    if (!adm || adm.patientId !== data.patientId) throw ApiError.validation('The admission does not belong to this patient.');
  }
  const recordedAt = data.recordedAt || toSqlDateTime(new Date());
  if (recordedAt > toSqlDateTime(new Date())) throw ApiError.validation('Observation time cannot be in the future.', [{ field: 'recordedAt', message: 'Future time' }]);

  const id = await db.transaction(async (trx) => {
    const [newId] = await trx('nursing_notes').insert({
      patient_id: data.patientId,
      admission_id: data.admissionId ?? null,
      temperature: data.temperature ?? null,
      pulse: data.pulse ?? null,
      bp_systolic: data.bpSystolic ?? null,
      bp_diastolic: data.bpDiastolic ?? null,
      respiratory_rate: data.respiratoryRate ?? null,
      spo2: data.spo2 ?? null,
      notes: data.notes,
      recorded_at: recordedAt,
      recorded_by: ctx.user.id,
    });
    await writeAudit(trx, ctx, 'NURSING_NOTE_CREATED', 'nursing_note', newId, { patientId: data.patientId });
    return newId;
  });
  return db('nursing_notes').where({ id }).first();
}

module.exports = { list, getById, create, update, listNursingNotes, createNursingNote };
