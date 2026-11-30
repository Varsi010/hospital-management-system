'use strict';

const db = require('../../database/db');
const ApiError = require('../../utils/api-error');
const { paginate, like } = require('../../utils/pagination');
const { writeAudit } = require('../../utils/audit');
const { nextNumber } = require('../../utils/sequence');
const { toSqlDateTime } = require('../../utils/dates');

/* ---------------------------- Test catalogue ---------------------------- */

async function listTests({ search, activeOnly }) {
  const q = db('lab_tests').select('*').orderBy(['category', 'name']);
  if (activeOnly) q.where('is_active', true);
  if (search) {
    const s = like(search);
    q.where((b) => b.where('name', 'like', s).orWhere('code', 'like', s).orWhere('category', 'like', s));
  }
  return q;
}

async function assertUniqueTest(data, excludeId) {
  const errors = [];
  const byCode = db('lab_tests').where({ code: data.code });
  const byName = db('lab_tests').where({ name: data.name });
  if (excludeId) {
    byCode.whereNot('id', excludeId);
    byName.whereNot('id', excludeId);
  }
  if (await byCode.first('id')) errors.push({ field: 'code', message: 'Code already exists' });
  if (await byName.first('id')) errors.push({ field: 'name', message: 'A test with this name already exists' });
  if (errors.length) throw ApiError.conflict('Test code or name already exists.', 'DUPLICATE', errors);
}

function testRow(data) {
  const row = {
    code: data.code,
    name: data.name,
    category: data.category ?? null,
    sample_type: data.sampleType ?? null,
    unit: data.unit ?? null,
    reference_range: data.referenceRange ?? null,
    price: data.price,
  };
  if (data.isActive !== undefined) row.is_active = data.isActive;
  return row;
}

async function createTest(data, ctx) {
  await assertUniqueTest(data);
  const id = await db.transaction(async (trx) => {
    const [newId] = await trx('lab_tests').insert(testRow(data));
    await writeAudit(trx, ctx, 'LAB_TEST_CREATED', 'lab_test', newId, { code: data.code });
    return newId;
  });
  return db('lab_tests').where({ id }).first();
}

async function updateTest(id, data, ctx) {
  const existing = await db('lab_tests').where({ id }).first();
  if (!existing) throw ApiError.notFound('Test not found');
  await assertUniqueTest(data, id);
  await db.transaction(async (trx) => {
    await trx('lab_tests').where({ id }).update(testRow(data));
    await writeAudit(trx, ctx, 'LAB_TEST_UPDATED', 'lab_test', id, existing.price !== data.price ? { price: { from: existing.price, to: data.price } } : undefined);
  });
  return db('lab_tests').where({ id }).first();
}

/* ------------------------------- Requests ------------------------------- */

function requestBase() {
  return db('lab_requests as lr')
    .join('patients as p', 'p.id', 'lr.patient_id')
    .join('doctors as doc', 'doc.id', 'lr.doctor_id')
    .join('employees as e', 'e.id', 'doc.employee_id')
    .select(
      'lr.*',
      'p.patient_no',
      'p.first_name as patient_first_name',
      'p.last_name as patient_last_name',
      'p.gender as patient_gender',
      'p.date_of_birth as patient_date_of_birth',
      'e.first_name as doctor_first_name',
      'e.last_name as doctor_last_name',
      db.raw('(SELECT COUNT(*) FROM lab_request_items i WHERE i.lab_request_id = lr.id) as test_count'),
      db.raw("(SELECT GROUP_CONCAT(t.name ORDER BY t.name SEPARATOR ', ') FROM lab_request_items i JOIN lab_tests t ON t.id = i.lab_test_id WHERE i.lab_request_id = lr.id) as test_names")
    );
}

async function listRequests(q) {
  const query = requestBase();
  if (q.status) query.where('lr.status', q.status);
  if (q.pendingOnly) query.whereIn('lr.status', ['REQUESTED', 'SAMPLE_COLLECTED', 'IN_PROGRESS']);
  if (q.priority) query.where('lr.priority', q.priority);
  if (q.patientId) query.where('lr.patient_id', q.patientId);
  if (q.doctorId) query.where('lr.doctor_id', q.doctorId);
  if (q.dateFrom) query.where('lr.created_at', '>=', `${q.dateFrom} 00:00:00`);
  if (q.dateTo) query.where('lr.created_at', '<=', `${q.dateTo} 23:59:59`);
  if (q.search) {
    const s = like(q.search);
    query.where((b) =>
      b.where('lr.request_no', 'like', s).orWhere('p.patient_no', 'like', s).orWhereRaw("CONCAT(p.first_name, ' ', p.last_name) LIKE ?", [s])
    );
  }
  return paginate(query, q, { createdAt: 'lr.created_at', status: 'lr.status', priority: 'lr.priority', requestNo: 'lr.request_no' }, { by: 'createdAt', dir: 'desc' });
}

async function getRequest(id) {
  const request = await requestBase()
    .leftJoin('users as sc', 'sc.id', 'lr.sample_collected_by')
    .leftJoin('users as rq', 'rq.id', 'lr.requested_by')
    .select('sc.full_name as sample_collected_by_name', 'rq.full_name as requested_by_name')
    .where('lr.id', id)
    .first();
  if (!request) throw ApiError.notFound('Laboratory request not found');
  request.items = await db('lab_request_items as i')
    .join('lab_tests as t', 't.id', 'i.lab_test_id')
    .leftJoin('users as ue', 'ue.id', 'i.result_entered_by')
    .leftJoin('users as uu', 'uu.id', 'i.result_updated_by')
    .where('i.lab_request_id', id)
    .select(
      'i.*',
      't.code as test_code',
      't.name as test_name',
      't.category',
      't.sample_type',
      't.unit as default_unit',
      't.reference_range as default_reference_range',
      'ue.full_name as result_entered_by_name',
      'uu.full_name as result_updated_by_name'
    )
    .orderBy('t.name');
  return request;
}

async function createRequest(data, ctx) {
  const doctorId = data.doctorId || ctx.user.doctorId;
  if (!doctorId) {
    throw ApiError.validation('Select the requesting doctor.', [{ field: 'doctorId', message: 'Requesting doctor is required' }]);
  }
  const doctor = await db('doctors').where({ id: doctorId }).first('id', 'is_active');
  if (!doctor || !doctor.isActive) throw ApiError.validation('Requesting doctor not found.', [{ field: 'doctorId', message: 'Doctor not found' }]);
  const patient = await db('patients').where({ id: data.patientId }).first('id', 'is_active');
  if (!patient || !patient.isActive) throw ApiError.validation('Patient not found or archived.', [{ field: 'patientId', message: 'Patient not found' }]);
  if (data.medicalRecordId) {
    const rec = await db('medical_records').where({ id: data.medicalRecordId }).first('patient_id');
    if (!rec || rec.patientId !== data.patientId) throw ApiError.validation('Medical record does not belong to this patient.');
  }
  const testIds = [...new Set(data.testIds)];
  const tests = await db('lab_tests').whereIn('id', testIds).where('is_active', true).select('id', 'price');
  if (tests.length !== testIds.length) {
    throw ApiError.validation('One or more selected tests are unavailable.', [{ field: 'testIds', message: 'Invalid test selection' }]);
  }

  const id = await db.transaction(async (trx) => {
    const requestNo = await nextNumber(trx, 'LAB');
    const [newId] = await trx('lab_requests').insert({
      request_no: requestNo,
      patient_id: data.patientId,
      doctor_id: doctorId,
      medical_record_id: data.medicalRecordId ?? null,
      priority: data.priority,
      status: 'REQUESTED',
      clinical_notes: data.clinicalNotes ?? null,
      requested_by: ctx.user.id,
    });
    await trx('lab_request_items').insert(tests.map((t) => ({ lab_request_id: newId, lab_test_id: t.id, price: t.price, status: 'PENDING' })));
    await writeAudit(trx, ctx, 'LAB_REQUEST_CREATED', 'lab_request', newId, { requestNo, tests: testIds.length });
    return newId;
  });
  return getRequest(id);
}

async function lockRequest(trx, id) {
  const req = await trx('lab_requests').where({ id }).forUpdate().first();
  if (!req) throw ApiError.notFound('Laboratory request not found');
  return req;
}

async function collectSample(id, { notes }, ctx) {
  await db.transaction(async (trx) => {
    const request = await lockRequest(trx, id);
    if (request.status !== 'REQUESTED') throw ApiError.conflict('Sample has already been collected or the request is closed.', 'INVALID_STATUS');
    await trx('lab_requests').where({ id }).update({
      status: 'SAMPLE_COLLECTED',
      sample_collected_at: toSqlDateTime(new Date()),
      sample_collected_by: ctx.user.id,
      sample_notes: notes ?? null,
    });
    await writeAudit(trx, ctx, 'LAB_SAMPLE_COLLECTED', 'lab_request', id);
  });
  return getRequest(id);
}

/** Enter or correct results. Every change records who made it (and the previous value in the audit log). */
async function enterResults(id, { items }, ctx) {
  await db.transaction(async (trx) => {
    const request = await lockRequest(trx, id);
    if (!['SAMPLE_COLLECTED', 'IN_PROGRESS', 'COMPLETED'].includes(request.status)) {
      throw ApiError.conflict('Results can only be entered after the sample has been collected.', 'INVALID_STATUS');
    }
    const existing = await trx('lab_request_items').where({ lab_request_id: id });
    const byId = new Map(existing.map((i) => [i.id, i]));
    const now = toSqlDateTime(new Date());
    const changes = [];

    for (const r of items) {
      const item = byId.get(r.itemId);
      if (!item) throw ApiError.validation(`Result item ${r.itemId} does not belong to this request.`);
      const isCorrection = item.status === 'COMPLETED';
      const update = {
        result_value: r.resultValue,
        result_unit: r.resultUnit ?? null,
        reference_range: r.referenceRange ?? null,
        result_notes: r.resultNotes ?? null,
        is_abnormal: r.isAbnormal,
        status: 'COMPLETED',
      };
      if (isCorrection) {
        if (item.resultValue === r.resultValue && Boolean(item.isAbnormal) === r.isAbnormal && (item.resultNotes ?? null) === (r.resultNotes ?? null)) continue;
        update.result_updated_by = ctx.user.id;
        update.result_updated_at = now;
        changes.push({ itemId: item.id, previousValue: item.resultValue, newValue: r.resultValue });
      } else {
        update.result_entered_by = ctx.user.id;
        update.result_entered_at = now;
        changes.push({ itemId: item.id, newValue: r.resultValue });
      }
      await trx('lab_request_items').where({ id: item.id }).update(update);
    }

    const pending = await trx('lab_request_items').where({ lab_request_id: id, status: 'PENDING' }).count({ total: '*' }).first();
    const allDone = Number(pending.total) === 0;
    await trx('lab_requests').where({ id }).update({
      status: allDone ? 'COMPLETED' : 'IN_PROGRESS',
      completed_at: allDone ? request.completedAt || now : null,
    });
    if (changes.length) {
      await writeAudit(trx, ctx, request.status === 'COMPLETED' ? 'LAB_RESULT_CORRECTED' : 'LAB_RESULTS_ENTERED', 'lab_request', id, { changes });
    }
  });
  return getRequest(id);
}

async function cancelRequest(id, { reason }, ctx) {
  await db.transaction(async (trx) => {
    const request = await lockRequest(trx, id);
    if (!['REQUESTED', 'SAMPLE_COLLECTED'].includes(request.status)) {
      throw ApiError.conflict('Only requests without results can be cancelled.', 'INVALID_STATUS');
    }
    const billed = await trx('invoice_items as ii')
      .join('invoices as inv', 'inv.id', 'ii.invoice_id')
      .join('lab_request_items as li', 'li.id', 'ii.source_id')
      .where('ii.source_type', 'LAB_ITEM')
      .where('li.lab_request_id', id)
      .whereNot('inv.status', 'CANCELLED')
      .first('ii.id');
    if (billed) throw ApiError.conflict('This request has already been billed. Cancel the invoice first.', 'ALREADY_BILLED');
    await trx('lab_requests').where({ id }).update({ status: 'CANCELLED', cancel_reason: reason });
    await writeAudit(trx, ctx, 'LAB_REQUEST_CANCELLED', 'lab_request', id);
  });
  return getRequest(id);
}

module.exports = { listTests, createTest, updateTest, listRequests, getRequest, createRequest, collectSample, enterResults, cancelRequest };
