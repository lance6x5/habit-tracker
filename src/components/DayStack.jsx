/**
 * "Stacked days": every day on which all planned habits were done adds a
 * printed slab to the pile. Shows the current run, the best run and today's
 * state, and lands a "Day stacked" stamp when today is completed.
 */
import { useEffect, useRef, useState } from 'react';

const MAX_SLABS = 12;

export default function DayStack({ stack, viewingToday }) {
  const { current, best, todayStacked, todayDue, todayDone } = stack;
  const prev = useRef(todayStacked);
  const [landed, setLanded] = useState(false);
  useEffect(() => {
    setLanded(!prev.current && todayStacked);
    prev.current = todayStacked;
  }, [todayStacked]);

  const shown = Math.min(current, MAX_SLABS);
  const left = todayDue - todayDone;
  let line;
  if (todayDue === 0) line = 'Nothing planned today, so the stack is safe.';
  else if (todayStacked) line = 'Today is stacked. See you tomorrow.';
  else line = `${left} more habit${left === 1 ? '' : 's'} to stack today.`;

  return (
    <section className={`day-stack${landed ? ' day-stack-landed' : ''}`} aria-labelledby="stack-h">
      <h2 id="stack-h" className="tape tape-teal">Stacked days</h2>
      <div className="stack-body">
        <div className="stack-pile" aria-hidden="true">
          {shown === 0 && <span className="slab slab-empty" />}
          {Array.from({ length: shown }, (_, i) => (
            <span key={i} className={`slab slab-${i % 2 ? 'teal' : 'pink'}${i === shown - 1 && landed ? ' slab-new' : ''}`} style={{ '--i': i }} />
          ))}
          {current > MAX_SLABS && <span className="slab-more">+{current - MAX_SLABS}</span>}
        </div>
        <div className="stack-text">
          <p className="stack-count">
            <span className="stack-num">{current}</span>
            <span className="stack-unit">day{current === 1 ? '' : 's'} in a row</span>
          </p>
          <p className="stack-best">Best run: {best} day{best === 1 ? '' : 's'}</p>
          {viewingToday && <p className="stack-line" aria-live="polite">{line}</p>}
        </div>
      </div>
      {todayStacked && (
        <p className="stack-stamp" aria-hidden="true"><span>Day</span><span>stacked</span></p>
      )}
      <p className="stack-help">
        A day stacks when every habit planned for it is done. Days with nothing planned never break the pile.
      </p>
    </section>
  );
}
