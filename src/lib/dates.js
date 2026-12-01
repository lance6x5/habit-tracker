/**
 * Date helpers.
 *
 * Every date in Daystack is a *local calendar day* stored as "YYYY-MM-DD".
 * A habit logged on "2026-03-08" belongs to that day no matter which time
 * zone you are in later or whether a DST change happened in between.
 *
 * - The only place a real clock is read is toISODate()/today(), which use the
 *   browser's *local* getters (getFullYear/getMonth/getDate), never UTC.
 * - All arithmetic (add days, weekday, differences) is done on the Y/M/D
 *   parts via Date.UTC, so a 23- or 25-hour DST day can never skip or repeat
 *   a calendar day.
 */

const pad = (n) => String(n).padStart(2, '0');

/** Convert a Date (interpreted in local time) into a YYYY-MM-DD string. */
export function toISODate(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Today's local calendar day as YYYY-MM-DD. `now` is injectable for tests. */
export function today(now = new Date()) {
  return toISODate(now);
}

/** Local wall-clock time as "HH:MM". */
export function localTime(now = new Date()) {
  return `${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

/** Parse YYYY-MM-DD into { y, m (1-12), d }. Returns null when invalid. */
export function parseISODate(str) {
  if (typeof str !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > daysInMonth(y, mo)) return null;
  return { y, m: mo, d };
}

export function isValidISODate(str) {
  return parseISODate(str) !== null;
}

/** "HH:MM" 24-hour time validation. */
export function isValidTime(str) {
  return typeof str === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(str);
}

/** Number of days in month `m` (1-12) of year `y`. */
export function daysInMonth(y, m) {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

function fromParts(y, m, d) {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

/** Add whole calendar days (may be negative). */
export function addDays(str, n) {
  const p = parseISODate(str);
  return fromParts(p.y, p.m, p.d + n);
}

/** Whole-day difference b - a (calendar days, DST-proof). */
export function diffDays(a, b) {
  const pa = parseISODate(a);
  const pb = parseISODate(b);
  return Math.round((Date.UTC(pb.y, pb.m - 1, pb.d) - Date.UTC(pa.y, pa.m - 1, pa.d)) / 86400000);
}

/** Day of week for a calendar day: 0 = Sunday … 6 = Saturday. */
export function weekday(str) {
  const p = parseISODate(str);
  return new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay();
}

/** First day of the week containing `str`. weekStart: 0 = Sunday, 1 = Monday. */
export function startOfWeek(str, weekStart = 1) {
  const offset = (weekday(str) - weekStart + 7) % 7;
  return addDays(str, -offset);
}

/** Inclusive list of calendar days from `from` to `to`. */
export function eachDay(from, to) {
  const out = [];
  const n = diffDays(from, to);
  for (let i = 0; i <= n; i++) out.push(addDays(from, i));
  return out;
}

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Weekday indexes in display order for the chosen week start. */
export function orderedWeekdays(weekStart = 1) {
  return Array.from({ length: 7 }, (_, i) => (weekStart + i) % 7);
}

/** "Mar 5, 2026" */
export function formatDate(str) {
  const p = parseISODate(str);
  if (!p) return '—';
  return `${MONTHS[p.m - 1]} ${p.d}, ${p.y}`;
}

/** "Thu, Mar 5, 2026" */
export function formatLongDate(str) {
  const p = parseISODate(str);
  if (!p) return '—';
  return `${WEEKDAYS[weekday(str)]}, ${formatDate(str)}`;
}

/** "Mar 2 – 8, 2026" or "Dec 28, 2026 – Jan 3, 2027" for a week range. */
export function formatRange(from, to) {
  const a = parseISODate(from);
  const b = parseISODate(to);
  if (a.y !== b.y) return `${formatDate(from)} – ${formatDate(to)}`;
  if (a.m !== b.m) return `${MONTHS[a.m - 1]} ${a.d} – ${MONTHS[b.m - 1]} ${b.d}, ${b.y}`;
  return `${MONTHS[a.m - 1]} ${a.d} – ${b.d}, ${b.y}`;
}

/** "Today", "Yesterday" or the long date. */
export function relativeDay(str, ref) {
  const n = diffDays(str, ref);
  if (n === 0) return 'Today';
  if (n === 1) return 'Yesterday';
  return formatLongDate(str);
}
