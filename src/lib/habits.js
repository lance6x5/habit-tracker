/**
 * Habit model and pure operations (no storage, no React).
 *
 * A habit:
 * {
 *   id, name, icon,                 // icon: optional sticker text (an emoji or up to 2 letters)
 *   kind: 'check' | 'count' | 'timed',
 *   target,                         // 1 for check, N for count, minutes for timed
 *   unit,                           // e.g. "glasses" (count only)
 *   schedule: { type: 'daily' }
 *           | { type: 'weekdays', days: [1, 3, 5] }   // 0 = Sun … 6 = Sat
 *           | { type: 'weekly', times: 3 },           // any days, N per week
 *   reminder: 'HH:MM' | '',
 *   createdAt: 'YYYY-MM-DD',        // local calendar day
 *   archived: false,
 *   order: 0,
 *   log: { 'YYYY-MM-DD': { value: 6, note: 'optional' } }
 * }
 */
import { WEEKDAYS, WEEKDAY_NAMES, isValidTime, weekday } from './dates.js';

export const KINDS = ['check', 'count', 'timed'];
export const SCHEDULE_TYPES = ['daily', 'weekdays', 'weekly'];
export const MAX_VALUE = 9999;

/** Generate a reasonably unique id without dependencies. */
export function newId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `h-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** The value that counts as "done" for a day. */
export function targetOf(habit) {
  return habit.kind === 'check' ? 1 : Math.max(1, habit.target || 1);
}

export function entryOn(habit, date) {
  return habit.log?.[date] || null;
}

export function valueOn(habit, date) {
  return entryOn(habit, date)?.value || 0;
}

export function isDoneOn(habit, date) {
  return valueOn(habit, date) >= targetOf(habit);
}

/** Progress for a day between 0 and 1. */
export function progressOn(habit, date) {
  return Math.min(1, valueOn(habit, date) / targetOf(habit));
}

/**
 * Is the habit planned for this calendar day?
 * Weekly ("N times per week") habits can be done on any day, so every day counts.
 */
export function isScheduledOn(habit, date) {
  const s = habit.schedule;
  if (s.type === 'weekdays') return s.days.includes(weekday(date));
  return true;
}

/** Return a copy with one day's entry set (removed when empty). */
export function setEntry(habit, date, value, note) {
  const v = Math.max(0, Math.min(MAX_VALUE, Math.round(Number(value) || 0)));
  const prev = habit.log?.[date];
  const n = note === undefined ? prev?.note || '' : String(note).trim().slice(0, 500);
  const log = { ...(habit.log || {}) };
  if (v === 0 && !n) delete log[date];
  else log[date] = n ? { value: v, note: n } : { value: v };
  return { ...habit, log };
}

/**
 * One-tap logging:
 * - check: toggle done / not done
 * - count: +1 (keeps counting past the target)
 * - timed: toggle between 0 and the full target minutes
 */
export function tapValue(habit, date) {
  const v = valueOn(habit, date);
  if (habit.kind === 'count') return Math.min(MAX_VALUE, v + 1);
  return v >= targetOf(habit) ? 0 : targetOf(habit);
}

export function tapHabit(habit, date) {
  return setEntry(habit, date, tapValue(habit, date));
}

/** Human description of a schedule, e.g. "Mon, Wed, Fri". */
export function describeSchedule(schedule) {
  if (!schedule) return '';
  if (schedule.type === 'daily') return 'Every day';
  if (schedule.type === 'weekly') return `${schedule.times}× per week`;
  // Sort Monday-first for display.
  const days = [...schedule.days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  if (days.length === 7) return 'Every day';
  if (days.length === 5 && !days.includes(0) && !days.includes(6)) return 'Weekdays';
  if (days.length === 2 && days.includes(0) && days.includes(6)) return 'Weekends';
  if (days.length === 1) return `Every ${WEEKDAY_NAMES[days[0]]}`;
  return days.map((d) => WEEKDAYS[d]).join(', ');
}

/** "6 / 8 glasses", "20 / 30 min" or "Done". */
export function describeProgress(habit, date) {
  const v = valueOn(habit, date);
  const t = targetOf(habit);
  if (habit.kind === 'check') return v >= 1 ? 'Done' : 'Not done';
  if (habit.kind === 'timed') return `${v} / ${t} min`;
  return `${v} / ${t}${habit.unit ? ` ${habit.unit}` : ''}`;
}

/** Describe the goal, e.g. "8 glasses", "30 min". */
export function describeTarget(habit) {
  if (habit.kind === 'check') return 'Yes / no';
  if (habit.kind === 'timed') return `${targetOf(habit)} min`;
  return `${targetOf(habit)}${habit.unit ? ` ${habit.unit}` : ''}`;
}

/** Normalize a schedule, or return null when invalid. */
export function cleanSchedule(s) {
  if (!s || typeof s !== 'object' || !SCHEDULE_TYPES.includes(s.type)) return null;
  if (s.type === 'daily') return { type: 'daily' };
  if (s.type === 'weekly') {
    const times = Math.floor(Number(s.times));
    if (!Number.isFinite(times) || times < 1 || times > 7) return null;
    return { type: 'weekly', times };
  }
  if (!Array.isArray(s.days)) return null;
  const days = [...new Set(s.days.map((d) => Math.floor(Number(d))).filter((d) => d >= 0 && d <= 6))].sort();
  if (days.length === 0) return null;
  if (days.length === 7) return { type: 'daily' };
  return { type: 'weekdays', days };
}

/** Validate habit form data. Returns { errors, value }. */
export function validateHabitInput(data) {
  const errors = {};
  const name = String(data.name || '').trim().slice(0, 80);
  if (!name) errors.name = 'Give the habit a name.';
  const kind = KINDS.includes(data.kind) ? data.kind : 'check';
  let target = 1;
  if (kind !== 'check') {
    target = Math.floor(Number(data.target));
    if (!Number.isFinite(target) || target < 1 || target > 1440) {
      errors.target = kind === 'timed' ? 'Enter minutes between 1 and 1440.' : 'Enter a goal between 1 and 1440.';
    }
  }
  const schedule = cleanSchedule(data.schedule);
  if (!schedule) errors.schedule = data.schedule?.type === 'weekly' ? 'Choose 1 to 7 times per week.' : 'Pick at least one day.';
  const reminder = data.reminder && isValidTime(data.reminder) ? data.reminder : '';
  return {
    errors,
    value: {
      name,
      icon: String(data.icon || '').trim().slice(0, 8),
      kind,
      target: kind === 'check' ? 1 : target,
      unit: kind === 'count' ? String(data.unit || '').trim().slice(0, 30) : '',
      schedule,
      reminder
    }
  };
}

/** Create a new habit from validated input. */
export function createHabit(value, createdAt, order = 0) {
  return { id: newId(), ...value, createdAt, archived: false, order, log: {} };
}

/** Apply edits to an existing habit, keeping id, log and creation day. */
export function applyEdits(habit, value) {
  return { ...habit, ...value };
}

/** Starter ideas for one-tap setup. */
export const STARTERS = [
  { name: 'Drink water', icon: '', kind: 'count', target: 8, unit: 'glasses', schedule: { type: 'daily' } },
  { name: 'Read', icon: '', kind: 'timed', target: 20, schedule: { type: 'daily' } },
  { name: 'Walk outside', icon: '', kind: 'check', schedule: { type: 'daily' } },
  { name: 'Meditate', icon: '', kind: 'timed', target: 10, schedule: { type: 'daily' } },
  { name: 'Work out', icon: '', kind: 'check', schedule: { type: 'weekly', times: 3 } },
  { name: 'Stretch', icon: '', kind: 'check', schedule: { type: 'weekdays', days: [1, 2, 3, 4, 5] } },
  { name: 'Floss', icon: '', kind: 'check', schedule: { type: 'daily' } },
  { name: 'Practice music', icon: '', kind: 'timed', target: 15, schedule: { type: 'weekdays', days: [1, 3, 5] } }
];

/**
 * Text printed on a habit's sticker: its own icon (an emoji or letters the
 * user chose), else the initials of the first two words of its name.
 */
export function stickerText(habit) {
  const icon = String(habit?.icon || '').trim();
  if (icon) return icon;
  const words = String(habit?.name || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  const first = [...words[0]][0];
  const second = words.length > 1 ? [...words[1]][0] : '';
  return (first + second).toUpperCase();
}

/** Which riso ink a habit's sticker is printed in: stable per habit id. */
export function stickerInk(habit) {
  let n = 0;
  for (const ch of String(habit?.id || habit?.name || '')) n = (n * 31 + ch.codePointAt(0)) >>> 0;
  return n % 2 === 0 ? 'pink' : 'teal';
}

/** Active (non-archived) habits in display order. */
export function activeHabits(habits) {
  return habits
    .filter((h) => !h.archived)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name));
}
