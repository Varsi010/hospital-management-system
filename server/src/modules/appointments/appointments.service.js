'use strict';

const db = require('../../database/db');
const ApiError = require('../../utils/api-error');
const { paginate, like } = require('../../utils/pagination');
const { writeAudit } = require('../../utils/audit');
const { nextNumber } = require('../../utils/sequence');
const { isRole } = require('../../utils/context');
const { toSqlDate, toSqlDateTime, parseSqlDateTime, addMinutes, daysBetweenInclusive } = require('../../utils/dates');

// Statuses that occupy a doctor's time slot.
const BLOCKING = ['SCHEDULED', 'CHECKED_IN', 'COMPLETED'];

function baseQuery() {
  return db('appointments as a')
    .join('patients as p', 'p.id', 'a.patient_id')
    .join('doctors as doc', 'doc.id', 'a.doctor_id')
    .join('employees as e', 'e.id', 'doc.employee_id')
    .leftJoin('departments as d', 'd.id', 'e.department_id')
    .select(
      'a.*',
      'p.patient_no',
      'p.first_name as patient_first_name',
      'p.last_name as patient_last_name',
      'p.phone as patient_phone',
      'e.first_name as doctor_first_name',
      'e.last_name as doctor_last_name',
      'doc.specialization',
      'doc.consultation_fee',
      'e.department_id',
      'd.name as department_name'
    );
}

/** Doctors only see their own appointments in lists/calendars. */
function applyScope(query, ctx) {
  if (ctx && isRole(ctx.user, 'DOCTOR')) query.where('a.doctor_id', ctx.user.doctorId || 0);
}

function applyFilters(query, q) {
  if (q.dateFrom) query.where('a.start_at', '>=', `${q.dateFrom} 00:00:00`);
  if (q.dateTo) query.where('a.start_at', '<=', `${q.dateTo} 23:59:59`);
  if (q.doctorId) query.where('a.doctor_id', q.doctorId);
  if (q.patientId) query.where('a.patient_id', q.patientId);
  if (q.departmentId) query.where('e.department_id', q.departmentId);
  if (q.status) query.where('a.status', q.status);
  if (q.search) {
    const s = like(q.search);
    query.where((b) =>
      b
        .where('a.appointment_no', 'like', s)
        .orWhere('p.patient_no', 'like', s)
        .orWhereRaw("CONCAT(p.first_name, ' ', p.last_name) LIKE ?", [s])
        .orWhereRaw("CONCAT(e.first_name, ' ', e.last_name) LIKE ?", [s])
    );
  }
}

async function list(q, ctx) {
  const query = baseQuery();
  applyScope(query, ctx);
  applyFilters(query, q);
  return paginate(
    query,
    q,
    { startAt: 'a.start_at', status: 'a.status', patient: 'p.first_name', doctor: 'e.first_name', appointmentNo: 'a.appointment_no' },
    { by: 'startAt', dir: 'desc' }
  );
}

async function calendar(q, ctx) {
  if (daysBetweenInclusive(q.dateFrom, q.dateTo) > 62) {
    throw ApiError.validation('Calendar range cannot exceed 62 days.', [{ field: 'dateTo', message: 'Range too large' }]);
  }
  const query = baseQuery().whereNot('a.status', 'CANCELLED').orderBy('a.start_at');
  applyScope(query, ctx);
  applyFilters(query, { dateFrom: q.dateFrom, dateTo: q.dateTo, doctorId: q.doctorId, departmentId: q.departmentId });
  return query;
}

async function getById(id, ctx) {
  const appt = await baseQuery().where('a.id', id).first();
  if (!appt) throw ApiError.notFound('Appointment not found');
  if (ctx && isRole(ctx.user, 'DOCTOR') && appt.doctorId !== ctx.user.doctorId) {
    throw ApiError.forbidden('You can only view your own appointments.');
  }
  appt.history = await db('appointment_history as h')
    .leftJoin('users as u', 'u.id', 'h.changed_by')
    .where('h.appointment_id', id)
    .select('h.*', 'u.full_name as changed_by_name')
    .orderBy('h.id', 'asc');
  appt.visit = (await db('outpatient_visits').where({ appointment_id: id }).first('id', 'visit_no', 'status')) || null;
  return appt;
}

function buildTimes(date, startTime, durationMinutes) {
  const start = parseSqlDateTime(`${date} ${startTime}`);
  const end = addMinutes(start, durationMinutes);
  if (toSqlDate(end) !== date) {
    throw ApiError.validation('The appointment must end on the same day.', [{ field: 'durationMinutes', message: 'Ends after midnight' }]);
  }
  if (start <= new Date()) {
    throw ApiError.validation('Appointments cannot be booked in the past.', [{ field: 'startTime', message: 'Choose a future time' }]);
  }
  return { start, startAt: toSqlDateTime(start), endAt: toSqlDateTime(end) };
}

/** If the doctor has a weekly schedule, the appointment must fit inside one block. */
async function assertWithinSchedule(trx, doctorId, date, startAt, endAt) {
  const all = await trx('doctor_schedules').where({ doctor_id: doctorId, is_active: true }).select('day_of_week', 'start_time', 'end_time');
  if (!all.length) return; // no schedule configured => no restriction
  const day = parseSqlDateTime(date).getDay();
  const startTime = startAt.slice(11);
  const endTime = endAt.slice(11);
  const fits = all.some((b) => b.dayOfWeek === day && startTime >= b.startTime && endTime <= b.endTime);
  if (!fits) {
    throw ApiError.conflict("The selected time is outside the doctor's working schedule.", 'OUTSIDE_SCHEDULE', [
      { field: 'startTime', message: 'Doctor is not available at this time' },
    ]);
  }
}

async function assertNoConflicts(trx, { doctorId, patientId, startAt, endAt, excludeId }) {
  const overlapping = () => {
    const q = trx('appointments').whereIn('status', BLOCKING).where('start_at', '<', endAt).where('end_at', '>', startAt);
    if (excludeId) q.whereNot('id', excludeId);
    return q;
  };
  const doctorClash = await overlapping().where('doctor_id', doctorId).first('appointment_no', 'start_at');
  if (doctorClash) {
    throw ApiError.conflict(
      `The doctor already has appointment ${doctorClash.appointmentNo} at ${doctorClash.startAt.slice(11, 16)}.`,
      'SCHEDULE_CONFLICT',
      [{ field: 'startTime', message: 'Time slot already booked for this doctor' }]
    );
  }
  const patientClash = await overlapping().where('patient_id', patientId).first('appointment_no', 'start_at');
  if (patientClash) {
    throw ApiError.conflict(
      `The patient already has appointment ${patientClash.appointmentNo} at ${patientClash.startAt.slice(11, 16)}.`,
      'PATIENT_CONFLICT',
      [{ field: 'startTime', message: 'Patient already has an appointment at this time' }]
    );
  }
}

async function addHistory(trx, appointmentId, entry, ctx) {
  await trx('appointment_history').insert({
    appointment_id: appointmentId,
    action: entry.action,
    from_status: entry.fromStatus ?? null,
    to_status: entry.toStatus ?? null,
    old_start_at: entry.oldStartAt ?? null,
    new_start_at: entry.newStartAt ?? null,
    note: entry.note ?? null,
    changed_by: ctx.user.id,
  });
}

async function create(data, ctx) {
  const { startAt, endAt } = buildTimes(data.date, data.startTime, data.durationMinutes);
  const id = await db.transaction(async (trx) => {
    // Lock the doctor row so concurrent bookings for the same doctor are serialised.
    const doctor = await trx('doctors').where({ id: data.doctorId }).forUpdate().first('id', 'is_active');
    if (!doctor || !doctor.isActive) {
      throw ApiError.validation('Selected doctor is not available.', [{ field: 'doctorId', message: 'Doctor not found or inactive' }]);
    }
    const patient = await trx('patients').where({ id: data.patientId }).first('id', 'is_active');
    if (!patient || !patient.isActive) {
      throw ApiError.validation('Selected patient was not found or is archived.', [{ field: 'patientId', message: 'Patient not found' }]);
    }
    await assertWithinSchedule(trx, data.doctorId, data.date, startAt, endAt);
    await assertNoConflicts(trx, { doctorId: data.doctorId, patientId: data.patientId, startAt, endAt });

    const appointmentNo = await nextNumber(trx, 'APT');
    const [newId] = await trx('appointments').insert({
      appointment_no: appointmentNo,
      patient_id: data.patientId,
      doctor_id: data.doctorId,
      start_at: startAt,
      end_at: endAt,
      reason: data.reason ?? null,
      status: 'SCHEDULED',
      created_by: ctx.user.id,
    });
    await addHistory(trx, newId, { action: 'CREATED', toStatus: 'SCHEDULED', newStartAt: startAt }, ctx);
    await writeAudit(trx, ctx, 'APPOINTMENT_CREATED', 'appointment', newId, { appointmentNo });
    return newId;
  });
  return getById(id);
}

async function lockAppointment(trx, id) {
  const appt = await trx('appointments').where({ id }).forUpdate().first();
  if (!appt) throw ApiError.notFound('Appointment not found');
  return appt;
}

function assertStatus(appt, allowed, actionLabel) {
  if (!allowed.includes(appt.status)) {
    throw ApiError.conflict(`Cannot ${actionLabel} an appointment that is ${appt.status.replace('_', ' ').toLowerCase()}.`, 'INVALID_STATUS');
  }
}

async function reschedule(id, data, ctx) {
  const { startAt, endAt } = buildTimes(data.date, data.startTime, data.durationMinutes);
  await db.transaction(async (trx) => {
    const appt = await lockAppointment(trx, id);
    assertStatus(appt, ['SCHEDULED'], 'reschedule');
    await trx('doctors').where({ id: appt.doctorId }).forUpdate().first('id');
    await assertWithinSchedule(trx, appt.doctorId, data.date, startAt, endAt);
    await assertNoConflicts(trx, { doctorId: appt.doctorId, patientId: appt.patientId, startAt, endAt, excludeId: id });
    await trx('appointments').where({ id }).update({ start_at: startAt, end_at: endAt });
    await addHistory(trx, id, { action: 'RESCHEDULED', fromStatus: appt.status, toStatus: appt.status, oldStartAt: appt.startAt, newStartAt: startAt, note: data.note }, ctx);
    await writeAudit(trx, ctx, 'APPOINTMENT_RESCHEDULED', 'appointment', id, { from: appt.startAt, to: startAt });
  });
  return getById(id);
}

async function cancel(id, reason, ctx) {
  await db.transaction(async (trx) => {
    const appt = await lockAppointment(trx, id);
    assertStatus(appt, ['SCHEDULED', 'CHECKED_IN'], 'cancel');
    await trx('appointments').where({ id }).update({ status: 'CANCELLED', cancel_reason: reason });
    await trx('outpatient_visits').where({ appointment_id: id }).whereNot('status', 'COMPLETED').update({ status: 'CANCELLED' });
    await addHistory(trx, id, { action: 'CANCELLED', fromStatus: appt.status, toStatus: 'CANCELLED', note: reason }, ctx);
    await writeAudit(trx, ctx, 'APPOINTMENT_CANCELLED', 'appointment', id);
  });
  return getById(id);
}

/** Check-in also opens an outpatient visit for the patient. */
async function checkIn(id, ctx) {
  await db.transaction(async (trx) => {
    const appt = await lockAppointment(trx, id);
    assertStatus(appt, ['SCHEDULED'], 'check in');
    if (appt.startAt.slice(0, 10) !== toSqlDate(new Date())) {
      throw ApiError.conflict('Patients can only be checked in on the day of the appointment.', 'NOT_TODAY');
    }
    const now = toSqlDateTime(new Date());
    await trx('appointments').where({ id }).update({ status: 'CHECKED_IN', checked_in_at: now });
    const visitNo = await nextNumber(trx, 'OPD');
    await trx('outpatient_visits').insert({
      visit_no: visitNo,
      patient_id: appt.patientId,
      doctor_id: appt.doctorId,
      appointment_id: id,
      visit_at: now,
      reason: appt.reason,
      status: 'WAITING',
      created_by: ctx.user.id,
    });
    await addHistory(trx, id, { action: 'CHECKED_IN', fromStatus: appt.status, toStatus: 'CHECKED_IN' }, ctx);
    await writeAudit(trx, ctx, 'APPOINTMENT_CHECKED_IN', 'appointment', id, { visitNo });
  });
  return getById(id);
}

async function complete(id, ctx) {
  await db.transaction(async (trx) => {
    const appt = await lockAppointment(trx, id);
    assertStatus(appt, ['CHECKED_IN'], 'complete');
    if (isRole(ctx.user, 'DOCTOR') && appt.doctorId !== ctx.user.doctorId) {
      throw ApiError.forbidden('You can only complete your own appointments.');
    }
    await trx('appointments').where({ id }).update({ status: 'COMPLETED', completed_at: toSqlDateTime(new Date()) });
    await trx('outpatient_visits').where({ appointment_id: id }).update({ status: 'COMPLETED' });
    await addHistory(trx, id, { action: 'COMPLETED', fromStatus: appt.status, toStatus: 'COMPLETED' }, ctx);
    await writeAudit(trx, ctx, 'APPOINTMENT_COMPLETED', 'appointment', id);
  });
  return getById(id);
}

async function markNoShow(id, ctx) {
  await db.transaction(async (trx) => {
    const appt = await lockAppointment(trx, id);
    assertStatus(appt, ['SCHEDULED'], 'mark as no-show');
    if (parseSqlDateTime(appt.startAt) > new Date()) {
      throw ApiError.conflict('An appointment can only be marked as no-show after its start time.', 'TOO_EARLY');
    }
    await trx('appointments').where({ id }).update({ status: 'NO_SHOW' });
    await addHistory(trx, id, { action: 'NO_SHOW', fromStatus: appt.status, toStatus: 'NO_SHOW' }, ctx);
    await writeAudit(trx, ctx, 'APPOINTMENT_NO_SHOW', 'appointment', id);
  });
  return getById(id);
}

module.exports = { list, calendar, getById, create, reschedule, cancel, checkIn, complete, markNoShow };
