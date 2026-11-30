'use strict';

const db = require('../../database/db');
const ApiError = require('../../utils/api-error');
const { paginate, like } = require('../../utils/pagination');
const { writeAudit } = require('../../utils/audit');
const { nextNumber } = require('../../utils/sequence');
const { toSqlDate, toSqlDateTime, daysBetweenInclusive, addDays, parseSqlDateTime } = require('../../utils/dates');

/* ----------------------------- Employees ----------------------------- */

function baseQuery() {
  return db('employees as e')
    .leftJoin('departments as d', 'd.id', 'e.department_id')
    .leftJoin('users as u', 'u.employee_id', 'e.id')
    .leftJoin('doctors as doc', 'doc.employee_id', 'e.id')
    .select(
      'e.*',
      'd.name as department_name',
      'u.id as user_id',
      'u.username',
      'doc.id as doctor_id'
    );
}

async function list(q) {
  const query = baseQuery();
  if (q.search) {
    const s = like(q.search);
    query.where((b) =>
      b
        .where('e.first_name', 'like', s)
        .orWhere('e.last_name', 'like', s)
        .orWhere('e.employee_no', 'like', s)
        .orWhere('e.phone', 'like', s)
        .orWhere('e.nic', 'like', s)
    );
  }
  if (q.departmentId) query.where('e.department_id', q.departmentId);
  if (q.employeeType) query.where('e.employee_type', q.employeeType);
  if (q.status) query.where('e.status', q.status);
  return paginate(
    query,
    q,
    { employeeNo: 'e.employee_no', name: 'e.first_name', type: 'e.employee_type', department: 'd.name', status: 'e.status', hireDate: 'e.hire_date' },
    { by: 'name', dir: 'asc' }
  );
}

async function getById(id) {
  const emp = await baseQuery().where('e.id', id).first();
  if (!emp) throw ApiError.notFound('Employee not found');
  return emp;
}

async function assertUniqueNic(nic, excludeId) {
  if (!nic) return;
  const q = db('employees').where({ nic });
  if (excludeId) q.whereNot('id', excludeId);
  if (await q.first('id')) {
    throw ApiError.conflict('Another employee already has this NIC.', 'DUPLICATE', [{ field: 'nic', message: 'NIC already exists' }]);
  }
}

async function assertDepartment(departmentId, conn = db) {
  if (!departmentId) return;
  const dept = await conn('departments').where({ id: departmentId }).first('id', 'is_active');
  if (!dept) throw ApiError.validation('Department not found', [{ field: 'departmentId', message: 'Department not found' }]);
}

function toRow(data) {
  return {
    first_name: data.firstName,
    last_name: data.lastName,
    gender: data.gender ?? null,
    date_of_birth: data.dateOfBirth ?? null,
    nic: data.nic ?? null,
    phone: data.phone ?? null,
    email: data.email ?? null,
    address: data.address ?? null,
    job_title: data.jobTitle ?? null,
    department_id: data.departmentId ?? null,
    hire_date: data.hireDate ?? null,
  };
}

/** Shared with the doctors module (a doctor is also an employee). */
async function insertEmployee(trx, data, employeeType) {
  const employeeNo = await nextNumber(trx, 'EMP', { yearly: false, pad: 5 });
  const [id] = await trx('employees').insert({ ...toRow(data), employee_no: employeeNo, employee_type: employeeType, status: 'ACTIVE' });
  return { id, employeeNo };
}

async function create(data, ctx) {
  await assertUniqueNic(data.nic);
  await assertDepartment(data.departmentId);
  const id = await db.transaction(async (trx) => {
    const emp = await insertEmployee(trx, data, data.employeeType);
    await writeAudit(trx, ctx, 'EMPLOYEE_CREATED', 'employee', emp.id, { employeeNo: emp.employeeNo });
    return emp.id;
  });
  return getById(id);
}

async function update(id, data, ctx) {
  const existing = await getById(id);
  if ((existing.employeeType === 'DOCTOR') !== (data.employeeType === 'DOCTOR')) {
    throw ApiError.validation('Doctor employees are managed from the Doctors module.', [
      { field: 'employeeType', message: 'Type cannot be changed to or from Doctor here' },
    ]);
  }
  await assertUniqueNic(data.nic, id);
  await assertDepartment(data.departmentId);
  await db.transaction(async (trx) => {
    await trx('employees').where({ id }).update({ ...toRow(data), employee_type: data.employeeType });
    await writeAudit(trx, ctx, 'EMPLOYEE_UPDATED', 'employee', id);
  });
  return getById(id);
}

async function setStatus(id, status, ctx) {
  const existing = await getById(id);
  await db.transaction(async (trx) => {
    await trx('employees').where({ id }).update({ status });
    if (existing.doctorId) await trx('doctors').where({ id: existing.doctorId }).update({ is_active: status !== 'INACTIVE' });
    await writeAudit(trx, ctx, 'EMPLOYEE_STATUS_CHANGED', 'employee', id, { from: existing.status, to: status });
  });
  return getById(id);
}

/* ----------------------------- Attendance ----------------------------- */

async function attendanceSheet({ date, departmentId }) {
  const q = db('employees as e')
    .leftJoin('departments as d', 'd.id', 'e.department_id')
    .leftJoin('attendance as a', function joinAttendance() {
      this.on('a.employee_id', '=', 'e.id').andOn('a.attendance_date', '=', db.raw('?', [date]));
    })
    .whereNot('e.status', 'INACTIVE')
    .select(
      'e.id as employee_id',
      'e.employee_no',
      'e.first_name',
      'e.last_name',
      'e.employee_type',
      'd.name as department_name',
      'a.id as attendance_id',
      'a.status',
      'a.check_in',
      'a.check_out',
      'a.notes'
    )
    .orderBy(['e.first_name', 'e.last_name']);
  if (departmentId) q.where('e.department_id', departmentId);
  return q;
}

async function saveAttendance({ date, records }, ctx) {
  if (date > toSqlDate(new Date())) {
    throw ApiError.validation('Attendance cannot be recorded for a future date.', [{ field: 'date', message: 'Future dates are not allowed' }]);
  }
  const ids = [...new Set(records.map((r) => r.employeeId))];
  const found = await db('employees').whereIn('id', ids).pluck('id');
  if (found.length !== ids.length) throw ApiError.validation('One or more employees were not found.');

  await db.transaction(async (trx) => {
    for (const r of records) {
      await trx('attendance')
        .insert({
          employee_id: r.employeeId,
          attendance_date: date,
          status: r.status,
          check_in: r.checkIn ?? null,
          check_out: r.checkOut ?? null,
          notes: r.notes ?? null,
          recorded_by: ctx.user.id,
        })
        .onConflict(['employee_id', 'attendance_date'])
        .merge(['status', 'check_in', 'check_out', 'notes', 'recorded_by']);
    }
    await writeAudit(trx, ctx, 'ATTENDANCE_RECORDED', 'attendance', date, { count: records.length });
  });
  return attendanceSheet({ date });
}

async function attendanceHistory(employeeId, { dateFrom, dateTo }) {
  await getById(employeeId);
  const to = dateTo || toSqlDate(new Date());
  const from = dateFrom || toSqlDate(addDays(parseSqlDateTime(to), -30));
  return db('attendance')
    .where({ employee_id: employeeId })
    .whereBetween('attendance_date', [from, to])
    .select('id', 'attendance_date', 'status', 'check_in', 'check_out', 'notes')
    .orderBy('attendance_date', 'desc');
}

/* ------------------------------- Leave -------------------------------- */

function leaveBase() {
  return db('leave_requests as l')
    .join('employees as e', 'e.id', 'l.employee_id')
    .leftJoin('departments as d', 'd.id', 'e.department_id')
    .leftJoin('users as r', 'r.id', 'l.reviewed_by')
    .select(
      'l.*',
      'e.employee_no',
      'e.first_name',
      'e.last_name',
      'd.name as department_name',
      'r.full_name as reviewed_by_name'
    );
}

async function listLeave(q) {
  const query = leaveBase();
  if (q.employeeId) query.where('l.employee_id', q.employeeId);
  if (q.status) query.where('l.status', q.status);
  if (q.dateFrom) query.where('l.end_date', '>=', q.dateFrom);
  if (q.dateTo) query.where('l.start_date', '<=', q.dateTo);
  if (q.search) {
    const s = like(q.search);
    query.where((b) => b.where('e.first_name', 'like', s).orWhere('e.last_name', 'like', s).orWhere('e.employee_no', 'like', s));
  }
  return paginate(query, q, { startDate: 'l.start_date', status: 'l.status', createdAt: 'l.created_at' }, { by: 'startDate', dir: 'desc' });
}

async function getLeave(id) {
  const leave = await leaveBase().where('l.id', id).first();
  if (!leave) throw ApiError.notFound('Leave request not found');
  return leave;
}

async function createLeave(data, ctx) {
  await getById(data.employeeId);
  const overlap = await db('leave_requests')
    .where({ employee_id: data.employeeId })
    .whereIn('status', ['PENDING', 'APPROVED'])
    .where('start_date', '<=', data.endDate)
    .where('end_date', '>=', data.startDate)
    .first('id');
  if (overlap) throw ApiError.conflict('This employee already has leave recorded for an overlapping period.', 'LEAVE_OVERLAP');

  const id = await db.transaction(async (trx) => {
    const [newId] = await trx('leave_requests').insert({
      employee_id: data.employeeId,
      leave_type: data.leaveType,
      start_date: data.startDate,
      end_date: data.endDate,
      days: daysBetweenInclusive(data.startDate, data.endDate),
      reason: data.reason ?? null,
      status: 'PENDING',
      created_by: ctx.user.id,
    });
    await writeAudit(trx, ctx, 'LEAVE_CREATED', 'leave', newId, { employeeId: data.employeeId });
    return newId;
  });
  return getLeave(id);
}

const LEAVE_TRANSITIONS = {
  PENDING: ['APPROVED', 'REJECTED', 'CANCELLED'],
  APPROVED: ['CANCELLED'],
  REJECTED: [],
  CANCELLED: [],
};

async function setLeaveStatus(id, { status, reviewNote }, ctx) {
  const leave = await getLeave(id);
  if (!LEAVE_TRANSITIONS[leave.status].includes(status)) {
    throw ApiError.conflict(`A ${leave.status.toLowerCase()} leave request cannot be changed to ${status.toLowerCase()}.`, 'INVALID_STATUS');
  }
  await db.transaction(async (trx) => {
    await trx('leave_requests').where({ id }).update({
      status,
      review_note: reviewNote ?? null,
      reviewed_by: ctx.user.id,
      reviewed_at: toSqlDateTime(new Date()),
    });
    await writeAudit(trx, ctx, `LEAVE_${status}`, 'leave', id);
  });
  return getLeave(id);
}

module.exports = {
  list,
  getById,
  create,
  update,
  setStatus,
  insertEmployee,
  assertDepartment,
  assertUniqueNic,
  attendanceSheet,
  saveAttendance,
  attendanceHistory,
  listLeave,
  createLeave,
  setLeaveStatus,
};
