/**
 * One-tap starter habits. Starters that already exist (by name) show as added.
 */
import { useHabits } from '../hooks.js';
import { describeSchedule, describeTarget, STARTERS } from '../lib/habits.js';
import { useToast } from './Toast.jsx';

export default function StarterList() {
  const store = useHabits();
  const toast = useToast();
  const existing = new Set(store.habits.filter((h) => !h.archived).map((h) => h.name.toLowerCase()));

  const add = async (s) => {
    await store.add({ icon: '', unit: '', target: 1, reminder: '', ...s });
    toast(`Added “${s.name}”.`);
  };

  return (
    <ul className="starter-list">
      {STARTERS.map((s) => {
        const added = existing.has(s.name.toLowerCase());
        return (
          <li key={s.name}>
            <span>
              <span aria-hidden="true">{s.icon} </span>
              <strong>{s.name}</strong> <span className="muted">· {describeTarget(s)} · {describeSchedule(s.schedule)}</span>
            </span>
            {added ? (
              <span className="added" aria-label={`${s.name} added`}>✓ Added</span>
            ) : (
              <button type="button" className="btn btn-small" onClick={() => add(s)} aria-label={`Add ${s.name}`}>+ Add</button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
