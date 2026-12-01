/**
 * Big one-tap tile for a habit on the Today board.
 * - Tap / click / Enter: one-tap log (toggle, or +1 for counts).
 * - Long-press (~0.5 s) or right-click: open the detailed entry dialog.
 * - The "…" button next to it opens the same dialog (keyboard & screen readers).
 */
import { useRef } from 'react';
import { describeProgress, isDoneOn, progressOn, targetOf, valueOn } from '../lib/habits.js';

const LONG_PRESS_MS = 500;
const MOVE_TOLERANCE = 10;

function actionHint(habit, date) {
  if (habit.kind === 'count') return `Tap to add 1${habit.unit ? ` ${habit.unit.replace(/s$/, '')}` : ''}`;
  return isDoneOn(habit, date) ? 'Tap to undo' : 'Tap to mark done';
}

export default function HabitTile({ habit, date, stats, onTap, onDetails }) {
  const timer = useRef(null);
  const suppressClick = useRef(false);
  const origin = useRef(null);
  const done = isDoneOn(habit, date);
  const progress = progressOn(habit, date);

  const clear = () => {
    clearTimeout(timer.current);
    timer.current = null;
  };
  const openDetails = () => {
    clear();
    suppressClick.current = true;
    try { navigator.vibrate?.(10); } catch { /* not supported */ }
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

  return (
    <li className={`tile${done ? ' tile-done' : ''}${progress > 0 && !done ? ' tile-partial' : ''}`} style={{ '--progress': progress }}>
      <button
        type="button"
        className="tile-main"
        aria-pressed={habit.kind === 'count' ? undefined : done}
        aria-describedby={hintId}
        onClick={onClick}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={clear}
        onPointerLeave={clear}
        onPointerCancel={clear}
        onContextMenu={(e) => { e.preventDefault(); if (!suppressClick.current) openDetails(); }}
      >
        <span className="tile-icon" aria-hidden="true">{habit.icon || (done ? '✓' : '○')}</span>
        <span className="tile-name">{habit.name}</span>
        <span className="tile-progress">
          {done && <span aria-hidden="true">✓ </span>}
          {describeProgress(habit, date)}
          {habit.kind !== 'check' && valueOn(habit, date) > targetOf(habit) && ' — over goal!'}
        </span>
        <span className="tile-meta">
          {weekly && <span>{stats.thisWeek} / {habit.schedule.times} this week</span>}
          {stats.current > 0 && (
            <span>
              <span aria-hidden="true">🔥</span> {stats.current}-{streakUnit} streak
            </span>
          )}
          {stats.freezes > 0 && (
            <span>
              <span aria-hidden="true">❄</span> {stats.freezes} freeze{stats.freezes === 1 ? '' : 's'}
            </span>
          )}
        </span>
        <span className="tile-bar" aria-hidden="true"><span /></span>
        <span id={hintId} className="visually-hidden">{actionHint(habit, date)}. Long-press for count and notes.</span>
      </button>
      <button type="button" className="tile-more" onClick={onDetails} aria-label={`Log details or a note for ${habit.name}`}>
        <span aria-hidden="true">⋯</span>
      </button>
    </li>
  );
}
