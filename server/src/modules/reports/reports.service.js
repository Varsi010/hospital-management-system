'use strict';

/**
 * Operational reports. Every figure is a live database aggregate for the
 * selected date range (default: last 30 days).
 */
const db = require('../../database/db');
const { config } = require('../../config/env');
const { toSqlDate, addDays, defaultRange } = require('../../utils/dates');
const { isRole } = require('../../utils/context');

async function rows(sql, bindings = []) {
  const result = await db.raw(sql, bindings);
  return result[0];
}

async function one(sql, bindings = []) {
  const r = await rows(sql, bindings);
  return r[0] || {};
}

const num = (v) => Number(v || 0);

/* ------------------------------- Patients ------------------------------- */

async function patients(q) {
  const r = defaultRange(q.dateFrom, q.dateTo);
  const totals = await one(
    `SELECT COUNT(*) AS total_patients,
            SUM(is_active = 1) AS active_patients,
            SUM(created_at BETWEEN ? AND ?) AS new_patients
       FROM patients`,
    [r.fromDateTime, r.toDateTime]
  );
  const byGender = await rows(
    'SELECT gender, COUNT(*) AS total FROM patients WHERE created_at BETWEEN ? AND ? GROUP BY gender ORDER BY gender',
    [r.fromDateTime, r.toDateTime]
  );
  const byAgeGroup = await rows(
    `SELECT age_group, COUNT(*) AS total FROM (
        SELECT CASE
          WHEN TIMESTAMPDIFF(YEAR, date_of_birth, CURDATE()) < 13 THEN '0-12'
          WHEN TIMESTAMPDIFF(YEAR, date_of_birth, CURDATE()) < 20 THEN '13-19'
          WHEN TIMESTAMPDIFF(YEAR, date_of_birth, CURDATE()) < 40 THEN '20-39'
          WHEN TIMESTAMPDIFF(YEAR, date_of_birth, CURDATE()) < 60 THEN '40-59'
          ELSE '60+' END AS age_group
        FROM patients WHERE is_active = 1) t
      GROUP BY age_group ORDER BY age_group`
  );
  const perDay = await rows(
    'SELECT DATE(created_at) AS day, COUNT(*) AS total FROM patients WHERE created_at BETWEEN ? AND ? GROUP BY DATE(created_at) ORDER BY day',
    [r.fromDateTime, r.toDateTime]
  );
  const recent = await db('patients')
    .whereBetween('created_at', [r.fromDateTime, r.toDateTime])
    .select('id', 'patient_no', 'first_name', 'last_name', 'gender', 'date_of_birth', 'phone', 'city', 'created_at')
    .orderBy('created_at', 'desc')
    .limit(200);
  return {
    range: { from: r.from, to: r.to },
    totals: { totalPatients: num(totals.totalPatients), activePatients: num(totals.activePatients), newPatients: num(totals.newPatients) },
    byGender: byGender.map((x) => ({ ...x, total: num(x.total) })),
    byAgeGroup: byAgeGroup.map((x) => ({ ...x, total: num(x.total) })),
    perDay: perDay.map((x) => ({ ...x, total: num(x.total) })),
    recent,
  };
}

/* ----------------------------- Appointments ----------------------------- */

async function appointments(q, ctx) {
  const r = defaultRange(q.dateFrom, q.dateTo);
  const where = ['a.start_at BETWEEN ? AND ?'];
  const params = [r.fromDateTime, r.toDateTime];
  if (q.doctorId) {
    where.push('a.doctor_id = ?');
    params.push(q.doctorId);
  }
  if (q.departmentId) {
    where.push('e.department_id = ?');
    params.push(q.departmentId);
  }
  if (ctx && isRole(ctx.user, 'DOCTOR')) {
    where.push('a.doctor_id = ?');
    params.push(ctx.user.doctorId || 0);
  }
  const from = `FROM appointments a JOIN doctors doc ON doc.id = a.doctor_id JOIN employees e ON e.id = doc.employee_id
                LEFT JOIN departments d ON d.id = e.department_id WHERE ${where.join(' AND ')}`;

  const byStatus = await rows(`SELECT a.status, COUNT(*) AS total ${from} GROUP BY a.status ORDER BY a.status`, params);
  const byDoctor = await rows(
    `SELECT doc.id AS doctor_id, CONCAT(e.first_name, ' ', e.last_name) AS doctor_name, d.name AS department_name,
            COUNT(*) AS total, SUM(a.status = 'COMPLETED') AS completed, SUM(a.status = 'CANCELLED') AS cancelled,
            SUM(a.status = 'NO_SHOW') AS no_show
       ${from} GROUP BY doc.id, e.first_name, e.last_name, d.name ORDER BY total DESC`,
    params
  );
  const byDepartment = await rows(`SELECT COALESCE(d.name, 'Unassigned') AS department_name, COUNT(*) AS total ${from} GROUP BY d.name ORDER BY total DESC`, params);
  const perDay = await rows(`SELECT DATE(a.start_at) AS day, COUNT(*) AS total ${from} GROUP BY DATE(a.start_at) ORDER BY day`, params);

  const total = byStatus.reduce((s, x) => s + num(x.total), 0);
  return {
    range: { from: r.from, to: r.to },
    total,
    byStatus: byStatus.map((x) => ({ ...x, total: num(x.total) })),
    byDoctor: byDoctor.map((x) => ({ ...x, total: num(x.total), completed: num(x.completed), cancelled: num(x.cancelled), noShow: num(x.noShow) })),
    byDepartment: byDepartment.map((x) => ({ ...x, total: num(x.total) })),
    perDay: perDay.map((x) => ({ ...x, total: num(x.total) })),
  };
}

/* -------------------------------- Revenue -------------------------------- */

async function revenue(q) {
  const r = defaultRange(q.dateFrom, q.dateTo);
  const payments = await one('SELECT COALESCE(SUM(amount), 0) AS collected, COUNT(*) AS payment_count FROM payments WHERE paid_at BETWEEN ? AND ?', [
    r.fromDateTime,
    r.toDateTime,
  ]);
  const invoiced = await one(
    `SELECT COALESCE(SUM(total), 0) AS invoiced, COALESCE(SUM(discount), 0) AS discounts, COUNT(*) AS invoice_count
       FROM invoices WHERE status <> 'CANCELLED' AND issued_at BETWEEN ? AND ?`,
    [r.fromDateTime, r.toDateTime]
  );
  const outstanding = await one(
    `SELECT COALESCE(SUM(total - amount_paid), 0) AS outstanding, COUNT(*) AS open_invoices
       FROM invoices WHERE status IN ('UNPAID', 'PARTIALLY_PAID')`
  );
  const byMethod = await rows(
    'SELECT method, COALESCE(SUM(amount), 0) AS amount, COUNT(*) AS count FROM payments WHERE paid_at BETWEEN ? AND ? GROUP BY method ORDER BY amount DESC',
    [r.fromDateTime, r.toDateTime]
  );
  const perDay = await rows(
    'SELECT DATE(paid_at) AS day, COALESCE(SUM(amount), 0) AS amount FROM payments WHERE paid_at BETWEEN ? AND ? GROUP BY DATE(paid_at) ORDER BY day',
    [r.fromDateTime, r.toDateTime]
  );
  const byItemType = await rows(
    `SELECT ii.item_type, COALESCE(SUM(ii.line_total), 0) AS amount, COUNT(*) AS lines
       FROM invoice_items ii JOIN invoices i ON i.id = ii.invoice_id
      WHERE i.status <> 'CANCELLED' AND i.issued_at BETWEEN ? AND ?
      GROUP BY ii.item_type ORDER BY amount DESC`,
    [r.fromDateTime, r.toDateTime]
  );
  return {
    range: { from: r.from, to: r.to },
    currencyCode: config.app.currencyCode,
    totals: {
      collected: payments.collected,
      paymentCount: num(payments.paymentCount),
      invoiced: invoiced.invoiced,
      discounts: invoiced.discounts,
      invoiceCount: num(invoiced.invoiceCount),
      outstanding: outstanding.outstanding,
      openInvoices: num(outstanding.openInvoices),
    },
    byMethod: byMethod.map((x) => ({ ...x, count: num(x.count) })),
    perDay,
    byItemType: byItemType.map((x) => ({ ...x, lines: num(x.lines) })),
  };
}

/* ------------------------------- Pharmacy ------------------------------- */

async function pharmacy(q) {
  const r = defaultRange(q.dateFrom, q.dateTo);
  const today = toSqlDate(new Date());
  const horizon = toSqlDate(addDays(new Date(), config.app.nearExpiryDays));

  const stock = await one(
    `SELECT COUNT(DISTINCT m.id) AS medicine_count,
            COALESCE(SUM(CASE WHEN b.expiry_date >= ? THEN b.quantity_available * m.unit_price ELSE 0 END), 0) AS stock_value,
            COALESCE(SUM(CASE WHEN b.expiry_date >= ? AND b.expiry_date <= ? THEN b.quantity_available ELSE 0 END), 0) AS near_expiry_units,
            COALESCE(SUM(CASE WHEN b.expiry_date < ? THEN b.quantity_available ELSE 0 END), 0) AS expired_units
       FROM medicines m LEFT JOIN medicine_batches b ON b.medicine_id = m.id
      WHERE m.is_active = 1`,
    [today, today, horizon, today]
  );
  const stockLevels = await rows(
    `SELECT m.id, m.code, m.name, m.strength, m.unit, m.reorder_level, m.unit_price,
            CAST(COALESCE(SUM(CASE WHEN b.expiry_date >= ? THEN b.quantity_available ELSE 0 END), 0) AS SIGNED) AS stock_quantity
       FROM medicines m LEFT JOIN medicine_batches b ON b.medicine_id = m.id
      WHERE m.is_active = 1
      GROUP BY m.id, m.code, m.name, m.strength, m.unit, m.reorder_level, m.unit_price
      ORDER BY stock_quantity ASC, m.name`,
    [today]
  );
  const movements = await rows(
    `SELECT movement_type, COUNT(*) AS count, CAST(SUM(ABS(quantity)) AS SIGNED) AS units
       FROM stock_movements WHERE created_at BETWEEN ? AND ? GROUP BY movement_type ORDER BY movement_type`,
    [r.fromDateTime, r.toDateTime]
  );
  const topDispensed = await rows(
    `SELECT m.id, m.name, m.strength, m.unit, CAST(SUM(ABS(sm.quantity)) AS SIGNED) AS units
       FROM stock_movements sm JOIN medicines m ON m.id = sm.medicine_id
      WHERE sm.movement_type = 'DISPENSE' AND sm.created_at BETWEEN ? AND ?
      GROUP BY m.id, m.name, m.strength, m.unit ORDER BY units DESC LIMIT 10`,
    [r.fromDateTime, r.toDateTime]
  );
  const prescriptions = await rows(
    'SELECT status, COUNT(*) AS total FROM prescriptions WHERE created_at BETWEEN ? AND ? GROUP BY status',
    [r.fromDateTime, r.toDateTime]
  );
  const levels = stockLevels.map((x) => ({ ...x, stockQuantity: num(x.stockQuantity) }));
  return {
    range: { from: r.from, to: r.to },
    nearExpiryDays: config.app.nearExpiryDays,
    totals: {
      medicineCount: num(stock.medicineCount),
      stockValue: stock.stockValue,
      nearExpiryUnits: num(stock.nearExpiryUnits),
      expiredUnits: num(stock.expiredUnits),
      lowStockCount: levels.filter((x) => x.stockQuantity <= x.reorderLevel).length,
      outOfStockCount: levels.filter((x) => x.stockQuantity === 0).length,
    },
    stockLevels: levels,
    movements: movements.map((x) => ({ ...x, count: num(x.count), units: num(x.units) })),
    topDispensed: topDispensed.map((x) => ({ ...x, units: num(x.units) })),
    prescriptions: prescriptions.map((x) => ({ ...x, total: num(x.total) })),
  };
}

/* ------------------------------ Laboratory ------------------------------ */

async function laboratory(q) {
  const r = defaultRange(q.dateFrom, q.dateTo);
  const params = [r.fromDateTime, r.toDateTime];
  const byStatus = await rows('SELECT status, COUNT(*) AS total FROM lab_requests WHERE created_at BETWEEN ? AND ? GROUP BY status ORDER BY status', params);
  const byPriority = await rows('SELECT priority, COUNT(*) AS total FROM lab_requests WHERE created_at BETWEEN ? AND ? GROUP BY priority', params);
  const turnaround = await one(
    `SELECT AVG(TIMESTAMPDIFF(MINUTE, created_at, completed_at)) AS avg_minutes, COUNT(*) AS completed
       FROM lab_requests WHERE status = 'COMPLETED' AND completed_at IS NOT NULL AND created_at BETWEEN ? AND ?`,
    params
  );
  const topTests = await rows(
    `SELECT t.id, t.code, t.name, COUNT(*) AS total, SUM(i.is_abnormal = 1) AS abnormal
       FROM lab_request_items i JOIN lab_requests lr ON lr.id = i.lab_request_id JOIN lab_tests t ON t.id = i.lab_test_id
      WHERE lr.status <> 'CANCELLED' AND lr.created_at BETWEEN ? AND ?
      GROUP BY t.id, t.code, t.name ORDER BY total DESC LIMIT 15`,
    params
  );
  const perDay = await rows('SELECT DATE(created_at) AS day, COUNT(*) AS total FROM lab_requests WHERE created_at BETWEEN ? AND ? GROUP BY DATE(created_at) ORDER BY day', params);
  const total = byStatus.reduce((s, x) => s + num(x.total), 0);
  return {
    range: { from: r.from, to: r.to },
    total,
    averageTurnaroundHours: turnaround.avgMinutes ? Math.round((Number(turnaround.avgMinutes) / 60) * 10) / 10 : null,
    completedCount: num(turnaround.completed),
    byStatus: byStatus.map((x) => ({ ...x, total: num(x.total) })),
    byPriority: byPriority.map((x) => ({ ...x, total: num(x.total) })),
    topTests: topTests.map((x) => ({ ...x, total: num(x.total), abnormal: num(x.abnormal) })),
    perDay: perDay.map((x) => ({ ...x, total: num(x.total) })),
  };
}

/* --------------------------------- Staff --------------------------------- */

async function staff(q) {
  const r = defaultRange(q.dateFrom, q.dateTo);
  const today = toSqlDate(new Date());
  const byDepartment = await rows(
    `SELECT COALESCE(d.name, 'Unassigned') AS department_name, COUNT(*) AS total
       FROM employees e LEFT JOIN departments d ON d.id = e.department_id
      WHERE e.status <> 'INACTIVE' GROUP BY d.name ORDER BY total DESC`
  );
  const byType = await rows("SELECT employee_type, COUNT(*) AS total FROM employees WHERE status <> 'INACTIVE' GROUP BY employee_type ORDER BY total DESC");
  const byStatus = await rows('SELECT status, COUNT(*) AS total FROM employees GROUP BY status');
  const attendance = await rows('SELECT status, COUNT(*) AS total FROM attendance WHERE attendance_date BETWEEN ? AND ? GROUP BY status', [r.from, r.to]);
  const attendanceByEmployee = await rows(
    `SELECT e.id, e.employee_no, CONCAT(e.first_name, ' ', e.last_name) AS employee_name,
            SUM(a.status = 'PRESENT') AS present, SUM(a.status = 'LATE') AS late, SUM(a.status = 'ABSENT') AS absent,
            SUM(a.status = 'HALF_DAY') AS half_day, SUM(a.status = 'ON_LEAVE') AS on_leave
       FROM attendance a JOIN employees e ON e.id = a.employee_id
      WHERE a.attendance_date BETWEEN ? AND ?
      GROUP BY e.id, e.employee_no, e.first_name, e.last_name ORDER BY employee_name`,
    [r.from, r.to]
  );
  const leave = await rows(
    `SELECT leave_type, status, COUNT(*) AS requests, CAST(SUM(days) AS SIGNED) AS days
       FROM leave_requests WHERE start_date <= ? AND end_date >= ? GROUP BY leave_type, status ORDER BY leave_type`,
    [r.to, r.from]
  );
  const onLeaveToday = await rows(
    `SELECT l.id, e.employee_no, CONCAT(e.first_name, ' ', e.last_name) AS employee_name, l.leave_type, l.start_date, l.end_date
       FROM leave_requests l JOIN employees e ON e.id = l.employee_id
      WHERE l.status = 'APPROVED' AND l.start_date <= ? AND l.end_date >= ? ORDER BY employee_name`,
    [today, today]
  );
  const n = (list, keys) => list.map((x) => { const o = { ...x }; keys.forEach((k) => { o[k] = num(o[k]); }); return o; });
  return {
    range: { from: r.from, to: r.to },
    headcount: byStatus.filter((x) => x.status !== 'INACTIVE').reduce((s, x) => s + num(x.total), 0),
    byDepartment: n(byDepartment, ['total']),
    byType: n(byType, ['total']),
    byStatus: n(byStatus, ['total']),
    attendance: n(attendance, ['total']),
    attendanceByEmployee: n(attendanceByEmployee, ['present', 'late', 'absent', 'halfDay', 'onLeave']),
    leave: n(leave, ['requests', 'days']),
    onLeaveToday,
  };
}

module.exports = { patients, appointments, revenue, pharmacy, laboratory, staff, rows, one };
