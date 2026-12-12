/**
 * All habits: reorder, open details, see archived ones.
 */
import { useHabits } from '../hooks.js';
import { activeHabits, describeSchedule, describeTarget } from '../lib/habits.js';
import { computeStats } from '../lib/streaks.js';
import StarterList from '../components/StarterList.jsx';
import Icon from '../components/Icon.jsx';
import { Sticker } from '../components/Stamps.jsx';

function Row({ habit, stats, index, count, onMove }) {
  return (
    <li className="habit-row">
      <Sticker habit={habit} size="sm" />
      <div className="habit-row-main">
        <a href={`#/habit/${habit.id}`} className="habit-row-name">{habit.name}</a>
        <span className="habit-row-meta muted small">
          <span>{describeTarget(habit)} · {describeSchedule(habit.schedule)}</span>
          {habit.reminder && <span><Icon name="clock" size={15} /> <span className="visually-hidden">Reminder </span>{habit.reminder}</span>}
          {stats && stats.current > 0 && (
            <span><Icon name="stack" size={15} /> {stats.current}-{stats.unit === 'week' ? 'week' : 'day'} streak</span>
          )}
        </span>
      </div>
      {onMove && (
        <div className="btn-row tight">
          <button type="button" className="btn btn-small" disabled={index === 0} onClick={() => onMove(habit.id, -1)} aria-label={`Move ${habit.name} up`}><Icon name="up" size={18} /></button>
          <button type="button" className="btn btn-small" disabled={index === count - 1} onClick={() => onMove(habit.id, 1)} aria-label={`Move ${habit.name} down`}><Icon name="down" size={18} /></button>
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
        <h1 id="habits-h" className="tape tape-pink">Habits <span className="count">({active.length})</span></h1>
        <a className="btn btn-primary" href="#/new"><Icon name="plus" size={18} /> New habit</a>
      </div>
      {active.length === 0 ? (
        <p className="empty">No habits yet. <a href="#/new">Make one</a> or pick a starter below.</p>
      ) : (
        <ul className="habit-list">
          {active.map((h, i) => (
            <Row key={h.id} habit={h} index={i} count={active.length} stats={computeStats(h, today, { weekStart })} onMove={store.move} />
          ))}
        </ul>
      )}
      <details className="group fold" open={active.length === 0}>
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
