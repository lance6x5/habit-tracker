/**
 * Weekly review: "You kept 5 of 7" per habit, with a day-by-day strip that
 * uses the same stamped squares as the heatmaps (shape as well as colour).
 */
import { useHabits } from '../hooks.js';
import { addDays, formatLongDate, formatRange, isValidISODate, startOfWeek, WEEKDAYS, weekday } from '../lib/dates.js';
import { reviewWeek } from '../lib/streaks.js';
import { habitDayLabel } from './HabitDetail.jsx';
import { progressOn } from '../lib/habits.js';
import Icon from '../components/Icon.jsx';
import { StampCell, Sticker } from '../components/Stamps.jsx';

const KEY = [
  { state: 'done', fill: 1, text: 'Done' },
  { state: 'partial', fill: 0.5, text: 'Partly done' },
  { state: 'missed', fill: 0, text: 'Missed' },
  { state: 'frozen', fill: 0, text: 'Covered by a freeze' },
  { state: 'rest', fill: 0, text: 'Not planned' },
  { state: 'pending', fill: 0, text: 'Not logged yet' }
];

function sentence(r) {
  if (r.habitsTotal === 0) return 'No habits were planned this week.';
  const base = `You kept ${r.kept} of ${r.planned} planned check-ins${r.isCurrent ? ' so far' : ''}`;
  const habits = r.habitsKept === r.habitsTotal
    ? r.isCurrent ? 'every habit is on track.' : 'every habit hit its goal. A clean week.'
    : `${r.habitsKept} of ${r.habitsTotal} habit${r.habitsTotal === 1 ? '' : 's'} fully kept.`;
  return `${base}: ${habits}`;
}

export default function Review({ ws: wsParam, today }) {
  const store = useHabits();
  const { weekStart } = store.settings;
  const current = startOfWeek(today, weekStart);
  const ws = wsParam && isValidISODate(wsParam) ? startOfWeek(wsParam, weekStart) : current;
  const r = reviewWeek(store.habits, ws, today, { weekStart });
  const prev = addDays(ws, -7);
  const next = addDays(ws, 7);

  return (
    <section aria-labelledby="review-h">
      <h1 id="review-h" className="tape tape-pink">Weekly review</h1>
      <nav className="week-nav" aria-label="Choose week">
        <a className="btn btn-small" href={`#/review/${prev}`}><Icon name="left" size={18} /> Previous<span className="visually-hidden"> week</span></a>
        <p className="week-label" aria-live="polite">
          <strong>{ws === current ? 'This week' : ws === addDays(current, -7) ? 'Last week' : 'Week of'}</strong>
          <span> {formatRange(ws, r.end)}</span>
        </p>
        {ws < current ? (
          <a className="btn btn-small" href={`#/review/${next}`}>Next<span className="visually-hidden"> week</span> <Icon name="right" size={18} /></a>
        ) : (
          <span className="btn btn-small btn-placeholder" aria-hidden="true">Next <Icon name="right" size={18} /></span>
        )}
      </nav>

      <p className="review-sentence">{sentence(r)}</p>
      {r.isCurrent && r.daysLeft > 0 && <p className="muted">{r.daysLeft} day{r.daysLeft === 1 ? '' : 's'} left this week.</p>}

      {r.rows.length > 0 && (
        <div className="table-wrap">
          <table className="review-table">
            <caption className="visually-hidden">Habits kept during {formatRange(ws, r.end)}</caption>
            <thead>
              <tr>
                <th scope="col">Habit</th>
                {r.rows[0].days.map((d) => (
                  <th scope="col" key={d.date}><abbr title={formatLongDate(d.date)}>{WEEKDAYS[weekday(d.date)]}</abbr></th>
                ))}
                <th scope="col">Kept</th>
              </tr>
            </thead>
            <tbody>
              {r.rows.map((row) => (
                <tr key={row.habit.id}>
                  <th scope="row">
                    <a href={`#/habit/${row.habit.id}`} className="row-habit">
                      <Sticker habit={row.habit} size="xs" />
                      {row.habit.name}
                    </a>
                  </th>
                  {row.days.map((d) => (
                    <td key={d.date} className={`rv rv-${d.state}`}>
                      <StampCell state={d.state} fill={d.state === 'done' ? 1 : d.state === 'partial' ? progressOn(row.habit, d.date) : 0} className="stamp-md" />
                      <span className="visually-hidden">{habitDayLabel(row.habit, d.date, d.state)}</span>
                    </td>
                  ))}
                  <td className="rv-kept">
                    <strong>{row.kept} of {row.planned}</strong>
                    {row.frozenWeek && <span className="kept-tag"><Icon name="freeze" size={14} /> frozen</span>}
                    {row.onTrack && <span className="kept-tag kept-ok"><Icon name="check" size={14} /> goal met</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ul className="hm-legend" aria-label="Key">
        {KEY.map((k) => <li key={k.state}><StampCell state={k.state} fill={k.fill} />{k.text}</li>)}
      </ul>
      {r.best && r.rows.length > 1 && r.best.kept > 0 && (
        <p className="strongest">Strongest habit this week: <strong>{r.best.habit.name}</strong> ({r.best.kept} of {r.best.planned}).</p>
      )}
    </section>
  );
}
