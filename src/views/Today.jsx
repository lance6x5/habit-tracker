/**
 * Home screen: today's habits as big one-tap stickers, the day's stamp row
 * and the stack of fully done days.
 * A "Yesterday" switch makes it easy to catch up when you forgot to log.
 * Keyboard: 1–9 log a habit, Y shows yesterday, T shows today.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useHabits } from '../hooks.js';
import { addDays, parseISODate, MONTHS, WEEKDAY_NAMES, weekday } from '../lib/dates.js';
import { activeHabits, describeProgress, isDoneOn, isScheduledOn } from '../lib/habits.js';
import { computeStats, stackedDays } from '../lib/streaks.js';
import { computeProgress } from '../lib/gamify.js';
import { todayShortcut } from '../lib/shortcuts.js';
import HabitTile from '../components/HabitTile.jsx';
import EntryDialog from '../components/EntryDialog.jsx';
import StarterList from '../components/StarterList.jsx';
import DayStack from '../components/DayStack.jsx';
import Icon from '../components/Icon.jsx';
import { StampCell } from '../components/Stamps.jsx';
import { useToast } from '../components/Toast.jsx';

function DateStamp({ date }) {
  const p = parseISODate(date);
  return (
    <p className="date-stamp">
      <span className="date-stamp-day">{WEEKDAY_NAMES[weekday(date)]}</span>
      <span className="date-stamp-num">{p.d}</span>
      <span className="date-stamp-month">{MONTHS[p.m - 1]} {p.y}</span>
    </p>
  );
}

export default function Today({ today }) {
  const store = useHabits();
  const toast = useToast();
  const [offset, setOffset] = useState(0); // 0 = today, -1 = yesterday
  const [editing, setEditing] = useState(null);
  const date = addDays(today, offset);
  // First-run setup stays open until the user is done picking starters.
  const [setup, setSetup] = useState(() => store.habits.every((h) => h.archived));
  const { weekStart, gamification } = store.settings;

  const habits = useMemo(() => activeHabits(store.habits), [store.habits]);
  // Every active habit can be logged for yesterday too (even one created today: you may have done it already).
  const planned = habits.filter((h) => isScheduledOn(h, date));
  const unplanned = habits.filter((h) => !isScheduledOn(h, date));
  const statsById = useMemo(
    () => Object.fromEntries(habits.map((h) => [h.id, computeStats(h, today, { weekStart })])),
    [habits, today, weekStart]
  );
  const progress = useMemo(
    () => (gamification ? computeProgress(store.habits, today, { weekStart }) : null),
    [gamification, store.habits, today, weekStart]
  );
  const stack = useMemo(() => stackedDays(store.habits, today), [store.habits, today]);
  const doneCount = planned.filter((h) => isDoneOn(h, date)).length;
  const dayName = offset === 0 ? 'today' : 'yesterday';

  const tap = async (habit) => {
    const { prev, next } = await store.tap(habit.id, date);
    const nowDone = isDoneOn(next, date);
    const msg = habit.kind === 'count'
      ? `${habit.name}: ${describeProgress(next, date)}${nowDone && !isDoneOn(prev, date) ? ', goal reached.' : '.'}`
      : `${habit.name} ${nowDone ? 'done' : 'unmarked'}${offset ? ' for yesterday' : ''}.`;
    toast(msg, { label: 'Undo', onClick: () => store.restore(prev) });
  };

  const saveEntry = async (value, note) => {
    const h = editing;
    setEditing(null);
    const { prev } = await store.setEntry(h.id, date, value, note);
    toast(`${h.name} saved for ${dayName}.`, { label: 'Undo', onClick: () => store.restore(prev) });
  };

  // Keyboard shortcuts (ignored while typing or while a dialog is open).
  const tapRef = useRef(tap);
  tapRef.current = tap;
  const plannedRef = useRef(planned);
  plannedRef.current = planned;
  const showBoard = !(setup || habits.length === 0);
  useEffect(() => {
    if (!showBoard) return undefined;
    const onKey = (e) => {
      if (document.querySelector('dialog[open]')) return;
      const action = todayShortcut(e);
      if (!action) return;
      if (action.type === 'day') { e.preventDefault(); setOffset(action.offset); return; }
      const h = plannedRef.current[action.index];
      if (h) { e.preventDefault(); tapRef.current(h); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showBoard]);

  if (!showBoard) {
    return (
      <section className="welcome" aria-labelledby="welcome-h">
        <div className="welcome-head">
          <h1 id="welcome-h" className="tape tape-pink">Stack good days</h1>
          <p className="lede">
            Tap a habit once to log it. Every day you finish them all adds a slab to your stack, and freeze days keep one slip
            from knocking it over.
          </p>
        </div>
        <h2 className="sheet-title">Pick a few to start with</h2>
        <p className="muted">You can change the goal, days and reminder of each one later.</p>
        <StarterList />
        <div className="btn-row welcome-actions">
          {habits.length > 0 && (
            <button type="button" className="btn btn-primary" onClick={() => setSetup(false)}>
              Start tracking {habits.length} habit{habits.length === 1 ? '' : 's'}
              <Icon name="right" size={18} />
            </button>
          )}
          <a className={habits.length ? 'btn' : 'btn btn-primary'} href="#/new">
            <Icon name="plus" size={18} /> Make your own habit
          </a>
        </div>
        <p className="hint">More ideas stay under Habits.</p>
      </section>
    );
  }

  return (
    <section className="today" aria-labelledby="today-h">
      <div className="today-head">
        <div className="today-title">
          <h1 id="today-h" className="tape tape-pink">{offset === 0 ? 'Today' : 'Yesterday'}</h1>
          <DateStamp date={date} />
        </div>
        <div className="segmented" role="group" aria-label="Day to log">
          <button type="button" aria-pressed={offset === -1} onClick={() => setOffset(-1)}>Yesterday</button>
          <button type="button" aria-pressed={offset === 0} onClick={() => setOffset(0)}>Today</button>
        </div>
      </div>

      <div className="today-grid">
        <div className="today-main">
          <div className="day-summary">
            <div className="day-stamps" aria-hidden="true">
              {planned.map((h) => <StampCell key={h.id} state={isDoneOn(h, date) ? 'done' : 'pending'} fill={isDoneOn(h, date) ? 1 : 0} className="stamp-lg" />)}
            </div>
            <label htmlFor="day-progress" className="day-count">
              <strong>{doneCount} of {planned.length}</strong> planned habit{planned.length === 1 ? '' : 's'} done
            </label>
            <progress id="day-progress" className="visually-hidden" max={planned.length || 1} value={doneCount} />
            {progress && (
              <a className="level-chip" href="#/stats">Level {progress.level} · {progress.xp} XP</a>
            )}
          </div>
          <p className="board-hint">
            Tap to log. Hold, or use the pencil, for an exact amount or a note.
            <span className="kbd-hint"> Keys <kbd>1</kbd>–<kbd>9</kbd> log a habit, <kbd>Y</kbd> and <kbd>T</kbd> switch days.</span>
          </p>

          {planned.length > 0 ? (
            <ul className="tiles" aria-label={`Habits planned for ${dayName}`}>
              {planned.map((h, i) => (
                <HabitTile key={h.id} habit={h} date={date} today={today} stats={statsById[h.id]} shortcut={i < 9 ? i + 1 : null}
                  onTap={() => tap(h)} onDetails={() => setEditing(h)} />
              ))}
            </ul>
          ) : (
            <div className="empty empty-rest">
              <p className="rest-stamp" aria-hidden="true">Rest day</p>
              <p>Nothing is planned for {dayName}. Your streaks are safe.</p>
            </div>
          )}

          {unplanned.length > 0 && (
            <details className="group fold">
              <summary>Not planned {dayName} ({unplanned.length}): log anyway</summary>
              <ul className="tiles tiles-quiet">
                {unplanned.map((h) => (
                  <HabitTile key={h.id} habit={h} date={date} today={today} stats={statsById[h.id]} onTap={() => tap(h)} onDetails={() => setEditing(h)} />
                ))}
              </ul>
            </details>
          )}
        </div>

        <aside className="today-side" aria-label="Your stack">
          <DayStack stack={stack} viewingToday={offset === 0} />
          <details className="fold fold-help">
            <summary>How streaks and freezes work</summary>
            <p>
              Each habit keeps its own streak of planned days (or weeks, for “times per week” habits). Every 7 in a row earns a
              freeze, and you can bank 3. If you miss a day, a banked freeze covers it so the streak survives.
            </p>
          </details>
        </aside>
      </div>

      {editing && <EntryDialog habit={editing} date={date} onSave={saveEntry} onClose={() => setEditing(null)} />}
    </section>
  );
}
