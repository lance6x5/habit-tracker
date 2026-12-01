/**
 * Overview: overall year heatmap, per-habit streak table and (optional)
 * levels & badges.
 */
import { useCallback, useMemo, useState } from 'react';
import { useHabits } from '../hooks.js';
import { addDays, formatLongDate, parseISODate } from '../lib/dates.js';
import { activeHabits } from '../lib/habits.js';
import { computeStats, overallDay, startDay } from '../lib/streaks.js';
import { computeProgress } from '../lib/gamify.js';
import Heatmap from '../components/Heatmap.jsx';
import { pct } from './HabitDetail.jsx';

const OVERALL_LEGEND = [
  { state: 'missed', fill: 0, text: 'None done' },
  { state: 'partial', fill: 0.5, text: 'Some done' },
  { state: 'done', fill: 1, text: 'All done' },
  { state: 'rest', fill: 0, text: 'Nothing planned' }
];

export default function Stats({ today }) {
  const store = useHabits();
  const { weekStart, gamification } = store.settings;
  const [range, setRange] = useState('recent');
  const habits = useMemo(() => activeHabits(store.habits), [store.habits]);
  const earliest = habits.reduce((m, h) => (startDay(h, today) < m ? startDay(h, today) : m), today);

  const cellInfo = useCallback((d) => {
    if (d > today) return { state: 'future', fill: 0, label: `${formatLongDate(d)}: upcoming` };
    const { due, done } = overallDay(habits, d, today);
    if (due === 0) return { state: 'rest', fill: 0, label: `${formatLongDate(d)}: nothing planned` };
    const state = done === 0 ? (d === today ? 'pending' : 'missed') : done >= due ? 'done' : 'partial';
    return { state, fill: done / due, label: `${formatLongDate(d)}: ${done} of ${due} habit${due === 1 ? '' : 's'} done` };
  }, [habits, today]);

  const progress = useMemo(() => (gamification ? computeProgress(store.habits, today, { weekStart }) : null), [gamification, store.habits, today, weekStart]);

  if (habits.length === 0) {
    return (
      <section>
        <h1>Stats</h1>
        <p className="empty">Add a habit on <a href="#/">Today</a> to start building your stack.</p>
      </section>
    );
  }

  const years = [];
  for (let y = parseISODate(today).y; y >= parseISODate(earliest).y; y--) years.push(y);
  const [start, end] = range === 'recent' ? [addDays(today, -364), today] : [`${range}-01-01`, `${range}-12-31`];

  return (
    <section aria-labelledby="stats-h">
      <h1 id="stats-h">Stats</h1>

      {progress && (
        <section aria-labelledby="lvl-h" className="group panel">
          <h2 id="lvl-h">Level {progress.level}</h2>
          <p>
            <strong>{progress.xp} XP</strong> · {progress.next - progress.xp} XP to level {progress.level + 1}
            <span className="muted small"> (10 XP per check-in, 50 XP per 7-in-a-row milestone)</span>
          </p>
          <progress className="xp-bar" max="1" value={progress.progress} aria-label={`Progress to level ${progress.level + 1}`} />
          <h3 className="badges-h">Badges</h3>
          <ul className="badges">
            {progress.badges.map((b) => (
              <li key={b.id} className={b.earned ? 'badge-earned' : 'badge-locked'}>
                <span className="badge-icon" aria-hidden="true">{b.earned ? b.icon : '🔒'}</span>
                <span>
                  <strong>{b.name}</strong>
                  <span className="visually-hidden">{b.earned ? ' (earned)' : ' (not earned yet)'}</span>
                  <span className="small muted block">{b.desc}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="hint">Not your thing? Turn levels and badges off in Settings.</p>
        </section>
      )}

      <section aria-labelledby="all-hm-h" className="group panel">
        <div className="title-row">
          <h2 id="all-hm-h">All habits</h2>
          <label className="inline-fields">
            <span>Show</span>
            <select value={range} onChange={(e) => setRange(e.target.value)}>
              <option value="recent">Last 12 months</option>
              {years.map((y) => <option key={y} value={String(y)}>{y}</option>)}
            </select>
          </label>
        </div>
        <Heatmap
          id="hm-all"
          start={start}
          end={end}
          today={today}
          weekStart={weekStart}
          cellInfo={cellInfo}
          legend={OVERALL_LEGEND}
          label={`All habits: ${range === 'recent' ? 'last 12 months' : range}`}
        />
      </section>

      <section aria-labelledby="per-h" className="group">
        <h2 id="per-h">Streaks</h2>
        <div className="table-wrap">
          <table className="stats-table">
            <thead>
              <tr>
                <th scope="col">Habit</th>
                <th scope="col">Current</th>
                <th scope="col">Best</th>
                <th scope="col">Freezes</th>
                <th scope="col">Recent</th>
                <th scope="col">All time</th>
              </tr>
            </thead>
            <tbody>
              {habits.map((h) => {
                const s = computeStats(h, today, { weekStart });
                const u = s.unit === 'week' ? 'wk' : 'd';
                return (
                  <tr key={h.id}>
                    <th scope="row"><a href={`#/habit/${h.id}`}>{h.icon && <span aria-hidden="true">{h.icon} </span>}{h.name}</a></th>
                    <td>{s.current} {u}</td>
                    <td>{s.best} {u}</td>
                    <td>{s.freezes}</td>
                    <td>{pct(s.rateRecent)}</td>
                    <td>{pct(s.rateAll)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="hint">“Recent” is the last 30 days for daily habits and the last 4 weeks for weekly ones.</p>
      </section>
    </section>
  );
}
