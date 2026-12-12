/**
 * Streaks, freeze days, completion rates and the weekly review.
 *
 * Everything is derived from a habit's log each time (nothing is cached in
 * storage), so editing a past day, importing a backup or travelling across
 * time zones always produces consistent numbers.
 *
 * Streak rules
 * - Daily / specific-weekday habits count streaks in *scheduled days*.
 *   Unscheduled days (e.g. weekends for a Mon–Fri habit) neither extend nor
 *   break a streak.
 * - "N times per week" habits count streaks in *weeks*: a week succeeds when
 *   it has at least N done days. The week you started in is forgiven if you
 *   started mid-week and didn't reach N.
 * - Today (or this week) is never a miss until it is over.
 *
 * Freeze rules
 * - You earn 1 freeze every time a streak reaches a multiple of 7
 *   (7, 14, 21 … scheduled days, or weeks for weekly habits).
 * - You can bank up to MAX_FREEZES.
 * - A missed day (or week) is covered automatically by a banked freeze: the
 *   streak survives but the frozen day does not add to it.
 */
import { addDays, diffDays, eachDay, startOfWeek } from './dates.js';
import { isDoneOn, isScheduledOn, targetOf, valueOn, activeHabits } from './habits.js';

export const FREEZE_EVERY = 7;
export const MAX_FREEZES = 3;
const RECENT_DAYS = 30;
const RECENT_WEEKS = 4;

/** First calendar day the habit "exists": creation day or earliest log entry. */
export function startDay(habit, today) {
  let start = habit.createdAt || today;
  for (const d of Object.keys(habit.log || {})) if (d < start) start = d;
  return start > today ? today : start;
}

/** Number of done days in the 7 days starting at `ws` (not after `today`). */
export function weekCount(habit, ws, today) {
  let n = 0;
  for (let i = 0; i < 7; i++) {
    const d = addDays(ws, i);
    if (d > today) break;
    if (isDoneOn(habit, d)) n++;
  }
  return n;
}

function rate(done, due) {
  return due > 0 ? done / due : null;
}

/** Stats for a daily / weekday habit. */
function dailyStats(habit, today) {
  const start = startDay(habit, today);
  const recentFrom = addDays(today, -(RECENT_DAYS - 1));
  let streak = 0, best = 0, bank = 0, earned = 0, used = 0;
  let dueAll = 0, doneAll = 0, dueRecent = 0, doneRecent = 0;
  const frozen = new Set();

  for (const d of eachDay(start, today)) {
    if (!isScheduledOn(habit, d)) continue;
    const done = isDoneOn(habit, d);
    const pending = d === today && !done;
    if (!pending) {
      dueAll++;
      if (done) doneAll++;
      if (d >= recentFrom) {
        dueRecent++;
        if (done) doneRecent++;
      }
    }
    if (done) {
      streak++;
      if (streak > best) best = streak;
      if (streak % FREEZE_EVERY === 0) {
        earned++;
        if (bank < MAX_FREEZES) bank++;
      }
    } else if (pending) {
      // Today isn't over yet: neither a miss nor a freeze.
    } else if (bank > 0) {
      bank--;
      used++;
      frozen.add(d);
    } else {
      streak = 0;
    }
  }

  return {
    unit: 'day', start, current: streak, best, freezes: bank, freezesEarned: earned, freezesUsed: used, frozen,
    rateRecent: rate(doneRecent, dueRecent), rateAll: rate(doneAll, dueAll), recentLabel: 'Last 30 days'
  };
}

/** Stats for an "N times per week" habit. */
function weeklyStats(habit, today, weekStart) {
  const start = startDay(habit, today);
  const times = habit.schedule.times;
  const firstWs = startOfWeek(start, weekStart);
  const currentWs = startOfWeek(today, weekStart);
  const recentFrom = addDays(currentWs, -7 * (RECENT_WEEKS - 1));
  let streak = 0, best = 0, bank = 0, earned = 0, used = 0;
  let dueAll = 0, doneAll = 0, dueRecent = 0, doneRecent = 0;
  const frozen = new Set();

  for (let ws = firstWs; ws <= currentWs; ws = addDays(ws, 7)) {
    const success = weekCount(habit, ws, today) >= times;
    const isCurrent = ws === currentWs;
    const forgivenFirst = ws === firstWs && start !== ws && !success;
    const counted = success || (!isCurrent && !forgivenFirst);
    if (counted) {
      dueAll++;
      if (success) doneAll++;
      if (ws >= recentFrom) {
        dueRecent++;
        if (success) doneRecent++;
      }
    }
    if (success) {
      streak++;
      if (streak > best) best = streak;
      if (streak % FREEZE_EVERY === 0) {
        earned++;
        if (bank < MAX_FREEZES) bank++;
      }
    } else if (isCurrent || forgivenFirst) {
      // Week still in progress, or a partial first week: not a miss.
    } else if (bank > 0) {
      bank--;
      used++;
      frozen.add(ws);
    } else {
      streak = 0;
    }
  }

  return {
    unit: 'week', start, current: streak, best, freezes: bank, freezesEarned: earned, freezesUsed: used, frozen,
    rateRecent: rate(doneRecent, dueRecent), rateAll: rate(doneAll, dueAll), recentLabel: 'Last 4 weeks',
    thisWeek: weekCount(habit, currentWs, today)
  };
}

/**
 * All stats for one habit as of the local calendar day `today`.
 * weekStart (0 = Sunday, 1 = Monday) only matters for weekly habits.
 */
export function computeStats(habit, today, { weekStart = 1 } = {}) {
  const base = habit.schedule.type === 'weekly' ? weeklyStats(habit, today, weekStart) : dailyStats(habit, today);
  let totalDone = 0;
  for (const d of Object.keys(habit.log || {})) if (d <= today && isDoneOn(habit, d)) totalDone++;
  return { ...base, totalDone };
}

/**
 * Visual / accessible state of one day for a habit heatmap:
 * 'future' | 'before' | 'done' | 'partial' | 'frozen' | 'missed' | 'pending' | 'rest'
 */
export function dayState(habit, date, today, stats) {
  if (date > today) return 'future';
  if (date < stats.start) return 'before';
  if (isDoneOn(habit, date)) return 'done';
  if (valueOn(habit, date) > 0) return 'partial';
  if (habit.schedule.type === 'weekly') return 'rest';
  if (stats.frozen.has(date)) return 'frozen';
  if (!isScheduledOn(habit, date)) return 'rest';
  return date === today ? 'pending' : 'missed';
}

/** Has the habit started by this day (created or logged on/before it)? */
function existsOn(habit, date, today) {
  return startDay(habit, today) <= date;
}

/**
 * Overall progress for one calendar day across active habits.
 * Planned = daily/weekday habits scheduled that day, plus weekly habits that
 * were done that day (weekly habits have no fixed days).
 */
export function overallDay(habits, date, today) {
  let due = 0;
  let done = 0;
  for (const h of activeHabits(habits)) {
    if (!existsOn(h, date, today)) continue;
    const isDone = isDoneOn(h, date);
    if (h.schedule.type === 'weekly') {
      if (isDone) { due++; done++; }
      continue;
    }
    if (!isScheduledOn(h, date)) continue;
    due++;
    if (isDone) done++;
  }
  return { due, done };
}

/**
 * Weekly review for the week starting `ws`.
 * For each habit: kept / planned check-ins, with the current week counted
 * "so far" (days after today are listed as upcoming).
 */
export function reviewWeek(habits, ws, today, { weekStart = 1 } = {}) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
  const end = days[6];
  const rows = [];
  for (const h of activeHabits(habits)) {
    const start = startDay(h, today);
    if (start > end || ws > today) continue;
    const stats = computeStats(h, today, { weekStart });
    let kept, planned, plannedSoFar;
    if (h.schedule.type === 'weekly') {
      const count = weekCount(h, ws, today);
      planned = h.schedule.times;
      kept = Math.min(count, planned);
      plannedSoFar = planned;
    } else {
      const scheduled = days.filter((d) => d >= start && isScheduledOn(h, d));
      planned = scheduled.length;
      plannedSoFar = scheduled.filter((d) => d <= today).length;
      kept = scheduled.filter((d) => d <= today && isDoneOn(h, d)).length;
    }
    if (planned === 0) continue;
    rows.push({
      habit: h,
      kept,
      planned,
      plannedSoFar,
      onTrack: kept >= planned,
      frozenWeek: h.schedule.type === 'weekly' && stats.frozen.has(ws),
      days: days.map((d) => ({ date: d, state: dayState(h, d, today, stats), value: valueOn(h, d), target: targetOf(h) }))
    });
  }
  const kept = rows.reduce((s, r) => s + r.kept, 0);
  const planned = rows.reduce((s, r) => s + r.planned, 0);
  return {
    ws,
    end,
    isCurrent: ws <= today && today <= end,
    rows,
    kept,
    planned,
    habitsKept: rows.filter((r) => r.onTrack).length,
    habitsTotal: rows.length,
    best: [...rows].sort((a, b) => b.kept / b.planned - a.kept / a.planned)[0] || null,
    daysLeft: ws <= today && today <= end ? diffDays(today, end) : 0
  };
}

/**
 * Stacked days: the run of calendar days on which every planned habit was
 * done (the "perfect day" streak across all active habits).
 * - Days with nothing planned neither extend nor break the stack.
 * - Today only counts once it is complete, and never breaks the stack.
 * - Weekly habits only count on the days they were done (see overallDay).
 */
export function stackedDays(habits, today) {
  const active = activeHabits(habits);
  const now = overallDay(active, today, today);
  const result = { current: 0, best: 0, todayDue: now.due, todayDone: now.done, todayStacked: now.due > 0 && now.done >= now.due };
  if (active.length === 0) return result;
  let start = today;
  for (const h of active) {
    const s = startDay(h, today);
    if (s < start) start = s;
  }
  for (const d of eachDay(start, today)) {
    const { due, done } = overallDay(active, d, today);
    if (due === 0) continue;
    if (done >= due) {
      result.current++;
      if (result.current > result.best) result.best = result.current;
    } else if (d !== today) {
      result.current = 0;
    }
  }
  return result;
}
