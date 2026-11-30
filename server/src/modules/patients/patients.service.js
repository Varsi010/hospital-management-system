'use strict';

const fs = require('fs');
const path = require('path');
const db = require('../../database/db');
const ApiError = require('../../utils/api-error');
const { paginate, like } = require('../../utils/pagination');
const { writeAudit } = require('../../utils/audit');
const { nextNumber } = require('../../utils/sequence');
const { toSqlDateTime } = require('../../utils/dates');
const { documentsDir } = require('../../middleware/upload');

function baseQuery() {
  return db('patients as p')
    .leftJoin('users as cu', 'cu.id', 'p.created_by')
    .select('p.*', 'cu.full_name as created_by_name');
}

async function list(q) {
  const query = baseQuery();
  if (q.search) {
    const s = like(q.search);
    query.where((b) =>
      b
        .where('p.patient_no', 'like', s)
        .orWhere('p.first_name', 'like', s)
        .orWhere('p.last_name', 'like', s)
        .orWhereRaw("CONCAT(p.first_name, ' ', p.last_name) LIKE ?", [s])
        .orWhere('p.phone', 'like', s)
        .orWhere('p.nic', 'like', s)
    );
  }
  if (q.gender) query.where('p.gender', q.gender);
  if (q.status === 'active') query.where('p.is_active', true);
  if (q.status === 'inactive') query.where('p.is_active', false);
  return paginate(
    query,
    q,
    { patientNo: 'p.patient_no', name: 'p.first_name', dateOfBirth: 'p.date_of_birth', createdAt: 'p.created_at' },
    { by: 'createdAt', dir: 'desc' }
  );
}

/** Quick search for pickers (max 20 results). */
async function options({ search, includeId }) {
  const q = db('patients as p')
    .where('p.is_active', true)
    .select('p.id', 'p.patient_no', 'p.first_name', 'p.last_name', 'p.gender', 'p.date_of_birth', 'p.phone')
    .orderBy('p.first_name')
    .limit(20);
  if (search) {
    const s = like(search);
    q.where((b) =>
      b
        .where('p.patient_no', 'like', s)
        .orWhere('p.first_name', 'like', s)
        .orWhere('p.last_name', 'like', s)
        .orWhereRaw("CONCAT(p.first_name, ' ', p.last_name) LIKE ?", [s])
        .orWhere('p.phone', 'like', s)
        .orWhere('p.nic', 'like', s)
    );
  }
  const rows = await q;
  if (includeId && !rows.some((r) => r.id === includeId)) {
    const extra = await db('patients').where({ id: includeId }).first('id', 'patient_no', 'first_name', 'last_name', 'gender', 'date_of_birth', 'phone');
    if (extra) rows.unshift(extra);
  }
  return rows;
}

async function getById(id) {
  const patient = await baseQuery().where('p.id', id).first();
  if (!patient) throw ApiError.notFound('Patient not found');
  const [apptCount] = await db('appointments').where({ patient_id: id }).count({ total: '*' });
  const nextAppointment = await db('appointments as a')
    .join('doctors as doc', 'doc.id', 'a.doctor_id')
    .join('employees as e', 'e.id', 'doc.employee_id')
    .where('a.patient_id', id)
    .where('a.status', 'SCHEDULED')
    .where('a.start_at', '>=', toSqlDateTime(new Date()))
    .orderBy('a.start_at')
    .first('a.id', 'a.appointment_no', 'a.start_at', 'e.first_name as doctor_first_name', 'e.last_name as doctor_last_name');
  const activeAdmission = await db('admissions as ad')
    .join('wards as w', 'w.id', 'ad.ward_id')
    .where({ 'ad.patient_id': id, 'ad.status': 'ADMITTED' })
    .first('ad.id', 'ad.admission_no', 'ad.admitted_at', 'ad.bed_number', 'w.name as ward_name');
  patient.summary = {
    appointmentCount: Number(apptCount.total),
    nextAppointment: nextAppointment || null,
    activeAdmission: activeAdmission || null,
  };
  return patient;
}

async function checkDuplicates(data, excludeId) {
  if (data.nic) {
    const q = db('patients').where({ nic: data.nic });
    if (excludeId) q.whereNot('id', excludeId);
    const existing = await q.first('id', 'patient_no');
    if (existing) {
      throw ApiError.conflict(`A patient with this NIC already exists (${existing.patientNo}).`, 'DUPLICATE', [
        { field: 'nic', message: `NIC already registered to ${existing.patientNo}` },
      ]);
    }
  }
  if (!data.allowPossibleDuplicate) {
    const q = db('patients')
      .whereRaw('LOWER(first_name) = ?', [data.firstName.toLowerCase()])
      .whereRaw('LOWER(last_name) = ?', [data.lastName.toLowerCase()])
      .where('date_of_birth', data.dateOfBirth);
    if (excludeId) q.whereNot('id', excludeId);
    const matches = await q.select('id', 'patient_no', 'first_name', 'last_name', 'date_of_birth', 'phone').limit(5);
    if (matches.length) {
      throw ApiError.conflict(
        'A patient with the same name and date of birth already exists. Please confirm this is a different person.',
        'POSSIBLE_DUPLICATE',
        { matches }
      );
    }
  }
}

function toRow(data) {
  return {
    first_name: data.firstName,
    last_name: data.lastName,
    gender: data.gender,
    date_of_birth: data.dateOfBirth,
    nic: data.nic ?? null,
    phone: data.phone,
    email: data.email ?? null,
    address: data.address ?? null,
    city: data.city ?? null,
    blood_group: data.bloodGroup ?? null,
    allergies: data.allergies ?? null,
    emergency_contact_name: data.emergencyContactName ?? null,
    emergency_contact_phone: data.emergencyContactPhone ?? null,
    emergency_contact_relation: data.emergencyContactRelation ?? null,
  };
}

async function create(data, ctx) {
  await checkDuplicates(data);
  const id = await db.transaction(async (trx) => {
    const patientNo = await nextNumber(trx, 'PAT');
    const [newId] = await trx('patients').insert({ ...toRow(data), patient_no: patientNo, is_active: true, created_by: ctx.user.id });
    await writeAudit(trx, ctx, 'PATIENT_CREATED', 'patient', newId, { patientNo });
    return newId;
  });
  return getById(id);
}

async function update(id, data, ctx) {
  await getById(id);
  await checkDuplicates(data, id);
  await db.transaction(async (trx) => {
    await trx('patients').where({ id }).update({ ...toRow(data), updated_by: ctx.user.id });
    await writeAudit(trx, ctx, 'PATIENT_UPDATED', 'patient', id);
  });
  return getById(id);
}

async function setStatus(id, isActive, ctx) {
  await getById(id);
  await db.transaction(async (trx) => {
    await trx('patients').where({ id }).update({ is_active: isActive, updated_by: ctx.user.id });
    await writeAudit(trx, ctx, isActive ? 'PATIENT_REACTIVATED' : 'PATIENT_ARCHIVED', 'patient', id);
  });
  return getById(id);
}

/* ----------------------------- Documents ----------------------------- */

async function listDocuments(patientId) {
  await getById(patientId);
  return db('patient_documents as d')
    .leftJoin('users as u', 'u.id', 'd.uploaded_by')
    .where('d.patient_id', patientId)
    .select('d.id', 'd.original_name', 'd.mime_type', 'd.size_bytes', 'd.description', 'd.created_at', 'u.full_name as uploaded_by_name')
    .orderBy('d.created_at', 'desc');
}

function removeFileQuietly(filePath) {
  fs.unlink(filePath, () => {});
}

async function addDocument(patientId, file, description, ctx) {
  if (!file) throw ApiError.validation('Please choose a file to upload.', [{ field: 'file', message: 'File is required' }]);
  try {
    await getById(patientId);
  } catch (err) {
    removeFileQuietly(file.path);
    throw err;
  }
  const id = await db.transaction(async (trx) => {
    const [newId] = await trx('patient_documents').insert({
      patient_id: patientId,
      original_name: String(file.originalname).slice(0, 255),
      stored_name: file.filename,
      mime_type: file.mimetype,
      size_bytes: file.size,
      description: description ?? null,
      uploaded_by: ctx.user.id,
    });
    await writeAudit(trx, ctx, 'PATIENT_DOCUMENT_UPLOADED', 'patient', patientId, { documentId: newId });
    return newId;
  }).catch((err) => {
    removeFileQuietly(file.path);
    throw err;
  });
  return db('patient_documents').where({ id }).first('id', 'original_name', 'mime_type', 'size_bytes', 'description', 'created_at');
}

async function getDocumentFile(patientId, docId, ctx) {
  const doc = await db('patient_documents').where({ id: docId, patient_id: patientId }).first();
  if (!doc) throw ApiError.notFound('Document not found');
  const filePath = path.join(documentsDir, path.basename(doc.storedName));
  if (!fs.existsSync(filePath)) throw ApiError.notFound('The stored file is missing.');
  await writeAudit(db, ctx, 'PATIENT_DOCUMENT_VIEWED', 'patient', patientId, { documentId: docId });
  return { filePath, fileName: doc.originalName, mimeType: doc.mimeType };
}

async function deleteDocument(patientId, docId, ctx) {
  const doc = await db('patient_documents').where({ id: docId, patient_id: patientId }).first();
  if (!doc) throw ApiError.notFound('Document not found');
  await db.transaction(async (trx) => {
    await trx('patient_documents').where({ id: docId }).del();
    await writeAudit(trx, ctx, 'PATIENT_DOCUMENT_DELETED', 'patient', patientId, { documentId: docId, name: doc.originalName });
  });
  removeFileQuietly(path.join(documentsDir, path.basename(doc.storedName)));
  return { deleted: true };
}

module.exports = {
  list,
  options,
  getById,
  create,
  update,
  setStatus,
  listDocuments,
  addDocument,
  getDocumentFile,
  deleteDocument,
};
