/**
 * Weekly review: "You kept 5 of 7" per habit, with a day-by-day strip that
 * uses symbols as well as colour (✓ done, ◐ partly, ✕ missed, ❄ freeze, · rest).
 */
import { useHabits } from '../hooks.js';
import { addDays, formatLongDate, formatRange, isValidISODate, startOfWeek, WEEKDAYS, weekday } from '../lib/dates.js';
import { reviewWeek } from '../lib/streaks.js';
import { habitDayLabel } from './HabitDetail.jsx';

const SYMBOL = { done: '✓', partial: '◐', missed: '✕', frozen: '❄', pending: '…', rest: '·', before: '', future: '' };

function sentence(r) {
  if (r.habitsTotal === 0) return 'No habits were planned this week.';
  const base = `You kept ${r.kept} of ${r.planned} planned check-ins${r.isCurrent ? ' so far' : ''}`;
  const habits = r.habitsKept === r.habitsTotal
    ? r.isCurrent ? 'every habit is on track.' : `every habit hit its goal. 🎉`
    : `${r.habitsKept} of ${r.habitsTotal} habit${r.habitsTotal === 1 ? '' : 's'} fully kept.`;
  return `${base} — ${habits}`;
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
      <h1 id="review-h">Weekly review</h1>
      <nav className="week-nav" aria-label="Choose week">
        <a className="btn btn-small" href={`#/review/${prev}`}>← Previous<span className="visually-hidden"> week</span></a>
        <p className="week-label" aria-live="polite">
          <strong>{ws === current ? 'This week' : ws === addDays(current, -7) ? 'Last week' : 'Week of'}</strong>
          <span> {formatRange(ws, r.end)}</span>
        </p>
        {ws < current ? (
          <a className="btn btn-small" href={`#/review/${next}`}>Next<span className="visually-hidden"> week</span> →</a>
        ) : (
          <span className="btn btn-small btn-placeholder" aria-hidden="true">Next →</span>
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
                    <a href={`#/habit/${row.habit.id}`}>
                      {row.habit.icon && <span aria-hidden="true">{row.habit.icon} </span>}
                      {row.habit.name}
                    </a>
                  </th>
                  {row.days.map((d) => (
                    <td key={d.date} className={`rv rv-${d.state}`}>
                      <span aria-hidden="true">{SYMBOL[d.state]}</span>
                      <span className="visually-hidden">{habitDayLabel(row.habit, d.date, d.state)}</span>
                    </td>
                  ))}
                  <td className="rv-kept">
                    <strong>{row.kept} of {row.planned}</strong>
                    {row.frozenWeek && <span className="small"> ❄ frozen</span>}
                    {row.onTrack && <span className="visually-hidden"> — goal met</span>}
                    {row.onTrack && <span aria-hidden="true"> ✓</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="hint">✓ done · ◐ partly done · ✕ missed · ❄ covered by a freeze · · not planned · … not logged yet</p>
      {r.best && r.rows.length > 1 && r.best.kept > 0 && (
        <p>Strongest habit this week: <strong>{r.best.habit.name}</strong> ({r.best.kept} of {r.best.planned}).</p>
      )}
    </section>
  );
}
