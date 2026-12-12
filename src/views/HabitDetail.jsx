/**
 * One habit: streak, best, freezes, completion rates, year heatmap (click or
 * press Enter on a day to edit it), recent notes and calendar export.
 */
import { useCallback, useMemo, useState } from 'react';
import { useHabits } from '../hooks.js';
import { addDays, formatDate, formatLongDate, parseISODate } from '../lib/dates.js';
import { describeSchedule, describeTarget, entryOn, progressOn, targetOf, valueOn } from '../lib/habits.js';
import { computeStats, dayState } from '../lib/streaks.js';
import { buildICS, icsFilename } from '../lib/ics.js';
import { downloadText } from '../lib/download.js';
import Heatmap from '../components/Heatmap.jsx';
import EntryDialog from '../components/EntryDialog.jsx';
import { useToast } from '../components/Toast.jsx';
import Icon from '../components/Icon.jsx';
import { Sticker } from '../components/Stamps.jsx';

const STATE_TEXT = {
  done: 'done',
  partial: 'partly done',
  missed: 'missed',
  frozen: 'missed, covered by a freeze day',
  pending: 'not logged yet',
  rest: 'not planned',
  before: 'before you started',
  future: 'upcoming'
};

export const pct = (r) => (r === null || r === undefined ? '—' : `${Math.round(r * 100)}%`);

/** Text for one day of one habit (used for screen readers and the hover/focus detail). */
export function habitDayLabel(habit, date, state) {
  const v = valueOn(habit, date);
  const t = targetOf(habit);
  let amount = '';
  if (habit.kind === 'count' && v > 0) amount = `${v} of ${t}${habit.unit ? ` ${habit.unit}` : ''}, `;
  if (habit.kind === 'timed' && v > 0) amount = `${v} of ${t} min, `;
  const note = entryOn(habit, date)?.note;
  return `${formatLongDate(date)}: ${amount}${STATE_TEXT[state]}${note ? `. Note: ${note}` : ''}`;
}

export default function HabitDetail({ id, today }) {
  const store = useHabits();
  const toast = useToast();
  const habit = store.find(id);
  const [range, setRange] = useState('recent');
  const [editDate, setEditDate] = useState(null);
  const { weekStart } = store.settings;

  const stats = useMemo(() => (habit ? computeStats(habit, today, { weekStart }) : null), [habit, today, weekStart]);
  const cellInfo = useCallback((d) => {
    const state = dayState(habit, d, today, stats);
    return { state, fill: state === 'done' ? 1 : state === 'partial' ? progressOn(habit, d) : 0, label: habitDayLabel(habit, d, state) };
  }, [habit, today, stats]);

  if (!habit) {
    return (
      <section>
        <h1 className="tape tape-pink">Habit not found</h1>
        <p>It may have been deleted. <a href="#/habits">Back to habits</a></p>
      </section>
    );
  }

  const firstYear = parseISODate(stats.start).y;
  const thisYear = parseISODate(today).y;
  const years = [];
  for (let y = thisYear; y >= firstYear; y--) years.push(y);
  const [start, end] = range === 'recent' ? [addDays(today, -364), today] : [`${range}-01-01`, `${range}-12-31`];

  const notes = Object.entries(habit.log)
    .filter(([, e]) => e.note)
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .slice(0, 10);

  const exportICS = () => {
    downloadText(icsFilename(habit.name), buildICS([habit], { from: today, weekStart }), 'text/calendar');
    toast('Calendar file downloaded.');
  };

  const saveEntry = async (value, note) => {
    const d = editDate;
    setEditDate(null);
    const { prev } = await store.setEntry(habit.id, d, value, note);
    toast(`Saved ${formatDate(d)}.`, { label: 'Undo', onClick: () => store.restore(prev) });
  };

  const unit = stats.unit === 'week' ? 'weeks' : 'days';

  return (
    <section aria-labelledby="detail-h">
      <p className="back-link"><a href="#/habits"><Icon name="left" size={18} /> All habits</a></p>
      <div className="title-row">
        <div className="detail-title">
          <Sticker habit={habit} size="lg" />
          <div>
          <h1 id="detail-h">
            {habit.name}
            {habit.archived && <span className="badge">Archived</span>}
          </h1>
          <p className="muted">
            {describeTarget(habit)} · {describeSchedule(habit.schedule)}
            {habit.reminder && ` · reminder ${habit.reminder}`} · since {formatDate(stats.start)}
          </p>
          </div>
        </div>
        <div className="btn-row">
          <a className="btn" href={`#/edit/${habit.id}`}><Icon name="pencil" size={18} /> Edit</a>
          <button type="button" className="btn" onClick={exportICS}><Icon name="calendar" size={18} /> Add to calendar</button>
        </div>
      </div>

      <div className="streak-row">
        <div className="streak-pile" aria-hidden="true">
          {Array.from({ length: Math.min(stats.current, 10) }, (_, i) => <span key={i} className={`slab slab-${i % 2 ? 'teal' : 'pink'}`} style={{ '--i': i }} />)}
          {stats.current === 0 && <span className="slab slab-empty" />}
        </div>
        <p className="streak-big">
          <span className="stack-num">{stats.current}</span>
          <span className="stack-unit">{stats.unit === 'week' ? 'week' : 'day'}{stats.current === 1 ? '' : 's'} in a row: current streak</span>
        </p>
      </div>
      <dl className="stat-grid">
        <div><dt>Best streak</dt><dd>{stats.best} <span className="small">{unit}</span></dd></div>
        <div><dt>Freezes banked</dt><dd>{stats.freezes} <span className="small">({stats.freezesUsed} used)</span></dd></div>
        <div><dt>{stats.recentLabel}</dt><dd>{pct(stats.rateRecent)}</dd></div>
        <div><dt>All time</dt><dd>{pct(stats.rateAll)}</dd></div>
        <div><dt>Total check-ins</dt><dd>{stats.totalDone}</dd></div>
      </dl>
      <p className="hint">
        Earn 1 freeze for every 7 {unit} in a row (bank up to 3). A banked freeze automatically covers a missed {stats.unit}, so your streak survives.
      </p>

      <section aria-labelledby="hm-h" className="group panel panel-sheet">
        <div className="title-row">
          <h2 id="hm-h" className="tape tape-teal">Year at a glance</h2>
          <label className="inline-fields">
            <span>Show</span>
            <select value={range} onChange={(e) => setRange(e.target.value)}>
              <option value="recent">Last 12 months</option>
              {years.map((y) => <option key={y} value={String(y)}>{y}</option>)}
            </select>
          </label>
        </div>
        <Heatmap
          id={`hm-${habit.id}`}
          start={start}
          end={end}
          today={today}
          weekStart={weekStart}
          cellInfo={cellInfo}
          onSelect={setEditDate}
          label={`${habit.name}: ${range === 'recent' ? 'last 12 months' : range}`}
        />
      </section>

      {notes.length > 0 && (
        <section aria-labelledby="notes-h" className="group">
          <h2 id="notes-h">Recent notes</h2>
          <ul className="notes">
            {notes.map(([d, e]) => (
              <li key={d}><time dateTime={d}>{formatLongDate(d)}</time><span>{e.note}</span></li>
            ))}
          </ul>
        </section>
      )}

      {editDate && <EntryDialog habit={habit} date={editDate} onSave={saveEntry} onClose={() => setEditDate(null)} />}
    </section>
  );
}
