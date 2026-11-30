'use strict';

const db = require('../../database/db');
const ApiError = require('../../utils/api-error');
const { like } = require('../../utils/pagination');
const { writeAudit } = require('../../utils/audit');

function baseQuery() {
  return db('departments as d').select(
    'd.*',
    db.raw(
      `(SELECT COUNT(*) FROM doctors doc JOIN employees e ON e.id = doc.employee_id
        WHERE e.department_id = d.id AND doc.is_active = 1) as doctor_count`
    ),
    db.raw(`(SELECT COUNT(*) FROM employees e2 WHERE e2.department_id = d.id AND e2.status <> 'INACTIVE') as staff_count`)
  );
}

async function list(q) {
  const query = baseQuery().orderBy('d.name');
  if (q.search) {
    const s = like(q.search);
    query.where((b) => b.where('d.name', 'like', s).orWhere('d.code', 'like', s));
  }
  if (q.status === 'active') query.where('d.is_active', true);
  if (q.status === 'inactive') query.where('d.is_active', false);
  return query;
}

async function getById(id) {
  const dept = await baseQuery().where('d.id', id).first();
  if (!dept) throw ApiError.notFound('Department not found');
  dept.doctors = await db('doctors as doc')
    .join('employees as e', 'e.id', 'doc.employee_id')
    .where('e.department_id', id)
    .select('doc.id', 'e.first_name', 'e.last_name', 'doc.specialization', 'doc.is_active', 'doc.consultation_fee', 'e.phone')
    .orderBy('e.first_name');
  return dept;
}

async function assertUnique(data, excludeId) {
  const errors = [];
  const byCode = db('departments').where({ code: data.code });
  const byName = db('departments').where({ name: data.name });
  if (excludeId) {
    byCode.whereNot('id', excludeId);
    byName.whereNot('id', excludeId);
  }
  if (await byCode.first('id')) errors.push({ field: 'code', message: 'This code is already used' });
  if (await byName.first('id')) errors.push({ field: 'name', message: 'A department with this name already exists' });
  if (errors.length) throw ApiError.conflict('Department code or name already exists.', 'DUPLICATE', errors);
}

function toRow(data) {
  return {
    code: data.code,
    name: data.name,
    description: data.description ?? null,
    location: data.location ?? null,
    phone: data.phone ?? null,
  };
}

async function create(data, ctx) {
  await assertUnique(data);
  const id = await db.transaction(async (trx) => {
    const [newId] = await trx('departments').insert(toRow(data));
    await writeAudit(trx, ctx, 'DEPARTMENT_CREATED', 'department', newId, { code: data.code });
    return newId;
  });
  return getById(id);
}

async function update(id, data, ctx) {
  await getById(id);
  await assertUnique(data, id);
  await db.transaction(async (trx) => {
    await trx('departments').where({ id }).update(toRow(data));
    await writeAudit(trx, ctx, 'DEPARTMENT_UPDATED', 'department', id);
  });
  return getById(id);
}

async function setStatus(id, isActive, ctx) {
  await getById(id);
  await db.transaction(async (trx) => {
    await trx('departments').where({ id }).update({ is_active: isActive });
    await writeAudit(trx, ctx, isActive ? 'DEPARTMENT_ACTIVATED' : 'DEPARTMENT_DEACTIVATED', 'department', id);
  });
  return getById(id);
}

module.exports = { list, getById, create, update, setStatus };
