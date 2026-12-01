/**
 * iCalendar (.ics) export — the reliable reminder fallback.
 *
 * Each habit becomes one recurring event with an RRULE, so the user's
 * calendar app (Google, Apple, Outlook) reminds them on schedule even if
 * Daystack is never opened. Same approach as Hearthkeep.
 *
 * - With a reminder time: a 15-minute event at that time in *floating* local
 *   time (no TZID), so "07:30" stays 07:30 wherever you travel and across DST.
 * - Without a time: an all-day event with an alarm at 09:00.
 * - Daily → FREQ=DAILY; specific weekdays → FREQ=WEEKLY;BYDAY=MO,WE,FR;
 *   N times per week → a weekly nudge on the first day of the week.
 */
import { addDays, weekday } from './dates.js';
import { describeSchedule, describeTarget } from './habits.js';

const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

/** Escape text per RFC 5545 section 3.3.11. */
export function escapeText(str = '') {
  return String(str)
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

/** Fold lines longer than 75 octets (RFC 5545 section 3.1). */
export function foldLine(line) {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const parts = [];
  let current = '';
  let bytes = 0;
  for (const ch of line) {
    const len = enc.encode(ch).length;
    // Continuation lines start with a space, which counts toward the limit.
    const limit = parts.length === 0 ? 75 : 74;
    if (bytes + len > limit) {
      parts.push(current);
      current = '';
      bytes = 0;
    }
    current += ch;
    bytes += len;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

const icsDate = (iso) => iso.replace(/-/g, '');

function utcStamp(date = new Date()) {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

/** RRULE for a habit schedule. */
export function habitRRule(schedule, weekStart = 1) {
  if (schedule.type === 'daily') return 'FREQ=DAILY';
  if (schedule.type === 'weekdays') {
    const days = [...schedule.days].sort((a, b) => ((a - weekStart + 7) % 7) - ((b - weekStart + 7) % 7));
    return `FREQ=WEEKLY;BYDAY=${days.map((d) => BYDAY[d]).join(',')}`;
  }
  return `FREQ=WEEKLY;BYDAY=${BYDAY[weekStart]}`;
}

/** First calendar day on/after `from` that matches the habit's RRULE. */
export function firstOccurrence(schedule, from, weekStart = 1) {
  if (schedule.type === 'daily') return from;
  const days = schedule.type === 'weekdays' ? schedule.days : [weekStart];
  for (let i = 0; i < 7; i++) {
    const d = addDays(from, i);
    if (days.includes(weekday(d))) return d;
  }
  return from;
}

/** Add minutes to "HH:MM", returning { time: 'HHMMSS', dayOffset }. */
function plusMinutes(hhmm, minutes) {
  const [h, m] = hhmm.split(':').map(Number);
  const total = h * 60 + m + minutes;
  const dayOffset = Math.floor(total / 1440);
  const t = total % 1440;
  return { time: `${String(Math.floor(t / 60)).padStart(2, '0')}${String(t % 60).padStart(2, '0')}00`, dayOffset };
}

function summary(habit) {
  const name = `${habit.icon ? `${habit.icon} ` : ''}${habit.name}`;
  return habit.schedule.type === 'weekly' ? `${name} (${habit.schedule.times}× this week)` : name;
}

function description(habit) {
  const lines = [`Goal: ${describeTarget(habit)} · ${describeSchedule(habit.schedule)}`, 'Log it in Daystack: https://lance6x5.github.io/habit-tracker/'];
  return lines.join('\n');
}

/** VEVENT lines for one habit. */
export function habitEvent(habit, { from, weekStart = 1, stamp = new Date() }) {
  const start = firstOccurrence(habit.schedule, from, weekStart);
  const lines = ['BEGIN:VEVENT', `UID:${habit.id}@habit-tracker`, `DTSTAMP:${utcStamp(stamp)}`];
  if (habit.reminder) {
    const begin = plusMinutes(habit.reminder, 0);
    const end = plusMinutes(habit.reminder, 15);
    // Floating local time (no "Z", no TZID) follows the device's time zone.
    lines.push(`DTSTART:${icsDate(start)}T${begin.time}`);
    lines.push(`DTEND:${icsDate(addDays(start, end.dayOffset))}T${end.time}`);
  } else {
    lines.push(`DTSTART;VALUE=DATE:${icsDate(start)}`);
    lines.push(`DTEND;VALUE=DATE:${icsDate(addDays(start, 1))}`);
  }
  lines.push(
    `RRULE:${habitRRule(habit.schedule, weekStart)}`,
    `SUMMARY:${escapeText(summary(habit))}`,
    `DESCRIPTION:${escapeText(description(habit))}`,
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeText(summary(habit))}`,
    habit.reminder ? 'TRIGGER:PT0M' : 'TRIGGER;RELATED=START:PT9H',
    'END:VALARM',
    'END:VEVENT'
  );
  return lines;
}

/** Full VCALENDAR text for one or more habits. */
export function buildICS(habits, { from, weekStart = 1, stamp = new Date() }) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Silverlight DevTech//Daystack//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Daystack habits',
    ...habits.flatMap((h) => habitEvent(h, { from, weekStart, stamp })),
    'END:VCALENDAR'
  ];
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

/** Safe filename from a habit name. */
export function icsFilename(name) {
  const slug = String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${slug || 'habits'}.ics`;
}
