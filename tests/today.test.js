import { describe, it, expect } from 'vitest';
import { createHabit, setEntry, stickerInk, stickerText, STARTERS } from '../src/lib/habits.js';
import { stackedDays } from '../src/lib/streaks.js';
import { todayShortcut } from '../src/lib/shortcuts.js';

const mk = (over = {}, created = '2026-11-01') =>
  createHabit({ name: 'Test', icon: '', kind: 'check', target: 1, unit: '', schedule: { type: 'daily' }, reminder: '', ...over }, created);
const logDays = (h, days) => days.reduce((acc, d) => setEntry(acc, d, h.kind === 'check' ? 1 : h.target), h);

describe('stacked days (every planned habit done)', () => {
  it('counts the run of fully done days and the best run', () => {
    const a = logDays(mk({ name: 'A' }), ['2026-11-01', '2026-11-02', '2026-11-04', '2026-11-05', '2026-11-06']);
    const b = logDays(mk({ name: 'B' }), ['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06']);
    const s = stackedDays([a, b], '2026-11-06');
    // Nov 3: A missed, so the stack restarts on Nov 4.
    expect(s.current).toBe(3);
    expect(s.best).toBe(3);
    expect(s.todayStacked).toBe(true);
  });

  it('never breaks on an unfinished today, and only counts today once complete', () => {
    const a = logDays(mk(), ['2026-11-01', '2026-11-02']);
    const s = stackedDays([a], '2026-11-03');
    expect(s.current).toBe(2);
    expect(s.todayStacked).toBe(false);
    expect(s.todayDue).toBe(1);
    expect(s.todayDone).toBe(0);
    expect(stackedDays([setEntry(a, '2026-11-03', 1)], '2026-11-03').current).toBe(3);
  });

  it('skips days with nothing planned (weekday habits, undone weekly habits)', () => {
    // 2026-11-02 is a Monday; Mon/Wed/Fri habit done on each planned day.
    const mwf = logDays(mk({ schedule: { type: 'weekdays', days: [1, 3, 5] } }, '2026-11-02'), ['2026-11-02', '2026-11-04', '2026-11-06']);
    const weekly = mk({ name: 'Gym', schedule: { type: 'weekly', times: 2 } }, '2026-11-02');
    const s = stackedDays([mwf, weekly], '2026-11-07');
    expect(s.current).toBe(3);
    expect(s.todayDue).toBe(0);
  });

  it('ignores archived habits and handles no habits', () => {
    const archived = { ...mk(), archived: true };
    expect(stackedDays([archived], '2026-11-05').current).toBe(0);
    expect(stackedDays([], '2026-11-05')).toEqual({ current: 0, best: 0, todayDue: 0, todayDone: 0, todayStacked: false });
  });
});

describe('Today keyboard shortcuts', () => {
  const ev = (key, over = {}) => ({ key, target: { tagName: 'BODY' }, ...over });
  it('maps 1–9 to tiles and Y/T to the day switch', () => {
    expect(todayShortcut(ev('1'))).toEqual({ type: 'log', index: 0 });
    expect(todayShortcut(ev('9'))).toEqual({ type: 'log', index: 8 });
    expect(todayShortcut(ev('y'))).toEqual({ type: 'day', offset: -1 });
    expect(todayShortcut(ev('T'))).toEqual({ type: 'day', offset: 0 });
  });
  it('leaves other keys, modifiers, repeats and typing alone', () => {
    expect(todayShortcut(ev('0'))).toBeNull();
    expect(todayShortcut(ev('x'))).toBeNull();
    expect(todayShortcut(ev('1', { ctrlKey: true }))).toBeNull();
    expect(todayShortcut(ev('1', { metaKey: true }))).toBeNull();
    expect(todayShortcut(ev('1', { repeat: true }))).toBeNull();
    expect(todayShortcut(ev('1', { target: { tagName: 'INPUT' } }))).toBeNull();
    expect(todayShortcut(ev('y', { target: { tagName: 'TEXTAREA' } }))).toBeNull();
    expect(todayShortcut(ev('t', { target: { tagName: 'DIV', isContentEditable: true } }))).toBeNull();
    expect(todayShortcut(null)).toBeNull();
  });
});

describe('habit stickers', () => {
  it('prints the chosen icon, else the initials of the first two words', () => {
    expect(stickerText({ name: 'Drink water', icon: '' })).toBe('DW');
    expect(stickerText({ name: 'read', icon: '' })).toBe('R');
    expect(stickerText({ name: '  walk   the dog ', icon: '' })).toBe('WT');
    expect(stickerText({ name: 'Swim', icon: 'Sw' })).toBe('Sw');
    expect(stickerText({ name: 'Water', icon: '💧' })).toBe('💧');
    expect(stickerText({ name: '', icon: '' })).toBe('?');
  });
  it('keeps the same ink for the same habit', () => {
    const h = { id: 'abc-123', name: 'Read' };
    expect(stickerInk(h)).toBe(stickerInk({ ...h }));
    expect(['pink', 'teal']).toContain(stickerInk(h));
  });
  it('starters carry no emoji, so new habits get initials stickers', () => {
    for (const s of STARTERS) expect(s.icon).toBe('');
  });
});
