import { describe, it, expect } from 'vitest';
import { createHabit, setEntry } from '../src/lib/habits.js';
import { buildICS, habitRRule, firstOccurrence, foldLine, escapeText, icsFilename } from '../src/lib/ics.js';
import { buildExport, parseImport, buildCSV, csvCell, sanitizeHabit } from '../src/lib/backup.js';
import { sanitizeSettings, loadSettings, saveSettings } from '../src/lib/settings.js';
import { habitsNeedingReminder, reminderText } from '../src/lib/notify.js';

const mk = (over = {}, created = '2026-11-01') =>
  createHabit({ name: 'Read', icon: '', kind: 'check', target: 1, unit: '', schedule: { type: 'daily' }, reminder: '', ...over }, created);

describe('.ics export with RRULE', () => {
  const stamp = new Date('2026-11-30T12:00:00Z');

  it('builds RRULEs per schedule', () => {
    expect(habitRRule({ type: 'daily' })).toBe('FREQ=DAILY');
    expect(habitRRule({ type: 'weekdays', days: [5, 1, 3] })).toBe('FREQ=WEEKLY;BYDAY=MO,WE,FR');
    expect(habitRRule({ type: 'weekdays', days: [0, 6] }, 1)).toBe('FREQ=WEEKLY;BYDAY=SA,SU');
    expect(habitRRule({ type: 'weekly', times: 3 }, 1)).toBe('FREQ=WEEKLY;BYDAY=MO');
    expect(habitRRule({ type: 'weekly', times: 3 }, 0)).toBe('FREQ=WEEKLY;BYDAY=SU');
  });

  it('starts on the first matching day', () => {
    expect(firstOccurrence({ type: 'weekdays', days: [3, 5] }, '2026-11-30')).toBe('2026-12-02');
    expect(firstOccurrence({ type: 'daily' }, '2026-11-30')).toBe('2026-11-30');
    expect(firstOccurrence({ type: 'weekly', times: 2 }, '2026-12-01', 1)).toBe('2026-12-07');
  });

  it('uses floating local time when a reminder time is set', () => {
    const ics = buildICS([mk({ reminder: '07:30', schedule: { type: 'weekdays', days: [1, 3, 5] } })], { from: '2026-11-30', stamp });
    expect(ics).toContain('DTSTART:20261130T073000\r\n');
    expect(ics).toContain('DTEND:20261130T074500\r\n');
    expect(ics).not.toMatch(/DTSTART[^\r]*Z\r\n/);
    expect(ics).not.toContain('TZID');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR');
    expect(ics).toContain('TRIGGER:PT0M');
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('rolls the end time past midnight', () => {
    const ics = buildICS([mk({ reminder: '23:50' })], { from: '2026-11-30', stamp });
    expect(ics).toContain('DTEND:20261201T000500');
  });

  it('uses all-day events with a 9am alarm otherwise', () => {
    const ics = buildICS([mk({ name: 'Walk, then stretch; ok', schedule: { type: 'weekly', times: 3 } })], { from: '2026-12-01', stamp });
    expect(ics).toContain('DTSTART;VALUE=DATE:20261207');
    expect(ics).toContain('DTEND;VALUE=DATE:20261208');
    expect(ics).toContain('TRIGGER;RELATED=START:PT9H');
    expect(ics).toContain('SUMMARY:Walk\\, then stretch\\; ok (3× this week)');
  });

  it('escapes and folds per RFC 5545', () => {
    expect(escapeText('a\\b;c,d\ne')).toBe('a\\\\b\\;c\\,d\\ne');
    const folded = foldLine('DESCRIPTION:' + 'x'.repeat(200));
    expect(folded.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
    expect(icsFilename('Drink water!')).toBe('drink-water.ics');
  });
});

describe('JSON backup', () => {
  it('round-trips habits and settings', () => {
    const h = setEntry(mk({ kind: 'count', target: 8, unit: 'glasses' }), '2026-11-02', 6, 'busy day');
    const text = JSON.stringify(buildExport([h], { weekStart: 0, gamification: false }));
    const { habits, settings, skipped } = parseImport(text);
    expect(skipped).toBe(0);
    expect(habits[0]).toEqual(h);
    expect(settings).toEqual({ weekStart: 0, gamification: false });
  });

  it('rejects bad files with friendly messages', () => {
    expect(() => parseImport('not json')).toThrow('not valid JSON');
    expect(() => parseImport('{"app":"other","habits":[]}')).toThrow('different app');
    expect(() => parseImport('{"foo":1}')).toThrow('No habits');
    expect(() => parseImport('{"app":"habit-tracker","version":99,"habits":[]}')).toThrow('newer version');
  });

  it('skips invalid habits and log entries, de-duplicates ids', () => {
    const good = mk();
    const { habits, skipped } = parseImport(JSON.stringify({
      app: 'habit-tracker',
      habits: [
        { ...good, log: { '2026-11-02': { value: 1 }, 'nope': { value: 1 }, '2026-02-30': { value: 1 }, '2026-11-03': { value: -2 } } },
        { ...good },
        { name: '', schedule: { type: 'daily' } },
        { name: 'Bad schedule', schedule: { type: 'monthly' } }
      ]
    }));
    expect(skipped).toBe(2);
    expect(Object.keys(habits[0].log)).toEqual(['2026-11-02']);
    expect(habits[0].id).not.toBe(habits[1].id);
    expect(sanitizeHabit({ name: 'x', kind: 'count', target: 0, schedule: { type: 'daily' } })).toBeNull();
  });
});

describe('CSV export', () => {
  it('writes one row per logged day, quoted and formula-safe', () => {
    let a = mk({ name: 'Water', kind: 'count', target: 8, unit: 'glasses' });
    a = setEntry(a, '2026-11-02', 8, 'said "wow", then left');
    let b = mk({ name: '=HYPERLINK("x")' });
    b = setEntry(b, '2026-11-01', 1);
    const csv = buildCSV([a, b]);
    const lines = csv.trim().split('\r\n');
    expect(lines[0]).toBe('date,habit,type,value,target,unit,done,note');
    expect(lines[1]).toBe(`2026-11-01,"'=HYPERLINK(""x"")",check,1,1,,yes,`);
    expect(lines[2]).toBe('2026-11-02,Water,count,8,8,glasses,yes,"said ""wow"", then left"');
    expect(csvCell('-5')).toBe("'-5");
  });
});

describe('settings', () => {
  it('sanitizes and persists', () => {
    expect(sanitizeSettings({ weekStart: 3, gamification: 'yes' })).toEqual({ weekStart: 1, gamification: true });
    const mem = new Map();
    const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
    saveSettings({ weekStart: 0, gamification: false }, storage);
    expect(loadSettings(storage)).toEqual({ weekStart: 0, gamification: false });
    expect(loadSettings({ getItem: () => { throw new Error('blocked'); } })).toEqual({ weekStart: 1, gamification: true });
  });
});

describe('reminders', () => {
  it('picks habits whose reminder time passed and that are still to do', () => {
    const water = mk({ name: 'Water', reminder: '08:00' });
    const read = setEntry(mk({ name: 'Read', reminder: '07:00' }), '2026-11-30', 1);
    const gym = mk({ name: 'Gym', reminder: '06:00', schedule: { type: 'weekdays', days: [2, 4] } });
    const later = mk({ name: 'Later', reminder: '21:00' });
    const weekly = mk({ name: 'Run', reminder: '06:00', schedule: { type: 'weekly', times: 1 } });
    const weeklyDone = setEntry(mk({ name: 'Swim', reminder: '06:00', schedule: { type: 'weekly', times: 1 } }), '2026-11-30', 1);
    const due = habitsNeedingReminder([water, read, gym, later, weekly, weeklyDone], '2026-11-30', '09:15');
    expect(due.map((h) => h.name).sort()).toEqual(['Run', 'Water']);
    expect(reminderText(due).title).toBe('2 habits still to do today');
    expect(reminderText([water]).title).toBe('Time for: Water');
    expect(reminderText([])).toBeNull();
  });
});
