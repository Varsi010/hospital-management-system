'use strict';

const db = require('../../database/db');
const ApiError = require('../../utils/api-error');
const { paginate, like } = require('../../utils/pagination');
const { writeAudit } = require('../../utils/audit');
const { insertEmployee, assertDepartment, assertUniqueNic } = require('../staff/staff.service');
const { parseSqlDateTime, toSqlDateTime, addMinutes, pad } = require('../../utils/dates');

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function baseQuery() {
  return db('doctors as doc')
    .join('employees as e', 'e.id', 'doc.employee_id')
    .leftJoin('departments as d', 'd.id', 'e.department_id')
    .leftJoin('users as u', 'u.employee_id', 'e.id')
    .select(
      'doc.id',
      'doc.employee_id',
      'doc.specialization',
      'doc.qualifications',
      'doc.license_no',
      'doc.consultation_fee',
      'doc.room_no',
      'doc.is_active',
      'doc.created_at',
      'e.employee_no',
      'e.first_name',
      'e.last_name',
      'e.gender',
      'e.date_of_birth',
      'e.nic',
      'e.phone',
      'e.email',
      'e.address',
      'e.hire_date',
      'e.department_id',
      'd.name as department_name',
      'u.username'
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
        .orWhere('doc.specialization', 'like', s)
        .orWhere('doc.license_no', 'like', s)
    );
  }
  if (q.departmentId) query.where('e.department_id', q.departmentId);
  if (q.status === 'active') query.where('doc.is_active', true);
  if (q.status === 'inactive') query.where('doc.is_active', false);
  return paginate(
    query,
    q,
    { name: 'e.first_name', specialization: 'doc.specialization', department: 'd.name', fee: 'doc.consultation_fee' },
    { by: 'name', dir: 'asc' }
  );
}

/** Lightweight list for drop-downs (any signed-in user). */
async function options({ departmentId, search }) {
  const q = db('doctors as doc')
    .join('employees as e', 'e.id', 'doc.employee_id')
    .leftJoin('departments as d', 'd.id', 'e.department_id')
    .where('doc.is_active', true)
    .select(
      'doc.id',
      'e.first_name',
      'e.last_name',
      'doc.specialization',
      'doc.consultation_fee',
      'e.department_id',
      'd.name as department_name'
    )
    .orderBy(['e.first_name', 'e.last_name']);
  if (departmentId) q.where('e.department_id', departmentId);
  if (search) {
    const s = like(search);
    q.where((b) => b.where('e.first_name', 'like', s).orWhere('e.last_name', 'like', s).orWhere('doc.specialization', 'like', s));
  }
  return q;
}

async function getSchedules(doctorId) {
  return db('doctor_schedules')
    .where({ doctor_id: doctorId, is_active: true })
    .select('id', 'day_of_week', 'start_time', 'end_time', 'slot_minutes')
    .orderBy(['day_of_week', 'start_time']);
}

async function getById(id) {
  const doctor = await baseQuery().where('doc.id', id).first();
  if (!doctor) throw ApiError.notFound('Doctor not found');
  doctor.schedules = await getSchedules(id);
  return doctor;
}

async function assertUniqueLicense(licenseNo, excludeId) {
  const q = db('doctors').where({ license_no: licenseNo });
  if (excludeId) q.whereNot('id', excludeId);
  if (await q.first('id')) {
    throw ApiError.conflict('Another doctor already has this licence number.', 'DUPLICATE', [
      { field: 'licenseNo', message: 'Licence number already exists' },
    ]);
  }
}

function doctorRow(data) {
  return {
    specialization: data.specialization,
    qualifications: data.qualifications ?? null,
    license_no: data.licenseNo,
    consultation_fee: data.consultationFee,
    room_no: data.roomNo ?? null,
  };
}

async function create(data, ctx) {
  await assertDepartment(data.departmentId);
  await assertUniqueNic(data.nic);
  await assertUniqueLicense(data.licenseNo);
  const id = await db.transaction(async (trx) => {
    const emp = await insertEmployee(trx, { ...data, jobTitle: `Doctor - ${data.specialization}` }, 'DOCTOR');
    const [doctorId] = await trx('doctors').insert({ ...doctorRow(data), employee_id: emp.id, is_active: true });
    await writeAudit(trx, ctx, 'DOCTOR_CREATED', 'doctor', doctorId, { employeeNo: emp.employeeNo });
    return doctorId;
  });
  return getById(id);
}

async function update(id, data, ctx) {
  const existing = await getById(id);
  await assertDepartment(data.departmentId);
  const nicOwner = data.nic ? await db('employees').where({ nic: data.nic }).whereNot('id', existing.employeeId).first('id') : null;
  if (nicOwner) throw ApiError.conflict('Another employee already has this NIC.', 'DUPLICATE', [{ field: 'nic', message: 'NIC already exists' }]);
  await assertUniqueLicense(data.licenseNo, id);

  await db.transaction(async (trx) => {
    await trx('employees').where({ id: existing.employeeId }).update({
      first_name: data.firstName,
      last_name: data.lastName,
      gender: data.gender ?? null,
      date_of_birth: data.dateOfBirth ?? null,
      nic: data.nic ?? null,
      phone: data.phone ?? null,
      email: data.email ?? null,
      address: data.address ?? null,
      department_id: data.departmentId,
      hire_date: data.hireDate ?? null,
      job_title: `Doctor - ${data.specialization}`,
    });
    await trx('doctors').where({ id }).update(doctorRow(data));
    await writeAudit(trx, ctx, 'DOCTOR_UPDATED', 'doctor', id, {
      departmentChanged: existing.departmentId !== data.departmentId ? { from: existing.departmentId, to: data.departmentId } : undefined,
    });
  });
  return getById(id);
}

async function setStatus(id, isActive, ctx) {
  const existing = await getById(id);
  await db.transaction(async (trx) => {
    await trx('doctors').where({ id }).update({ is_active: isActive });
    await trx('employees').where({ id: existing.employeeId }).update({ status: isActive ? 'ACTIVE' : 'INACTIVE' });
    await writeAudit(trx, ctx, isActive ? 'DOCTOR_ACTIVATED' : 'DOCTOR_DEACTIVATED', 'doctor', id);
  });
  return getById(id);
}

async function replaceSchedules(id, blocks, ctx) {
  await getById(id);
  // Reject overlapping blocks on the same day.
  for (let day = 0; day <= 6; day += 1) {
    const sorted = blocks.filter((b) => b.dayOfWeek === day).sort((a, b) => a.startTime.localeCompare(b.startTime));
    for (let i = 1; i < sorted.length; i += 1) {
      if (sorted[i].startTime < sorted[i - 1].endTime) {
        throw ApiError.validation(`Schedule blocks overlap on ${DAY_NAMES[day]}.`, [
          { field: 'schedules', message: `Overlapping time blocks on ${DAY_NAMES[day]}` },
        ]);
      }
    }
  }
  await db.transaction(async (trx) => {
    await trx('doctor_schedules').where({ doctor_id: id }).del();
    if (blocks.length) {
      await trx('doctor_schedules').insert(
        blocks.map((b) => ({
          doctor_id: id,
          day_of_week: b.dayOfWeek,
          start_time: b.startTime,
          end_time: b.endTime,
          slot_minutes: b.slotMinutes,
          is_active: true,
        }))
      );
    }
    await writeAudit(trx, ctx, 'DOCTOR_SCHEDULE_UPDATED', 'doctor', id, { blocks: blocks.length });
  });
  return getSchedules(id);
}

/** Available booking slots for a doctor on a date (schedule minus booked appointments). */
async function availability(id, date) {
  const doctor = await db('doctors').where({ id }).first('id', 'is_active');
  if (!doctor) throw ApiError.notFound('Doctor not found');
  const day = parseSqlDateTime(date).getDay();
  const blocks = await db('doctor_schedules')
    .where({ doctor_id: id, day_of_week: day, is_active: true })
    .orderBy('start_time');
  const booked = await db('appointments')
    .where({ doctor_id: id })
    .whereIn('status', ['SCHEDULED', 'CHECKED_IN', 'COMPLETED'])
    .where('start_at', '<', `${date} 23:59:59`)
    .where('end_at', '>', `${date} 00:00:00`)
    .select('start_at', 'end_at');

  const now = new Date();
  const slots = [];
  for (const b of blocks) {
    let cursor = parseSqlDateTime(`${date} ${b.startTime}`);
    const blockEnd = parseSqlDateTime(`${date} ${b.endTime}`);
    while (addMinutes(cursor, b.slotMinutes) <= blockEnd) {
      const slotEnd = addMinutes(cursor, b.slotMinutes);
      const startStr = toSqlDateTime(cursor);
      const endStr = toSqlDateTime(slotEnd);
      const taken = booked.some((a) => a.startAt < endStr && a.endAt > startStr);
      slots.push({
        start: `${pad(cursor.getHours())}:${pad(cursor.getMinutes())}`,
        end: `${pad(slotEnd.getHours())}:${pad(slotEnd.getMinutes())}`,
        durationMinutes: b.slotMinutes,
        available: !taken && cursor > now,
        booked: taken,
      });
      cursor = slotEnd;
    }
  }
  return { date, dayOfWeek: day, isActive: Boolean(doctor.isActive), hasSchedule: blocks.length > 0, slots };
}

module.exports = { list, options, getById, create, update, setStatus, getSchedules, replaceSchedules, availability, DAY_NAMES };
