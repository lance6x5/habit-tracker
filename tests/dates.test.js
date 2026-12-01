import { describe, it, expect } from 'vitest';
import {
  addDays, diffDays, eachDay, formatRange, isValidTime, localTime, parseISODate, startOfWeek, today, toISODate, weekday
} from '../src/lib/dates.js';
import { createHabit, setEntry } from '../src/lib/habits.js';
import { computeStats } from '../src/lib/streaks.js';

/**
 * Run `fn` with the process time zone set to `tz`, then restore it.
 * Node re-reads process.env.TZ at runtime, so Date's local getters follow it.
 */
function withTZ(tz, fn) {
  const prev = process.env.TZ;
  process.env.TZ = tz;
  try {
    return fn();
  } finally {
    if (prev === undefined) delete process.env.TZ;
    else process.env.TZ = prev;
  }
}

/** Offset (minutes) of a zone at an instant, to prove the TZ switch worked. */
const offsetAt = (tz, iso) => withTZ(tz, () => new Date(iso).getTimezoneOffset());

describe('calendar-day math', () => {
  it('adds and diffs days across month, year and leap boundaries', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(diffDays('2026-01-01', '2027-01-01')).toBe(365);
    expect(diffDays('2028-01-01', '2029-01-01')).toBe(366);
  });

  it('computes weekdays and week starts from the calendar date only', () => {
    expect(weekday('2026-11-30')).toBe(1); // Monday
    expect(weekday('2026-11-29')).toBe(0); // Sunday
    expect(startOfWeek('2026-12-03', 1)).toBe('2026-11-30');
    expect(startOfWeek('2026-12-03', 0)).toBe('2026-11-29');
    expect(startOfWeek('2026-11-29', 1)).toBe('2026-11-23');
  });

  it('validates dates and times', () => {
    expect(parseISODate('2026-02-29')).toBeNull();
    expect(parseISODate('2028-02-29')).toEqual({ y: 2028, m: 2, d: 29 });
    expect(isValidTime('07:30')).toBe(true);
    expect(isValidTime('24:00')).toBe(false);
  });

  it('formats week ranges', () => {
    expect(formatRange('2026-11-30', '2026-12-06')).toBe('Nov 30 – Dec 6, 2026');
    expect(formatRange('2026-12-28', '2027-01-03')).toBe('Dec 28, 2026 – Jan 3, 2027');
  });
});

describe('DST transitions (calendar days never skip or repeat)', () => {
  const zones = ['America/New_York', 'Europe/London', 'Europe/Berlin', 'Australia/Sydney', 'Australia/Lord_Howe', 'Asia/Kolkata', 'Pacific/Auckland'];

  it('really switches time zones in this test runner', () => {
    expect(offsetAt('America/New_York', '2026-01-15T12:00:00Z')).toBe(300);
    expect(offsetAt('America/New_York', '2026-07-15T12:00:00Z')).toBe(240);
    expect(offsetAt('Asia/Tokyo', '2026-07-15T12:00:00Z')).toBe(-540);
  });

  for (const tz of zones) {
    it(`walks every local day exactly once through DST changes in ${tz}`, () => {
      withTZ(tz, () => {
        // Step through the year hour by hour; every local date must appear, in order, once.
        const seen = [];
        for (let t = Date.UTC(2026, 0, 1, 12); t < Date.UTC(2026, 11, 31, 12); t += 3600 * 1000) {
          const d = toISODate(new Date(t));
          if (seen[seen.length - 1] !== d) seen.push(d);
        }
        const expected = eachDay(seen[0], seen[seen.length - 1]);
        expect(seen).toEqual(expected);
      });
    });
  }

  it('keeps late-evening and just-after-midnight times on the right local day (New York)', () => {
    withTZ('America/New_York', () => {
      // Spring forward: 2026-03-08 02:00 EST -> 03:00 EDT
      expect(today(new Date('2026-03-08T05:30:00Z'))).toBe('2026-03-08'); // 00:30 EST
      expect(today(new Date('2026-03-09T03:30:00Z'))).toBe('2026-03-08'); // 23:30 EDT
      expect(today(new Date('2026-03-09T04:10:00Z'))).toBe('2026-03-09'); // 00:10 EDT
      // Fall back: 2026-11-01 02:00 EDT -> 01:00 EST (a 25-hour day)
      expect(today(new Date('2026-11-01T04:30:00Z'))).toBe('2026-11-01'); // 00:30 EDT
      expect(today(new Date('2026-11-02T04:59:00Z'))).toBe('2026-11-01'); // 23:59 EST
      expect(localTime(new Date('2026-11-02T04:59:00Z'))).toBe('23:59');
    });
  });

  it('shows why naive 24-hour arithmetic would be wrong, and ours is not', () => {
    withTZ('Europe/London', () => {
      // 00:30 on the 25-hour day (BST -> GMT, 2026-10-25) plus 24 h is still Oct 25 locally.
      const start = new Date(2026, 9, 25, 0, 30);
      expect(toISODate(new Date(start.getTime() + 86400000))).toBe('2026-10-25');
      expect(addDays(toISODate(start), 1)).toBe('2026-10-26');
    });
  });

  it('keeps a daily streak intact across spring-forward and fall-back', () => {
    for (const tz of ['America/New_York', 'Europe/Berlin', 'Australia/Sydney']) {
      withTZ(tz, () => {
        let h = createHabit({ name: 'Walk', kind: 'check', target: 1, schedule: { type: 'daily' } }, '2026-03-01');
        // Log once a day at 23:45 local time for 60 days, using the real clock conversion.
        for (let i = 0; i < 60; i++) {
          const local = new Date(2026, 2, 1 + i, 23, 45);
          h = setEntry(h, today(local), 1);
        }
        const now = new Date(2026, 3, 29, 23, 50); // day 60 = Apr 29
        const s = computeStats(h, today(now));
        expect(s.current).toBe(60);
        expect(s.best).toBe(60);
      });
      withTZ(tz, () => {
        let h = createHabit({ name: 'Walk', kind: 'check', target: 1, schedule: { type: 'daily' } }, '2026-10-01');
        for (let i = 0; i < 45; i++) h = setEntry(h, today(new Date(2026, 9, 1 + i, 0, 5)), 1);
        expect(computeStats(h, '2026-11-14').current).toBe(45);
      });
    }
  });
});

describe('time zone shifts (travel)', () => {
  const daily = () => createHabit({ name: 'Read', kind: 'check', target: 1, schedule: { type: 'daily' } }, '2026-03-01');

  it('a day logged late at night in New York stays that day after flying to Tokyo', () => {
    let h = daily();
    for (let d = 1; d <= 6; d++) h = setEntry(h, `2026-03-0${d}`, 1);
    // 23:30 on Mar 7 in New York…
    const instant = new Date('2026-03-08T04:30:00Z');
    const nyDay = withTZ('America/New_York', () => today(instant));
    expect(nyDay).toBe('2026-03-07');
    h = setEntry(h, nyDay, 1);
    // …is already Mar 8 afternoon in Tokyo: Mar 7 is done, Mar 8 is pending (not a miss).
    const tokyoDay = withTZ('Asia/Tokyo', () => today(instant));
    expect(tokyoDay).toBe('2026-03-08');
    const s = computeStats(h, tokyoDay);
    expect(s.current).toBe(7);
    expect(s.freezes).toBe(1);
    expect(s.freezesUsed).toBe(0);
  });

  it('flying west (date goes backwards) never double counts or breaks the streak', () => {
    let h = daily();
    for (let d = 1; d <= 8; d++) h = setEntry(h, `2026-03-0${d}`, 1);
    // Logged Mar 8 in Tokyo, now it's still Mar 7 in Honolulu.
    const instant = new Date('2026-03-08T03:00:00Z');
    expect(withTZ('Asia/Tokyo', () => today(instant))).toBe('2026-03-08');
    const hnl = withTZ('Pacific/Honolulu', () => today(instant));
    expect(hnl).toBe('2026-03-07');
    const s = computeStats(h, hnl);
    expect(s.current).toBe(7);
    expect(s.totalDone).toBe(7); // the "future" Mar 8 entry waits until Mar 8 arrives
    expect(computeStats(h, '2026-03-08').current).toBe(8);
  });

  it('crossing the date line forward skips a calendar day, which a freeze can cover', () => {
    let h = daily();
    for (let d = 1; d <= 7; d++) h = setEntry(h, `2026-03-0${d}`, 1);
    // Leave LA on Mar 7, land in Auckland on Mar 9: Mar 8 never happened locally.
    h = setEntry(h, '2026-03-09', 1);
    const s = computeStats(h, '2026-03-09');
    expect(s.current).toBe(8);
    expect(s.freezesUsed).toBe(1);
    expect([...s.frozen]).toEqual(['2026-03-08']);
  });
});
