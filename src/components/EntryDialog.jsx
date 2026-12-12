/**
 * Modal for detailed logging: exact count/minutes and a note for one day.
 * Opened by long-press (or the "…" button) on a Today tile, or by choosing a
 * day in a habit's heatmap. Uses the native <dialog> for focus trapping and
 * Escape-to-close.
 */
import { useEffect, useRef, useState } from 'react';
import { formatLongDate } from '../lib/dates.js';
import { MAX_VALUE, targetOf, valueOn, entryOn } from '../lib/habits.js';
import Icon from './Icon.jsx';
import { Sticker } from './Stamps.jsx';

export default function EntryDialog({ habit, date, onSave, onClose }) {
  const ref = useRef(null);
  const target = targetOf(habit);
  const [value, setValue] = useState(() => valueOn(habit, date));
  const [note, setNote] = useState(() => entryOn(habit, date)?.note || '');

  useEffect(() => {
    const dlg = ref.current;
    if (dlg && !dlg.open) {
      if (typeof dlg.showModal === 'function') dlg.showModal();
      else dlg.setAttribute('open', '');
    }
  }, []);

  const clamp = (n) => Math.max(0, Math.min(MAX_VALUE, Math.round(Number(n) || 0)));
  const save = (e) => {
    e.preventDefault();
    onSave(clamp(value), note);
  };
  const unit = habit.kind === 'timed' ? 'minutes' : habit.unit || 'times';
  const titleId = `entry-title-${habit.id}`;

  return (
    <dialog ref={ref} className="dialog" aria-labelledby={titleId} onClose={onClose} onCancel={onClose}>
      <form method="dialog" onSubmit={save}>
        <div className="dialog-head">
          <Sticker habit={habit} />
          <div>
            <h2 id={titleId}>{habit.name}</h2>
            <p className="muted">{formatLongDate(date)}</p>
          </div>
        </div>

        {habit.kind === 'check' ? (
          <label className="check-row">
            <input type="checkbox" checked={value >= 1} onChange={(e) => setValue(e.target.checked ? 1 : 0)} />
            Done
          </label>
        ) : (
          <div className="field">
            <label htmlFor="entry-value">
              {habit.kind === 'timed' ? 'Minutes' : `Count${habit.unit ? ` (${habit.unit})` : ''}`}, goal {target}
            </label>
            <div className="stepper">
              <button type="button" className="btn" onClick={() => setValue((v) => clamp(v - 1))} aria-label={`One fewer ${unit}`}><Icon name="minus" size={20} /></button>
              <input
                id="entry-value"
                type="number"
                inputMode="numeric"
                min="0"
                max={MAX_VALUE}
                value={value}
                onChange={(e) => setValue(e.target.value === '' ? '' : clamp(e.target.value))}
              />
              <button type="button" className="btn" onClick={() => setValue((v) => clamp(Number(v) + 1))} aria-label={`One more ${unit}`}><Icon name="plus" size={20} /></button>
              <button type="button" className="btn btn-small" onClick={() => setValue(target)}>Set to goal</button>
            </div>
          </div>
        )}

        <div className="field">
          <label htmlFor="entry-note">Note (optional)</label>
          <textarea id="entry-note" rows="3" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>

        <div className="btn-row">
          <button type="submit" className="btn btn-primary">Save</button>
          <button type="button" className="btn" onClick={() => onSave(0, '')}>Clear day</button>
          <button type="button" className="btn" onClick={() => { ref.current?.close(); onClose(); }}>Cancel</button>
        </div>
      </form>
    </dialog>
  );
}
