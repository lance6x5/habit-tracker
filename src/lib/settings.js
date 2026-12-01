/**
 * Small user settings, kept in localStorage (all calls wrapped in try/catch).
 */
const KEY = 'daystack-settings';

export const DEFAULT_SETTINGS = Object.freeze({
  weekStart: 1, // 0 = Sunday, 1 = Monday
  gamification: true
});

/** Return a valid settings object from untrusted input. */
export function sanitizeSettings(s) {
  const src = s && typeof s === 'object' ? s : {};
  return {
    weekStart: src.weekStart === 0 || src.weekStart === 1 ? src.weekStart : DEFAULT_SETTINGS.weekStart,
    gamification: typeof src.gamification === 'boolean' ? src.gamification : DEFAULT_SETTINGS.gamification
  };
}

export function loadSettings(storage = safeLocalStorage()) {
  try {
    return sanitizeSettings(JSON.parse(storage?.getItem(KEY) || '{}'));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings, storage = safeLocalStorage()) {
  try {
    storage?.setItem(KEY, JSON.stringify(sanitizeSettings(settings)));
  } catch {
    /* storage full or unavailable: settings just won't persist */
  }
}

export function clearSettings(storage = safeLocalStorage()) {
  try {
    storage?.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

function safeLocalStorage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}
