/**
 * Home screen: today's habits as big one-tap tiles.
 * A "Yesterday" switch makes it easy to catch up when you forgot to log.
 */
import { useMemo, useState } from 'react';
import { useHabits } from '../hooks.js';
import { addDays, formatLongDate } from '../lib/dates.js';
import { activeHabits, describeProgress, isDoneOn, isScheduledOn, STARTERS, describeSchedule, describeTarget } from '../lib/habits.js';
import { computeStats } from '../lib/streaks.js';
import { computeProgress } from '../lib/gamify.js';
import HabitTile from '../components/HabitTile.jsx';
import EntryDialog from '../components/EntryDialog.jsx';
import { useToast } from '../components/Toast.jsx';

export default function Today({ today }) {
  const store = useHabits();
  const toast = useToast();
  const [offset, setOffset] = useState(0); // 0 = today, -1 = yesterday
  const [editing, setEditing] = useState(null);
  const date = addDays(today, offset);
  const { weekStart, gamification } = store.settings;

  const habits = useMemo(() => activeHabits(store.habits), [store.habits]);
  const visible = habits.filter((h) => (h.createdAt <= date || Object.keys(h.log).some((d) => d <= date)) || offset === 0);
  const planned = visible.filter((h) => isScheduledOn(h, date));
  const unplanned = visible.filter((h) => !isScheduledOn(h, date));
  const statsById = useMemo(
    () => Object.fromEntries(habits.map((h) => [h.id, computeStats(h, today, { weekStart })])),
    [habits, today, weekStart]
  );
  const progress = useMemo(
    () => (gamification ? computeProgress(store.habits, today, { weekStart }) : null),
    [gamification, store.habits, today, weekStart]
  );
  const doneCount = planned.filter((h) => isDoneOn(h, date)).length;

  const tap = async (habit) => {
    const { prev, next } = await store.tap(habit.id, date);
    const nowDone = isDoneOn(next, date);
    const msg = habit.kind === 'count'
      ? `${habit.name}: ${describeProgress(next, date)}${nowDone && !isDoneOn(prev, date) ? ' — goal reached!' : ''}`
      : `${habit.name} ${nowDone ? 'done' : 'unmarked'}${offset ? ' for yesterday' : ''}.`;
    toast(msg, { label: 'Undo', onClick: () => store.restore(prev) });
  };

  const saveEntry = async (value, note) => {
    const h = editing;
    setEditing(null);
    const { prev } = await store.setEntry(h.id, date, value, note);
    toast(`${h.name} saved for ${offset ? 'yesterday' : 'today'}.`, { label: 'Undo', onClick: () => store.restore(prev) });
  };

  const addStarter = async (s) => {
    await store.add({ icon: '', unit: '', target: 1, reminder: '', ...s });
    toast(`Added “${s.name}”.`);
  };

  if (habits.length === 0) {
    return (
      <section aria-labelledby="welcome-h">
        <h1 id="welcome-h">Stack good days</h1>
        <p>Daystack makes habits stick with <strong>one-tap logging</strong>, streaks with freeze days, and a year of progress at a glance.</p>
        <p>Pick a starter habit (you can edit it later) or create your own.</p>
        <ul className="starter-list">
          {STARTERS.map((s) => (
            <li key={s.name}>
              <span><span aria-hidden="true">{s.icon} </span><strong>{s.name}</strong> <span className="muted">· {describeTarget(s)} · {describeSchedule(s.schedule)}</span></span>
              <button type="button" className="btn btn-small" onClick={() => addStarter(s)} aria-label={`Add ${s.name}`}>+ Add</button>
            </li>
          ))}
        </ul>
        <p><a className="btn btn-primary" href="#/new">Create your own habit</a></p>
      </section>
    );
  }

  return (
    <section aria-labelledby="today-h">
      <div className="title-row">
        <div>
          <h1 id="today-h">{offset === 0 ? 'Today' : 'Yesterday'}</h1>
          <p className="muted date-line">{formatLongDate(date)}</p>
        </div>
        <div className="segmented" role="group" aria-label="Day to log">
          <button type="button" aria-pressed={offset === -1} onClick={() => setOffset(-1)}>Yesterday</button>
          <button type="button" aria-pressed={offset === 0} onClick={() => setOffset(0)}>Today</button>
        </div>
      </div>

      <div className="day-summary">
        <label htmlFor="day-progress">
          <strong>{doneCount} of {planned.length}</strong> planned habits done
        </label>
        <progress id="day-progress" max={planned.length || 1} value={doneCount} />
        {progress && (
          <a className="level-chip" href="#/stats">
            Level {progress.level} · {progress.xp} XP
          </a>
        )}
      </div>

      {planned.length > 0 ? (
        <ul className="tiles" aria-label={`Habits planned for ${offset === 0 ? 'today' : 'yesterday'}`}>
          {planned.map((h) => (
            <HabitTile key={h.id} habit={h} date={date} stats={statsById[h.id]} onTap={() => tap(h)} onDetails={() => setEditing(h)} />
          ))}
        </ul>
      ) : (
        <p className="empty">Nothing planned for this day — enjoy the rest! 🌿</p>
      )}

      {unplanned.length > 0 && (
        <details className="group">
          <summary>Not planned {offset === 0 ? 'today' : 'yesterday'} ({unplanned.length}) — log anyway</summary>
          <ul className="tiles tiles-quiet">
            {unplanned.map((h) => (
              <HabitTile key={h.id} habit={h} date={date} stats={statsById[h.id]} onTap={() => tap(h)} onDetails={() => setEditing(h)} />
            ))}
          </ul>
        </details>
      )}

      <p className="hint">Tap a tile to log it. Long-press (or use ⋯) to enter an exact count, minutes or a note.</p>

      {editing && <EntryDialog habit={editing} date={date} onSave={saveEntry} onClose={() => setEditing(null)} />}
    </section>
  );
}
