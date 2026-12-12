/**
 * Create / edit a habit: name, icon, type (yes/no, count, timed), schedule
 * (daily, specific weekdays, N times per week) and an optional reminder time.
 */
import { useRef, useState } from 'react';
import { navigate, useHabits } from '../hooks.js';
import { orderedWeekdays, WEEKDAY_NAMES, WEEKDAYS } from '../lib/dates.js';
import { validateHabitInput } from '../lib/habits.js';
import ConfirmButton from '../components/ConfirmButton.jsx';
import { useToast } from '../components/Toast.jsx';
import Icon from '../components/Icon.jsx';
import { Sticker } from '../components/Stamps.jsx';

const KIND_LABELS = { check: 'Yes / no', count: 'Count (e.g. 8 glasses)', timed: 'Timed (minutes)' };

function initialState(h) {
  if (!h) {
    return { name: '', icon: '', kind: 'check', target: '8', unit: '', scheduleType: 'daily', days: [1, 2, 3, 4, 5], times: '3', reminder: '' };
  }
  return {
    name: h.name,
    icon: h.icon || '',
    kind: h.kind,
    target: String(h.kind === 'check' ? 8 : h.target),
    unit: h.unit || '',
    scheduleType: h.schedule.type,
    days: h.schedule.type === 'weekdays' ? h.schedule.days : [1, 2, 3, 4, 5],
    times: String(h.schedule.type === 'weekly' ? h.schedule.times : 3),
    reminder: h.reminder || ''
  };
}

export default function HabitForm({ id }) {
  const store = useHabits();
  const toast = useToast();
  const existing = id ? store.find(id) : null;
  const [f, setF] = useState(() => initialState(existing));
  const [errors, setErrors] = useState({});
  const nameRef = useRef(null);

  if (id && !existing) {
    return (
      <section>
        <h1 className="tape tape-pink">Habit not found</h1>
        <p>It may have been deleted. <a href="#/habits">Back to habits</a></p>
      </section>
    );
  }

  const set = (key) => (e) => setF((prev) => ({ ...prev, [key]: e.target.value }));
  const toggleDay = (d) => setF((prev) => ({ ...prev, days: prev.days.includes(d) ? prev.days.filter((x) => x !== d) : [...prev.days, d] }));

  const submit = async (e) => {
    e.preventDefault();
    const schedule = f.scheduleType === 'weekdays' ? { type: 'weekdays', days: f.days }
      : f.scheduleType === 'weekly' ? { type: 'weekly', times: f.times } : { type: 'daily' };
    const { errors: errs, value } = validateHabitInput({ ...f, schedule });
    setErrors(errs);
    if (Object.keys(errs).length) {
      const first = document.querySelector('[aria-invalid="true"]');
      (first || nameRef.current)?.focus();
      return;
    }
    if (existing) {
      await store.update(existing.id, value);
      toast(`Saved “${value.name}”.`);
      navigate(`habit/${existing.id}`);
    } else {
      const h = await store.add(value);
      toast(`Added “${h.name}”.`);
      navigate('');
    }
  };

  const weekOrder = orderedWeekdays(store.settings.weekStart);

  return (
    <section aria-labelledby="form-h">
      <h1 id="form-h" className="tape tape-pink">{existing ? `Edit “${existing.name}”` : 'New habit'}</h1>
      <form className="form" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="h-name">Name</label>
          <input id="h-name" ref={nameRef} value={f.name} onChange={set('name')} maxLength={80} autoComplete="off"
            aria-invalid={errors.name ? 'true' : undefined} aria-describedby={errors.name ? 'h-name-err' : undefined} required />
          {errors.name && <p id="h-name-err" className="field-error">{errors.name}</p>}
        </div>

        <div className="field">
          <label htmlFor="h-icon">Sticker (optional)</label>
          <div className="sticker-field">
            <Sticker habit={{ id: existing?.id || f.name, name: f.name || '?', icon: f.icon }} />
            <input id="h-icon" className="input-short" value={f.icon} onChange={set('icon')} maxLength={8} autoComplete="off" aria-describedby="h-icon-hint" />
          </div>
          <p id="h-icon-hint" className="hint">An emoji or up to two letters. Leave it empty to use the habit’s initials.</p>
        </div>

        <fieldset className="field">
          <legend>Type</legend>
          <div className="radio-row">
            {Object.entries(KIND_LABELS).map(([k, label]) => (
              <label key={k}>
                <input type="radio" name="kind" value={k} checked={f.kind === k} onChange={set('kind')} /> {label}
              </label>
            ))}
          </div>
          {f.kind !== 'check' && (
            <div className="inline-fields">
              <label htmlFor="h-target">{f.kind === 'timed' ? 'Minutes per day' : 'Daily goal'}</label>
              <input id="h-target" className="input-short" type="number" inputMode="numeric" min="1" max="1440" value={f.target} onChange={set('target')}
                aria-invalid={errors.target ? 'true' : undefined} aria-describedby={errors.target ? 'h-target-err' : undefined} />
              {f.kind === 'count' && (
                <>
                  <label htmlFor="h-unit">Unit</label>
                  <input id="h-unit" className="input-mid" value={f.unit} onChange={set('unit')} maxLength={30} placeholder="glasses" autoComplete="off" />
                </>
              )}
            </div>
          )}
          {errors.target && <p id="h-target-err" className="field-error">{errors.target}</p>}
        </fieldset>

        <fieldset className="field">
          <legend>Schedule</legend>
          <div className="radio-row">
            <label><input type="radio" name="sched" value="daily" checked={f.scheduleType === 'daily'} onChange={set('scheduleType')} /> Every day</label>
            <label><input type="radio" name="sched" value="weekdays" checked={f.scheduleType === 'weekdays'} onChange={set('scheduleType')} /> Specific days</label>
            <label><input type="radio" name="sched" value="weekly" checked={f.scheduleType === 'weekly'} onChange={set('scheduleType')} /> Times per week</label>
          </div>
          {f.scheduleType === 'weekdays' && (
            <div className="day-picks" role="group" aria-label="Days of the week">
              {weekOrder.map((d) => (
                <label key={d} className="day-pick">
                  <input type="checkbox" checked={f.days.includes(d)} onChange={() => toggleDay(d)} aria-label={WEEKDAY_NAMES[d]}
                    aria-invalid={errors.schedule ? 'true' : undefined} />
                  <span aria-hidden="true"><Icon name="check" size={16} className="day-pick-check" />{WEEKDAYS[d]}</span>
                </label>
              ))}
            </div>
          )}
          {f.scheduleType === 'weekly' && (
            <div className="inline-fields">
              <label htmlFor="h-times">Times per week</label>
              <input id="h-times" className="input-short" type="number" min="1" max="7" value={f.times} onChange={set('times')}
                aria-invalid={errors.schedule ? 'true' : undefined} />
              <span className="hint">Any days you like; streaks count in weeks.</span>
            </div>
          )}
          {errors.schedule && <p className="field-error" role="alert">{errors.schedule}</p>}
        </fieldset>

        <div className="field">
          <label htmlFor="h-reminder">Reminder time (optional)</label>
          <input id="h-reminder" className="input-mid" type="time" value={f.reminder} onChange={set('reminder')} aria-describedby="h-reminder-hint" />
          <p id="h-reminder-hint" className="hint">
            Used for in-app notifications and the calendar (.ics) export. See Settings → Reminders for how reliable each is.
          </p>
        </div>

        <div className="btn-row">
          <button type="submit" className="btn btn-primary"><Icon name="check" size={18} /> {existing ? 'Save changes' : 'Add habit'}</button>
          <a className="btn" href={existing ? `#/habit/${existing.id}` : '#/'}>Cancel</a>
        </div>
      </form>

      {existing && (
        <section aria-labelledby="manage-h" className="group panel danger-zone">
          <h2 id="manage-h" className="tape tape-teal">Archive or delete</h2>
          <p>Archiving hides the habit from Today but keeps its history. Deleting removes it and its whole history.</p>
          <div className="btn-row">
            <button type="button" className="btn" onClick={async () => {
              await store.archive(existing.id, !existing.archived);
              toast(existing.archived ? `Restored “${existing.name}”.` : `Archived “${existing.name}”.`);
              navigate('habits');
            }}>
              {existing.archived ? 'Unarchive' : 'Archive'}
            </button>
            <ConfirmButton
              label="Delete habit"
              prompt={`Delete “${existing.name}” and all of its history? This can’t be undone.`}
              confirmLabel="Yes, delete"
              onConfirm={async () => {
                await store.remove(existing.id);
                toast(`Deleted “${existing.name}”.`);
                navigate('habits');
              }}
            />
          </div>
        </section>
      )}
    </section>
  );
}
