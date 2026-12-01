import { describe, it, expect } from 'vitest';
import { addDays, eachDay } from '../src/lib/dates.js';
import {
  createHabit, setEntry, tapHabit, isDoneOn, isScheduledOn, describeSchedule, describeProgress, validateHabitInput, cleanSchedule, valueOn
} from '../src/lib/habits.js';
import { computeStats, dayState, overallDay, reviewWeek, MAX_FREEZES, startDay } from '../src/lib/streaks.js';
import { computeProgress, levelFor, xpForLevel } from '../src/lib/gamify.js';

const mk = (over = {}, created = '2026-11-01') =>
  createHabit({ name: 'Test', icon: '', kind: 'check', target: 1, unit: '', schedule: { type: 'daily' }, reminder: '', ...over }, created);

/** Mark every listed day done (value = target). */
function logDays(h, days) {
  const t = h.kind === 'check' ? 1 : h.target;
  return days.reduce((acc, d) => setEntry(acc, d, t), h);
}

describe('habit model and due logic', () => {
  it('taps: check toggles, count increments, timed toggles full target', () => {
    let c = mk();
    c = tapHabit(c, '2026-11-02');
    expect(isDoneOn(c, '2026-11-02')).toBe(true);
    c = tapHabit(c, '2026-11-02');
    expect(c.log['2026-11-02']).toBeUndefined();

    let w = mk({ kind: 'count', target: 3, unit: 'glasses' });
    w = tapHabit(tapHabit(w, '2026-11-02'), '2026-11-02');
    expect(valueOn(w, '2026-11-02')).toBe(2);
    expect(isDoneOn(w, '2026-11-02')).toBe(false);
    expect(describeProgress(w, '2026-11-02')).toBe('2 / 3 glasses');
    w = tapHabit(w, '2026-11-02');
    expect(isDoneOn(w, '2026-11-02')).toBe(true);

    let t = mk({ kind: 'timed', target: 20 });
    t = tapHabit(t, '2026-11-02');
    expect(valueOn(t, '2026-11-02')).toBe(20);
    expect(tapHabit(t, '2026-11-02').log['2026-11-02']).toBeUndefined();
  });

  it('keeps notes, and removes empty entries', () => {
    let h = setEntry(mk({ kind: 'count', target: 8 }), '2026-11-02', 5, 'felt good');
    expect(h.log['2026-11-02']).toEqual({ value: 5, note: 'felt good' });
    h = setEntry(h, '2026-11-02', 6); // note kept when not given
    expect(h.log['2026-11-02'].note).toBe('felt good');
    h = setEntry(h, '2026-11-02', 0, '');
    expect(h.log['2026-11-02']).toBeUndefined();
  });

  it('knows which days are scheduled', () => {
    const mwf = mk({ schedule: { type: 'weekdays', days: [1, 3, 5] } });
    expect(isScheduledOn(mwf, '2026-11-30')).toBe(true); // Mon
    expect(isScheduledOn(mwf, '2026-12-01')).toBe(false); // Tue
    expect(isScheduledOn(mk({ schedule: { type: 'weekly', times: 3 } }), '2026-12-01')).toBe(true);
  });

  it('describes and cleans schedules', () => {
    expect(describeSchedule({ type: 'weekdays', days: [5, 1, 3] })).toBe('Mon, Wed, Fri');
    expect(describeSchedule({ type: 'weekdays', days: [1, 2, 3, 4, 5] })).toBe('Weekdays');
    expect(describeSchedule({ type: 'weekdays', days: [0, 6] })).toBe('Weekends');
    expect(describeSchedule({ type: 'weekly', times: 3 })).toBe('3× per week');
    expect(cleanSchedule({ type: 'weekdays', days: [0, 1, 2, 3, 4, 5, 6] })).toEqual({ type: 'daily' });
    expect(cleanSchedule({ type: 'weekdays', days: [] })).toBeNull();
    expect(cleanSchedule({ type: 'weekly', times: 8 })).toBeNull();
  });

  it('validates the habit form', () => {
    expect(validateHabitInput({ name: ' ', kind: 'check', schedule: { type: 'daily' } }).errors.name).toBeTruthy();
    expect(validateHabitInput({ name: 'Water', kind: 'count', target: 0, schedule: { type: 'daily' } }).errors.target).toBeTruthy();
    const ok = validateHabitInput({ name: 'Water', kind: 'count', target: '8', unit: 'glasses', schedule: { type: 'daily' }, reminder: '07:30' });
    expect(ok.errors).toEqual({});
    expect(ok.value.target).toBe(8);
    expect(ok.value.reminder).toBe('07:30');
  });
});

describe('daily streaks and freezes', () => {
  it('counts a simple streak, with today pending rather than missed', () => {
    const h = logDays(mk(), eachDay('2026-11-01', '2026-11-05'));
    const s = computeStats(h, '2026-11-06');
    expect(s.current).toBe(5);
    expect(s.best).toBe(5);
    expect(dayState(h, '2026-11-06', '2026-11-06', s)).toBe('pending');
  });

  it('resets after a missed day when no freeze is banked', () => {
    const h = logDays(mk(), ['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-05', '2026-11-06']);
    const s = computeStats(h, '2026-11-06');
    expect(s.current).toBe(2);
    expect(s.best).toBe(3);
    expect(dayState(h, '2026-11-04', '2026-11-06', s)).toBe('missed');
  });

  it('earns one freeze per 7-day streak and spends it on a missed day', () => {
    const days = eachDay('2026-11-01', '2026-11-07'); // 7 in a row -> 1 freeze
    let h = logDays(mk(), days);
    expect(computeStats(h, '2026-11-07').freezes).toBe(1);
    // Miss Nov 8, continue Nov 9-10.
    h = logDays(h, ['2026-11-09', '2026-11-10']);
    const s = computeStats(h, '2026-11-10');
    expect(s.current).toBe(9); // frozen day doesn't add to the streak
    expect(s.freezes).toBe(0);
    expect(s.freezesUsed).toBe(1);
    expect(dayState(h, '2026-11-08', '2026-11-10', s)).toBe('frozen');
  });

  it('a second miss without a freeze breaks the streak', () => {
    let h = logDays(mk(), eachDay('2026-11-01', '2026-11-07'));
    h = logDays(h, ['2026-11-10']); // missed 8 (frozen) and 9 (break)
    const s = computeStats(h, '2026-11-10');
    expect(s.current).toBe(1);
    expect(s.best).toBe(7);
  });

  it(`banks at most ${MAX_FREEZES} freezes`, () => {
    const h = logDays(mk({}, '2026-01-01'), eachDay('2026-01-01', '2026-02-11')); // 42 days = 6 milestones
    const s = computeStats(h, '2026-02-11');
    expect(s.freezesEarned).toBe(6);
    expect(s.freezes).toBe(MAX_FREEZES);
  });

  it('only scheduled weekdays count; rest days neither extend nor break', () => {
    const mwf = mk({ schedule: { type: 'weekdays', days: [1, 3, 5] } }, '2026-11-02');
    const done = eachDay('2026-11-02', '2026-11-20').filter((d) => isScheduledOn(mwf, d));
    const h = logDays(mwf, done);
    const s = computeStats(h, '2026-11-22'); // Sunday
    expect(s.current).toBe(9);
    expect(s.freezes).toBe(1);
    expect(dayState(h, '2026-11-21', '2026-11-22', s)).toBe('rest');
  });

  it('partial counts are not done and break the streak (or use a freeze)', () => {
    let h = mk({ kind: 'count', target: 8 });
    h = logDays(h, ['2026-11-01', '2026-11-02']);
    h = setEntry(h, '2026-11-03', 5);
    const s = computeStats(h, '2026-11-04');
    expect(s.current).toBe(0);
    expect(dayState(h, '2026-11-03', '2026-11-04', s)).toBe('partial');
  });

  it('computes completion rates and totals', () => {
    const h = logDays(mk({}, '2026-10-01'), eachDay('2026-10-01', '2026-10-31').filter((_, i) => i % 2 === 0));
    const s = computeStats(h, '2026-10-31');
    expect(s.totalDone).toBe(16);
    expect(s.rateAll).toBeCloseTo(16 / 31, 5);
    expect(s.rateRecent).toBeCloseTo(15 / 30, 5);
    // Today not done yet is excluded from the rate.
    const t = computeStats(logDays(mk({}, '2026-11-01'), ['2026-11-01']), '2026-11-02');
    expect(t.rateAll).toBe(1);
  });

  it('starts at the earliest log when history predates creation (imports)', () => {
    const h = logDays(mk({}, '2026-11-10'), ['2026-11-08', '2026-11-09', '2026-11-10']);
    expect(startDay(h, '2026-11-10')).toBe('2026-11-08');
    expect(computeStats(h, '2026-11-10').current).toBe(3);
  });
});

describe('weekly (N times per week) streaks', () => {
  const weekly = (created = '2026-11-02') => mk({ schedule: { type: 'weekly', times: 3 } }, created);

  it('counts successful weeks and keeps the current week pending', () => {
    // Weeks (Mon start): Nov 2, Nov 9, Nov 16 all 3x; current week Nov 23 has 1 so far.
    const h = logDays(weekly(), ['2026-11-02', '2026-11-04', '2026-11-06', '2026-11-10', '2026-11-11', '2026-11-12',
      '2026-11-16', '2026-11-18', '2026-11-22', '2026-11-23']);
    const s = computeStats(h, '2026-11-25');
    expect(s.unit).toBe('week');
    expect(s.current).toBe(3);
    expect(s.thisWeek).toBe(1);
    expect(dayState(h, '2026-11-24', '2026-11-25', s)).toBe('rest');
  });

  it('breaks on a failed past week, and respects the week start setting', () => {
    const days = ['2026-11-02', '2026-11-03', '2026-11-04', /* week of Nov 9: only 2 */ '2026-11-09', '2026-11-10', '2026-11-16', '2026-11-17', '2026-11-18'];
    const h = logDays(weekly(), days);
    expect(computeStats(h, '2026-11-20', { weekStart: 1 }).current).toBe(1);
    // Sunday-start weeks group the days differently: Nov 1-7 (3), Nov 8-14 (2), Nov 15-21 (3)
    expect(computeStats(h, '2026-11-20', { weekStart: 0 }).current).toBe(1);
  });

  it('forgives a partial first week when started mid-week', () => {
    const h = logDays(weekly('2026-11-05'), ['2026-11-05', '2026-11-10', '2026-11-11', '2026-11-12']);
    const s = computeStats(h, '2026-11-13');
    expect(s.current).toBe(1);
    expect(s.rateAll).toBe(1);
  });

  it('earns a freeze after 7 successful weeks and uses it on a missed week', () => {
    let h = weekly('2026-09-07'); // Monday
    for (let w = 0; w < 7; w++) {
      const ws = addDays('2026-09-07', 7 * w);
      h = logDays(h, [ws, addDays(ws, 1), addDays(ws, 2)]);
    }
    // Week 8 (Oct 26) missed; week 9 (Nov 2) done.
    h = logDays(h, ['2026-11-02', '2026-11-03', '2026-11-04']);
    const s = computeStats(h, '2026-11-05');
    expect(s.current).toBe(8);
    expect(s.freezesUsed).toBe(1);
    expect(s.frozen.has('2026-10-26')).toBe(true);
  });
});

describe('overall day and weekly review', () => {
  const a = () => mk({ name: 'A' }, '2026-11-23');
  const b = () => mk({ name: 'B', schedule: { type: 'weekdays', days: [1, 3, 5] } }, '2026-11-23');
  const c = () => mk({ name: 'C', schedule: { type: 'weekly', times: 2 } }, '2026-11-23');

  it('summarises a day across habits', () => {
    const habits = [logDays(a(), ['2026-11-23']), b(), logDays(c(), ['2026-11-23'])];
    expect(overallDay(habits, '2026-11-23', '2026-11-30')).toEqual({ due: 3, done: 2 });
    expect(overallDay(habits, '2026-11-24', '2026-11-30')).toEqual({ due: 1, done: 0 });
    expect(overallDay(habits, '2026-11-20', '2026-11-30')).toEqual({ due: 0, done: 0 });
  });

  it('reviews a past week: "you kept 5 of 7"', () => {
    const habits = [
      logDays(a(), ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-28']),
      logDays(b(), ['2026-11-23', '2026-11-25', '2026-11-27']),
      logDays(c(), ['2026-11-24'])
    ];
    const r = reviewWeek(habits, '2026-11-23', '2026-11-30');
    const byName = Object.fromEntries(r.rows.map((x) => [x.habit.name, x]));
    expect([byName.A.kept, byName.A.planned]).toEqual([5, 7]);
    expect([byName.B.kept, byName.B.planned]).toEqual([3, 3]);
    expect([byName.C.kept, byName.C.planned]).toEqual([1, 2]);
    expect(r.kept).toBe(9);
    expect(r.planned).toBe(12);
    expect(r.habitsKept).toBe(1);
    expect(r.isCurrent).toBe(false);
  });

  it('reviews the current week "so far"', () => {
    const r = reviewWeek([logDays(a(), ['2026-11-30'])], '2026-11-30', '2026-12-01');
    expect(r.isCurrent).toBe(true);
    expect(r.rows[0].plannedSoFar).toBe(2);
    expect(r.rows[0].kept).toBe(1);
    expect(r.daysLeft).toBe(5);
    expect(r.rows[0].days[3].state).toBe('future');
  });
});

describe('gamification', () => {
  it('levels up on a growing curve', () => {
    expect(xpForLevel(1)).toBe(0);
    expect(xpForLevel(2)).toBe(100);
    expect(xpForLevel(3)).toBe(300);
    expect(levelFor(0).level).toBe(1);
    expect(levelFor(299).level).toBe(2);
    expect(levelFor(300).level).toBe(3);
  });

  it('awards XP and badges from the logs', () => {
    const h = logDays(mk({}, '2026-11-01'), eachDay('2026-11-01', '2026-11-07'));
    const p = computeProgress([h], '2026-11-08');
    expect(p.checkins).toBe(7);
    expect(p.xp).toBe(7 * 10 + 50);
    const earned = p.badges.filter((x) => x.earned).map((x) => x.id);
    expect(earned).toContain('first');
    expect(earned).toContain('streak7');
    // Week of Oct 26 - Nov 1 (Mon start) only had Nov 1 planned, and it was kept.
    expect(earned).toContain('perfect');
    expect(earned).not.toContain('variety');
    expect(computeProgress([h], '2026-11-08').badges.find((x) => x.id === 'streak30').earned).toBe(false);
  });
});
