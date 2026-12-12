/**
 * Big one-tap sticker for a habit on the Today board.
 * - Tap / click / Enter: one-tap log (toggle, or +1 for counts).
 * - Long-press (~0.5 s) or right-click: open the detailed entry dialog.
 * - The pencil button next to it opens the same dialog (keyboard & screen readers).
 * - A number key (1–9, shown on the tile) logs it from the keyboard.
 */
import { useEffect, useRef, useState } from 'react';
import { describeProgress, isDoneOn, progressOn, targetOf, valueOn } from '../lib/habits.js';
import Icon from './Icon.jsx';
import { Sticker, WeekStrip } from './Stamps.jsx';

const LONG_PRESS_MS = 500;
const MOVE_TOLERANCE = 10;

function actionHint(habit, date) {
  if (habit.kind === 'count') return `Tap to add 1${habit.unit ? ` ${habit.unit.replace(/s$/, '')}` : ''}`;
  return isDoneOn(habit, date) ? 'Tap to undo' : 'Tap to mark done';
}

export default function HabitTile({ habit, date, today, stats, shortcut, onTap, onDetails }) {
  const timer = useRef(null);
  const suppressClick = useRef(false);
  const origin = useRef(null);
  const done = isDoneOn(habit, date);
  const progress = progressOn(habit, date);
  // Stamp only when the habit becomes done while you watch, never on page load.
  const prev = useRef({ date, done });
  const [stampNow, setStampNow] = useState(false);
  useEffect(() => {
    const p = prev.current;
    setStampNow(p.date === date && !p.done && done);
    prev.current = { date, done };
  }, [date, done]);

  const clear = () => {
    clearTimeout(timer.current);
    timer.current = null;
  };
  const openDetails = () => {
    clear();
    suppressClick.current = true;
    onDetails();
  };

  const onPointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    suppressClick.current = false;
    origin.current = { x: e.clientX, y: e.clientY };
    clear();
    timer.current = setTimeout(openDetails, LONG_PRESS_MS);
  };
  const onPointerMove = (e) => {
    if (!timer.current || !origin.current) return;
    if (Math.abs(e.clientX - origin.current.x) > MOVE_TOLERANCE || Math.abs(e.clientY - origin.current.y) > MOVE_TOLERANCE) clear();
  };
  const onClick = () => {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    onTap();
  };

  const streakUnit = stats.unit === 'week' ? 'week' : 'day';
  const weekly = habit.schedule.type === 'weekly';
  const hintId = `tile-hint-${habit.id}`;
  const over = habit.kind !== 'check' && valueOn(habit, date) > targetOf(habit);

  return (
    <li
      className={`tile${done ? ' tile-done' : ''}${progress > 0 && !done ? ' tile-partial' : ''}${stampNow ? ' tile-stamp-now' : ''}`}
      style={{ '--progress': progress }}
    >
      <button
        type="button"
        className="tile-main"
        aria-pressed={habit.kind === 'count' ? undefined : done}
        aria-describedby={hintId}
        aria-keyshortcuts={shortcut ? String(shortcut) : undefined}
        onClick={onClick}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={clear}
        onPointerLeave={clear}
        onPointerCancel={clear}
        onContextMenu={(e) => { e.preventDefault(); if (!suppressClick.current) openDetails(); }}
      >
        <span className="tile-ink" aria-hidden="true" />
        <span className="tile-top">
          <Sticker habit={habit} />
          {shortcut && <kbd className="tile-key" aria-hidden="true">{shortcut}</kbd>}
        </span>
        <span className="tile-name">{habit.name}</span>
        <span className="tile-progress">
          {describeProgress(habit, date)}
          {over && ' · over goal'}
          {weekly && <span className="tile-week"> · {stats.thisWeek} of {habit.schedule.times} this week</span>}
        </span>
        <WeekStrip habit={habit} date={date} today={today} stats={stats} />
        <span className="tile-meta">
          <span className={stats.current > 0 ? 'meta-on' : 'meta-off'}>
            <Icon name="stack" size={16} />
            {stats.current > 0 ? `${stats.current}-${streakUnit} streak` : 'No streak yet'}
          </span>
          {stats.freezes > 0 && (
            <span>
              <Icon name="freeze" size={16} />
              {stats.freezes} freeze{stats.freezes === 1 ? '' : 's'}
            </span>
          )}
        </span>
        {done && (
          <span className="tile-stamp" aria-hidden="true">
            <svg viewBox="0 0 64 64" width="64" height="64">
              <g className="stamp-plate stamp-plate-a"><circle cx="32" cy="32" r="27" /><path d="m19 33 9 9 18-19" /></g>
              <g className="stamp-plate stamp-plate-b"><circle cx="32" cy="32" r="27" /><path d="m19 33 9 9 18-19" /></g>
            </svg>
          </span>
        )}
        <span id={hintId} className="visually-hidden">
          {actionHint(habit, date)}. Long-press for amount and notes.{shortcut ? ` Shortcut: ${shortcut}.` : ''}
        </span>
      </button>
      <button type="button" className="tile-more" onClick={onDetails} aria-label={`Amount or note for ${habit.name}`} title="Amount or note">
        <Icon name="pencil" size={18} />
      </button>
    </li>
  );
}
