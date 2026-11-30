/** Formatting helpers shared by all pages. */

let currency = { code: 'LKR', locale: 'en-LK' };
let moneyFormatter = null;

export function setCurrencyConfig(code, locale) {
  currency = { code: code || 'LKR', locale: locale || 'en-LK' };
  moneyFormatter = null;
}

export function currencyCode() {
  return currency.code;
}

export function formatMoney(value) {
  const n = Number(value || 0);
  try {
    if (!moneyFormatter) {
      moneyFormatter = new Intl.NumberFormat(currency.locale, {
        style: 'currency',
        currency: currency.code,
        currencyDisplay: 'code',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
    }
    return moneyFormatter.format(n);
  } catch {
    return `${currency.code} ${n.toFixed(2)}`;
  }
}

export function formatNumber(value) {
  return Number(value || 0).toLocaleString();
}

/** Decimal-safe money arithmetic for forms (integer cents). */
export function toCents(value) {
  if (value === null || value === undefined || value === '') return 0;
  const s = String(value).trim();
  if (!/^-?\d+(\.\d+)?$/.test(s)) return 0;
  const negative = s.startsWith('-');
  const [whole, frac = ''] = (negative ? s.slice(1) : s).split('.');
  const cents = parseInt(whole || '0', 10) * 100 + parseInt((frac + '00').slice(0, 2), 10);
  return negative ? -cents : cents;
}

export function fromCents(cents) {
  const negative = cents < 0;
  const abs = Math.abs(Math.round(cents));
  const s = `${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
  return negative ? `-${s}` : s;
}

/** Parses "YYYY-MM-DD" / "YYYY-MM-DD HH:MM:SS" as LOCAL time (as stored by the API). */
export function parseDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  const m = String(value).match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (!m) {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
}

export function formatDate(value) {
  const d = parseDate(value);
  if (!d) return '—';
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function formatDateTime(value) {
  const d = parseDate(value);
  if (!d) return '—';
  return d.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function formatTime(value) {
  if (!value) return '—';
  const s = String(value);
  if (/^\d{2}:\d{2}/.test(s)) return s.slice(0, 5);
  const d = parseDate(s);
  return d ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : '—';
}

const pad = (n) => String(n).padStart(2, '0');

export function toDateStr(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayStr() {
  return toDateStr(new Date());
}

export function addDays(dateStr, days) {
  const d = parseDate(dateStr) || new Date();
  d.setDate(d.getDate() + days);
  return toDateStr(d);
}

/** Value for <input type="datetime-local"> */
export function toInputDateTime(d = new Date()) {
  return `${toDateStr(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function startOfWeek(dateStr) {
  const d = parseDate(dateStr) || new Date();
  const day = d.getDay(); // 0 Sunday
  const diff = day === 0 ? -6 : 1 - day; // Monday as first day
  d.setDate(d.getDate() + diff);
  return toDateStr(d);
}

export function fullName(first, last) {
  return [first, last].filter(Boolean).join(' ') || '—';
}

export function doctorName(first, last) {
  return first || last ? `Dr. ${fullName(first, last)}` : '—';
}

export function ageFrom(dob) {
  const d = parseDate(dob);
  if (!d) return null;
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age -= 1;
  return age;
}

/** "CHECKED_IN" -> "Checked in" */
export function humanize(value) {
  if (!value) return '—';
  const s = String(value).replace(/_/g, ' ').toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function initials(name) {
  return String(name || '?')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

export function fileSize(bytes) {
  const n = Number(bytes || 0);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
