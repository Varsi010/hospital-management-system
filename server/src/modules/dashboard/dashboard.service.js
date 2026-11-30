'use strict';

/**
 * Dashboard summary. Each section is only computed (and returned) when the
 * signed-in user has the related permission. All numbers are live aggregates.
 */
const db = require('../../database/db');
const { config } = require('../../config/env');
const { hasPermission, isRole } = require('../../utils/context');
const { toSqlDate, addDays } = require('../../utils/dates');
const { rows, one } = require('../reports/reports.service');

const num = (v) => Number(v || 0);

function lastNDays(n) {
  const days = [];
  for (let i = n - 1; i >= 0; i -= 1) days.push(toSqlDate(addDays(new Date(), -i)));
  return days;
}

function fillSeries(days, data, key) {
  const map = new Map(data.map((d) => [String(d.day).slice(0, 10), d[key]]));
  return days.map((day) => ({ day, value: Number(map.get(day) || 0) }));
}

async function summary(ctx) {
  const can = (p) => hasPermission(ctx.user, p);
  const today = toSqlDate(new Date());
  const todayStart = `${today} 00:00:00`;
  const todayEnd = `${today} 23:59:59`;
  const monthStart = `${today.slice(0, 8)}01 00:00:00`;
  const days = lastNDays(7);
  const weekStart = `${days[0]} 00:00:00`;
  const out = { date: today, cards: {}, charts: {}, lists: {} };

  if (can('patients.view')) {
    const p = await one('SELECT SUM(is_active = 1) AS total, SUM(created_at BETWEEN ? AND ?) AS new_today FROM patients', [todayStart, todayEnd]);
    out.cards.patients = { total: num(p.total), newToday: num(p.newToday) };
  }

  if (can('appointments.view')) {
    const scope = isRole(ctx.user, 'DOCTOR') ? ' AND a.doctor_id = ?' : '';
    const scopeParams = isRole(ctx.user, 'DOCTOR') ? [ctx.user.doctorId || 0] : [];
    const byStatus = await rows(
      `SELECT a.status, COUNT(*) AS total FROM appointments a WHERE a.start_at BETWEEN ? AND ?${scope} GROUP BY a.status`,
      [todayStart, todayEnd, ...scopeParams]
    );
    const statusMap = Object.fromEntries(byStatus.map((s) => [s.status, num(s.total)]));
    out.cards.appointmentsToday = {
      total: byStatus.reduce((s, x) => s + num(x.total), 0),
      scheduled: statusMap.SCHEDULED || 0,
      checkedIn: statusMap.CHECKED_IN || 0,
      completed: statusMap.COMPLETED || 0,
      cancelled: statusMap.CANCELLED || 0,
    };
    const perDay = await rows(
      `SELECT DATE(a.start_at) AS day, COUNT(*) AS total FROM appointments a
        WHERE a.start_at BETWEEN ? AND ? AND a.status <> 'CANCELLED'${scope} GROUP BY DATE(a.start_at)`,
      [weekStart, todayEnd, ...scopeParams]
    );
    out.charts.appointmentsLast7Days = fillSeries(days, perDay, 'total');
    const upcomingQuery = db('appointments as a')
      .join('patients as p', 'p.id', 'a.patient_id')
      .join('doctors as doc', 'doc.id', 'a.doctor_id')
      .join('employees as e', 'e.id', 'doc.employee_id')
      .whereBetween('a.start_at', [todayStart, todayEnd])
      .whereIn('a.status', ['SCHEDULED', 'CHECKED_IN'])
      .select('a.id', 'a.appointment_no', 'a.start_at', 'a.status', 'p.first_name as patient_first_name', 'p.last_name as patient_last_name', 'e.first_name as doctor_first_name', 'e.last_name as doctor_last_name')
      .orderBy('a.start_at')
      .limit(8);
    if (isRole(ctx.user, 'DOCTOR')) upcomingQuery.where('a.doctor_id', ctx.user.doctorId || 0);
    out.lists.todaysAppointments = await upcomingQuery;
  }

  if (can('billing.view') || can('reports.revenue')) {
    const rev = await one(
      `SELECT COALESCE(SUM(CASE WHEN paid_at BETWEEN ? AND ? THEN amount END), 0) AS today,
              COALESCE(SUM(CASE WHEN paid_at BETWEEN ? AND ? THEN amount END), 0) AS month
         FROM payments WHERE paid_at >= ?`,
      [todayStart, todayEnd, monthStart, todayEnd, monthStart < weekStart ? monthStart : weekStart]
    );
    const outstanding = await one("SELECT COALESCE(SUM(total - amount_paid), 0) AS amount, COUNT(*) AS invoices FROM invoices WHERE status IN ('UNPAID','PARTIALLY_PAID')");
    out.cards.revenue = {
      currencyCode: config.app.currencyCode,
      today: rev.today,
      month: rev.month,
      outstanding: outstanding.amount,
      openInvoices: num(outstanding.invoices),
    };
    const perDay = await rows('SELECT DATE(paid_at) AS day, COALESCE(SUM(amount), 0) AS amount FROM payments WHERE paid_at BETWEEN ? AND ? GROUP BY DATE(paid_at)', [weekStart, todayEnd]);
    out.charts.revenueLast7Days = fillSeries(days, perDay, 'amount');
  }

  if (can('lab.view')) {
    const lab = await one(
      `SELECT SUM(status IN ('REQUESTED','SAMPLE_COLLECTED','IN_PROGRESS')) AS pending,
              SUM(status IN ('REQUESTED','SAMPLE_COLLECTED','IN_PROGRESS') AND priority = 'URGENT') AS urgent,
              SUM(status = 'REQUESTED') AS awaiting_sample,
              SUM(status = 'COMPLETED' AND completed_at BETWEEN ? AND ?) AS completed_today
         FROM lab_requests`,
      [todayStart, todayEnd]
    );
    out.cards.laboratory = { pending: num(lab.pending), urgent: num(lab.urgent), awaitingSample: num(lab.awaitingSample), completedToday: num(lab.completedToday) };
  }

  if (can('pharmacy.view')) {
    const horizon = toSqlDate(addDays(new Date(), config.app.nearExpiryDays));
    const low = await one(
      `SELECT COUNT(*) AS low_stock FROM (
          SELECT m.id, m.reorder_level, COALESCE(SUM(CASE WHEN b.expiry_date >= ? THEN b.quantity_available ELSE 0 END), 0) AS stock
            FROM medicines m LEFT JOIN medicine_batches b ON b.medicine_id = m.id
           WHERE m.is_active = 1 GROUP BY m.id, m.reorder_level) t
        WHERE t.stock <= t.reorder_level`,
      [today]
    );
    const expiry = await one(
      `SELECT SUM(expiry_date >= ? AND expiry_date <= ?) AS near_expiry, SUM(expiry_date < ?) AS expired
         FROM medicine_batches WHERE quantity_available > 0`,
      [today, horizon, today]
    );
    out.cards.pharmacy = { lowStock: num(low.lowStock), nearExpiry: num(expiry.nearExpiry), expired: num(expiry.expired), nearExpiryDays: config.app.nearExpiryDays };
  }

  if (can('prescriptions.view')) {
    const rx = await one("SELECT COUNT(*) AS pending FROM prescriptions WHERE status IN ('PENDING','PARTIALLY_DISPENSED')");
    out.cards.prescriptions = { pending: num(rx.pending) };
  }

  if (can('admissions.view')) {
    const adm = await one(
      `SELECT (SELECT COUNT(*) FROM admissions WHERE status = 'ADMITTED') AS current,
              (SELECT COALESCE(SUM(capacity), 0) FROM wards WHERE is_active = 1) AS capacity`
    );
    out.cards.admissions = { current: num(adm.current), capacity: num(adm.capacity), available: Math.max(0, num(adm.capacity) - num(adm.current)) };
  }

  if (can('staff.view')) {
    const st = await one(
      `SELECT (SELECT COUNT(*) FROM employees WHERE status <> 'INACTIVE') AS headcount,
              (SELECT COUNT(*) FROM leave_requests WHERE status = 'APPROVED' AND start_date <= ? AND end_date >= ?) AS on_leave,
              (SELECT COUNT(*) FROM leave_requests WHERE status = 'PENDING') AS pending_leave`,
      [today, today]
    );
    out.cards.staff = { headcount: num(st.headcount), onLeave: num(st.onLeave), pendingLeave: num(st.pendingLeave) };
  }

  return out;
}

module.exports = { summary };
