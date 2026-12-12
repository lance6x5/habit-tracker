/**
 * Light, optional gamification: XP, levels and badges, all derived from the
 * habit logs (nothing extra is stored). Can be turned off in Settings.
 */
import { addDays, startOfWeek } from './dates.js';
import { activeHabits } from './habits.js';
import { computeStats, reviewWeek } from './streaks.js';

export const XP_PER_CHECKIN = 10;
export const XP_PER_MILESTONE = 50; // every 7-in-a-row streak milestone
const PERFECT_WEEK_LOOKBACK = 52;

/** XP needed to *reach* level n (level 1 starts at 0): 100, 300, 600, 1000 … */
export function xpForLevel(n) {
  return (100 * (n - 1) * n) / 2;
}

/** Level details for an XP total. */
export function levelFor(xp) {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level++;
  const floor = xpForLevel(level);
  const next = xpForLevel(level + 1);
  return { level, xp, floor, next, progress: (xp - floor) / (next - floor) };
}

/** Badge icons are names from components/Icon.jsx. */
export const BADGES = [
  { id: 'first', icon: 'sprout', name: 'First step', desc: 'Log your first habit.' },
  { id: 'streak7', icon: 'stack', name: 'One week strong', desc: 'Reach a 7-day (or 7-week) streak.' },
  { id: 'streak30', icon: 'mountain', name: 'Thirty-day climb', desc: 'Reach a 30-day streak.' },
  { id: 'streak100', icon: 'century', name: 'Century streak', desc: 'Reach a 100-day streak.' },
  { id: 'checkins100', icon: 'bricks', name: 'Hundred bricks', desc: 'Complete 100 check-ins in total.' },
  { id: 'perfect', icon: 'star', name: 'Perfect week', desc: 'Keep every planned check-in for a whole week.' },
  { id: 'freeze', icon: 'freeze', name: 'Saved by the frost', desc: 'Have a freeze day protect a streak.' },
  { id: 'variety', icon: 'circles', name: 'Well rounded', desc: 'Track 3 or more habits at once.' }
];

/** Compute XP, level and earned badges for all habits. */
export function computeProgress(habits, today, { weekStart = 1 } = {}) {
  const active = activeHabits(habits);
  let checkins = 0, milestones = 0, bestStreak = 0, bestDaily = 0, freezesUsed = 0;
  for (const h of habits) {
    const s = computeStats(h, today, { weekStart });
    checkins += s.totalDone;
    milestones += s.freezesEarned;
    freezesUsed += s.freezesUsed;
    bestStreak = Math.max(bestStreak, s.best);
    if (s.unit === 'day') bestDaily = Math.max(bestDaily, s.best);
  }

  // Perfect week: any completed past week (up to a year back) with every planned check-in kept.
  let perfect = false;
  const thisWs = startOfWeek(today, weekStart);
  for (let i = 1; i <= PERFECT_WEEK_LOOKBACK && !perfect && active.length; i++) {
    const r = reviewWeek(active, addDays(thisWs, -7 * i), today, { weekStart });
    if (r.planned > 0 && r.kept === r.planned) perfect = true;
  }

  const earned = new Set();
  if (checkins >= 1) earned.add('first');
  if (bestStreak >= 7) earned.add('streak7');
  if (bestDaily >= 30) earned.add('streak30');
  if (bestDaily >= 100) earned.add('streak100');
  if (checkins >= 100) earned.add('checkins100');
  if (perfect) earned.add('perfect');
  if (freezesUsed >= 1) earned.add('freeze');
  if (active.length >= 3) earned.add('variety');

  const xp = checkins * XP_PER_CHECKIN + milestones * XP_PER_MILESTONE;
  return {
    ...levelFor(xp),
    checkins,
    badges: BADGES.map((b) => ({ ...b, earned: earned.has(b.id) }))
  };
}
