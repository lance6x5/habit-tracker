/**
 * JSON export / import (with validation so a malformed or foreign file can
 * never corrupt stored data) and CSV export of the full log.
 */
import { isValidISODate, isValidTime, today } from './dates.js';
import { KINDS, MAX_VALUE, cleanSchedule, newId } from './habits.js';
import { sanitizeSettings } from './settings.js';

export const APP_ID = 'habit-tracker';
export const FORMAT_VERSION = 1;

const str = (v, max = 500) => (typeof v === 'string' ? v.slice(0, max) : '');

/** Validate one log map; drops invalid dates and values. */
export function sanitizeLog(log) {
  const out = {};
  if (!log || typeof log !== 'object' || Array.isArray(log)) return out;
  for (const [date, entry] of Object.entries(log)) {
    if (!isValidISODate(date) || !entry || typeof entry !== 'object') continue;
    const value = Math.round(Number(entry.value));
    const note = str(entry.note).trim();
    if (!Number.isFinite(value) || value < 0) continue;
    const v = Math.min(value, MAX_VALUE);
    if (v === 0 && !note) continue;
    out[date] = note ? { value: v, note } : { value: v };
  }
  return out;
}

/** Validate one habit; returns a clean habit or null if unusable. */
export function sanitizeHabit(h, index = 0) {
  if (!h || typeof h !== 'object') return null;
  const name = str(h.name, 80).trim();
  const schedule = cleanSchedule(h.schedule);
  if (!name || !schedule) return null;
  const kind = KINDS.includes(h.kind) ? h.kind : 'check';
  const target = kind === 'check' ? 1 : Math.floor(Number(h.target));
  if (kind !== 'check' && (!Number.isFinite(target) || target < 1 || target > 1440)) return null;
  return {
    id: str(h.id, 100) || newId(),
    name,
    icon: str(h.icon, 8),
    kind,
    target,
    unit: kind === 'count' ? str(h.unit, 30) : '',
    schedule,
    reminder: isValidTime(h.reminder) ? h.reminder : '',
    createdAt: isValidISODate(h.createdAt) ? h.createdAt : today(),
    archived: h.archived === true,
    order: Number.isFinite(Number(h.order)) ? Number(h.order) : index,
    log: sanitizeLog(h.log)
  };
}

/** Build the export payload. */
export function buildExport(habits, settings, now = new Date()) {
  return { app: APP_ID, version: FORMAT_VERSION, exportedAt: now.toISOString(), settings, habits };
}

/**
 * Parse an import file's text. Throws an Error with a user-facing message
 * when the file is not a valid backup.
 */
export function parseImport(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('That file is not valid JSON.');
  }
  const list = Array.isArray(data) ? data : data?.habits;
  if (!Array.isArray(list)) throw new Error('No habits found in that file.');
  if (!Array.isArray(data) && data.app && data.app !== APP_ID) {
    throw new Error('That backup is from a different app.');
  }
  if (!Array.isArray(data) && Number(data.version) > FORMAT_VERSION) {
    throw new Error('That backup was made by a newer version of Daystack. Please update the app first.');
  }
  const habits = list.map((h, i) => sanitizeHabit(h, i)).filter(Boolean);
  // De-duplicate ids so IndexedDB keys stay unique.
  const seen = new Set();
  for (const h of habits) {
    if (seen.has(h.id)) h.id = newId();
    seen.add(h.id);
  }
  const settings = !Array.isArray(data) && data.settings ? sanitizeSettings(data.settings) : null;
  return { habits, settings, skipped: list.length - habits.length };
}

/**
 * Quote a CSV cell. Cells that start with = + - @ (or tab/CR) are prefixed
 * with an apostrophe so spreadsheets don't execute them as formulas.
 */
export function csvCell(value) {
  let s = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** One row per logged day per habit, sorted by date then habit name. */
export function buildCSV(habits) {
  const rows = [];
  for (const h of habits) {
    const target = h.kind === 'check' ? 1 : h.target;
    for (const [date, e] of Object.entries(h.log || {})) {
      rows.push([date, h.name, h.kind, e.value, target, h.kind === 'timed' ? 'min' : h.unit, e.value >= target ? 'yes' : 'no', e.note || '']);
    }
  }
  rows.sort((a, b) => (a[0] === b[0] ? String(a[1]).localeCompare(String(b[1])) : a[0] < b[0] ? -1 : 1));
  const header = ['date', 'habit', 'type', 'value', 'target', 'unit', 'done', 'note'];
  return [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
