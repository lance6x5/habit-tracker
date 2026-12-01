/**
 * All habits: reorder, open details, see archived ones.
 */
import { useHabits } from '../hooks.js';
import { activeHabits, describeSchedule, describeTarget } from '../lib/habits.js';
import { computeStats } from '../lib/streaks.js';
import StarterList from '../components/StarterList.jsx';

function Row({ habit, stats, index, count, onMove }) {
  return (
    <li className="habit-row">
      <div className="habit-row-main">
        <a href={`#/habit/${habit.id}`} className="habit-row-name">
          {habit.icon && <span aria-hidden="true">{habit.icon} </span>}
          {habit.name}
        </a>
        <span className="muted small">
          {describeTarget(habit)} · {describeSchedule(habit.schedule)}
          {habit.reminder && ` · ⏰ ${habit.reminder}`}
          {stats && stats.current > 0 && ` · 🔥 ${stats.current}`}
        </span>
      </div>
      {onMove && (
        <div className="btn-row tight">
          <button type="button" className="btn btn-small" disabled={index === 0} onClick={() => onMove(habit.id, -1)} aria-label={`Move ${habit.name} up`}>↑</button>
          <button type="button" className="btn btn-small" disabled={index === count - 1} onClick={() => onMove(habit.id, 1)} aria-label={`Move ${habit.name} down`}>↓</button>
        </div>
      )}
    </li>
  );
}

export default function Habits({ today }) {
  const store = useHabits();
  const active = activeHabits(store.habits);
  const archived = store.habits.filter((h) => h.archived);
  const weekStart = store.settings.weekStart;

  return (
    <section aria-labelledby="habits-h">
      <div className="title-row">
        <h1 id="habits-h">Habits <span className="count">({active.length})</span></h1>
        <a className="btn btn-primary" href="#/new">+ New habit</a>
      </div>
      {active.length === 0 ? (
        <p className="empty">No habits yet. <a href="#/new">Create one</a> or pick a starter on <a href="#/">Today</a>.</p>
      ) : (
        <ul className="habit-list">
          {active.map((h, i) => (
            <Row key={h.id} habit={h} index={i} count={active.length} stats={computeStats(h, today, { weekStart })} onMove={store.move} />
          ))}
        </ul>
      )}
      <details className="group">
        <summary>Starter ideas</summary>
        <StarterList />
      </details>
      {archived.length > 0 && (
        <section aria-labelledby="arch-h" className="group">
          <h2 id="arch-h">Archived <span className="count">({archived.length})</span></h2>
          <ul className="habit-list">
            {archived.map((h) => <Row key={h.id} habit={h} />)}
          </ul>
        </section>
      )}
    </section>
  );
}
