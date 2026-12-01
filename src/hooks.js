/**
 * React hooks: hash router, "today" clock, settings and the habit store
 * (IndexedDB-backed).
 */
import { createContext, createElement, useContext, useEffect, useMemo, useRef, useState } from 'react';
import * as db from './lib/db.js';
import { today as localToday } from './lib/dates.js';
import { applyEdits, createHabit, setEntry as setEntryPure, tapHabit } from './lib/habits.js';
import { clearSettings, loadSettings, saveSettings, sanitizeSettings } from './lib/settings.js';

// ---------- Hash routing ----------

const readHash = () =>
  window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map((p) => {
    try { return decodeURIComponent(p); } catch { return p; }
  });

/** Returns the current route as an array of path parts, e.g. ['habit', 'abc']. */
export function useHashRoute() {
  const [parts, setParts] = useState(readHash);
  useEffect(() => {
    const onChange = () => {
      setParts(readHash());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return parts;
}

export function navigate(path) {
  window.location.hash = `#/${path}`;
}

// ---------- Today (local calendar day) ----------

/**
 * The current local calendar day. Re-checked every 30 s and whenever the tab
 * becomes visible, so the board rolls over at local midnight and follows
 * time-zone changes on the device.
 */
export function useToday() {
  const [day, setDay] = useState(localToday);
  useEffect(() => {
    const tick = () => setDay((prev) => {
      const now = localToday();
      return now === prev ? prev : now;
    });
    const id = setInterval(tick, 30 * 1000);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('focus', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('focus', tick);
    };
  }, []);
  return day;
}

// ---------- Habit store ----------

const HabitContext = createContext(null);

export function HabitProvider({ children }) {
  const [habits, setHabits] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [settings, setSettingsState] = useState(loadSettings);
  // Always-current copy so async callbacks (e.g. toast "Undo") never act on stale state.
  const ref = useRef(habits);

  const commit = (next) => {
    ref.current = next;
    setHabits(next);
  };

  useEffect(() => {
    db.getAllHabits()
      .then((list) => commit(list || []))
      .catch((e) => setError(`Could not load your data: ${e.message}`))
      .finally(() => setLoaded(true));
  }, []);

  const api = useMemo(() => {
    const find = (id) => ref.current.find((h) => h.id === id);

    /** Persist one habit and update state. */
    const save = async (habit) => {
      const prev = ref.current;
      const exists = prev.some((h) => h.id === habit.id);
      commit(exists ? prev.map((h) => (h.id === habit.id ? habit : h)) : [...prev, habit]);
      try {
        await db.putHabit(habit);
      } catch (e) {
        setError(`Could not save: ${e.message}`);
      }
      return habit;
    };

    const nextOrder = () => ref.current.reduce((m, h) => Math.max(m, h.order ?? 0), -1) + 1;

    return {
      habits,
      loaded,
      error,
      settings,
      clearError: () => setError(''),
      find,
      setSettings: (patch) => {
        const next = sanitizeSettings({ ...settings, ...patch });
        saveSettings(next);
        setSettingsState(next);
      },
      add: (value) => save(createHabit(value, localToday(), nextOrder())),
      update: (id, value) => save(applyEdits(find(id), value)),
      /** Restore an exact earlier copy (used by Undo). */
      restore: (habit) => save(habit),
      tap: async (id, date) => {
        const prev = find(id);
        const next = await save(tapHabit(prev, date));
        return { prev, next };
      },
      setEntry: async (id, date, value, note) => {
        const prev = find(id);
        const next = await save(setEntryPure(prev, date, value, note));
        return { prev, next };
      },
      archive: (id, archived) => save({ ...find(id), archived }),
      /** Move a habit up (-1) or down (+1) among the active ones. */
      move: async (id, dir) => {
        const list = ref.current.filter((h) => !h.archived).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        const i = list.findIndex((h) => h.id === id);
        const j = i + dir;
        if (i < 0 || j < 0 || j >= list.length) return;
        [list[i], list[j]] = [list[j], list[i]];
        const renumbered = list.map((h, k) => ({ ...h, order: k }));
        const byId = new Map(renumbered.map((h) => [h.id, h]));
        commit(ref.current.map((h) => byId.get(h.id) || h));
        for (const h of renumbered) await db.putHabit(h);
      },
      remove: async (id) => {
        commit(ref.current.filter((h) => h.id !== id));
        await db.deleteHabit(id);
      },
      replaceAll: async (list, newSettings) => {
        commit(list);
        await db.replaceAllHabits(list);
        if (newSettings) {
          saveSettings(newSettings);
          setSettingsState(sanitizeSettings(newSettings));
        }
      },
      resetAll: async () => {
        commit([]);
        await db.clearAllHabits();
        clearSettings();
        setSettingsState(loadSettings());
      }
    };
  }, [habits, loaded, error, settings]);

  return createElement(HabitContext.Provider, { value: api }, children);
}

export function useHabits() {
  return useContext(HabitContext);
}
