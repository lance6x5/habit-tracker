/**
 * Small printed pieces shared by the views: a habit's sticker, a stamped day
 * square and the seven-day stamp strip on the Today tiles.
 */
import { addDays, WEEKDAYS, weekday } from '../lib/dates.js';
import { progressOn, stickerInk, stickerText } from '../lib/habits.js';
import { dayState } from '../lib/streaks.js';

/** A habit's round sticker: its chosen icon or initials, printed in one riso ink. */
export function Sticker({ habit, size = 'md' }) {
  const text = stickerText(habit);
  const long = [...text].length > 2;
  return (
    <span className={`sticker sticker-${stickerInk(habit)} sticker-${size}${long ? ' sticker-long' : ''}`} aria-hidden="true">
      <span className="sticker-plate" />
      <span className="sticker-text">{text}</span>
    </span>
  );
}

/** One stamped day square. The state class sets the mark; --fill sets how full it is. */
export function StampCell({ state, fill = 0, today = false, className = '' }) {
  return (
    <span
      className={`hm-cell hm-${state}${today ? ' hm-today' : ''} ${className}`.trim()}
      style={{ '--fill': fill }}
      aria-hidden="true"
    />
  );
}

const STRIP_WORDS = { done: 'done', partial: 'partly done', missed: 'missed', frozen: 'freeze day', rest: 'not planned', pending: 'not logged yet', before: 'before start', future: 'upcoming' };

/** The last seven days up to `date` as stamped squares, with a text summary for screen readers. */
export function WeekStrip({ habit, date, today, stats }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(date, i - 6));
  const states = days.map((d) => dayState(habit, d, today, stats));
  const counts = {};
  for (const s of states) counts[s] = (counts[s] || 0) + 1;
  const summary = Object.entries(counts)
    .filter(([s]) => s !== 'before' && s !== 'future')
    .map(([s, n]) => `${n} ${STRIP_WORDS[s]}`)
    .join(', ');
  return (
    <span className="week-strip" role="img" aria-label={`Last 7 days: ${summary || 'not started yet'}`}>
      {days.map((d, i) => (
        <span className="week-day" key={d}>
          <StampCell state={states[i]} fill={states[i] === 'done' ? 1 : states[i] === 'partial' ? progressOn(habit, d) : 0} today={d === date} />
          <span className="week-letter">{WEEKDAYS[weekday(d)].slice(0, 1)}</span>
        </span>
      ))}
    </span>
  );
}
