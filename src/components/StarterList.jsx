/**
 * One-tap starter habits, laid out as a sheet of stickers.
 * Starters that already exist (by name) show as added.
 */
import { useHabits } from '../hooks.js';
import { describeSchedule, describeTarget, STARTERS } from '../lib/habits.js';
import Icon from './Icon.jsx';
import { Sticker } from './Stamps.jsx';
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
          <li key={s.name} className={added ? 'starter starter-added' : 'starter'}>
            <Sticker habit={{ ...s, id: s.name }} size="sm" />
            <span className="starter-text">
              <strong>{s.name}</strong>
              <span className="muted small">{describeTarget(s)} · {describeSchedule(s.schedule)}</span>
            </span>
            {added ? (
              <span className="added" aria-label={`${s.name} added`}><Icon name="check" size={18} /> Added</span>
            ) : (
              <button type="button" className="btn btn-small" onClick={() => add(s)} aria-label={`Add ${s.name}`}>
                <Icon name="plus" size={16} /> Add
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
