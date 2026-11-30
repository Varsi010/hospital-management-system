'use strict';

/**
 * Date helpers. The database stores DATETIME values as local "YYYY-MM-DD HH:MM:SS"
 * strings (mysql2 `dateStrings: true`), so all comparisons are done with
 * values produced by these helpers to avoid time-zone drift.
 */
const pad = (n) => String(n).padStart(2, '0');

function toSqlDate(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toSqlDateTime(d = new Date()) {
  return `${toSqlDate(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function parseSqlDateTime(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  const m = String(value).match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (!m) return null;
  return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
}

function isValidDateString(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

function addMinutes(d, minutes) {
  return new Date(d.getTime() + minutes * 60000);
}

function addDays(d, days) {
  const x = new Date(d.getTime());
  x.setDate(x.getDate() + days);
  return x;
}

/** Whole days between two dates (inclusive of both ends for date-only values). */
function daysBetweenInclusive(startDate, endDate) {
  const a = parseSqlDateTime(startDate);
  const b = parseSqlDateTime(endDate);
  return Math.round((b - a) / 86400000) + 1;
}

/** Default reporting window: last `days` days up to today. */
function defaultRange(dateFrom, dateTo, days = 30) {
  const to = dateTo || toSqlDate(new Date());
  const from = dateFrom || toSqlDate(addDays(parseSqlDateTime(to), -(days - 1)));
  return { from, to, fromDateTime: `${from} 00:00:00`, toDateTime: `${to} 23:59:59` };
}

module.exports = {
  pad,
  toSqlDate,
  toSqlDateTime,
  parseSqlDateTime,
  isValidDateString,
  addMinutes,
  addDays,
  daysBetweenInclusive,
  defaultRange,
};
