/**
 * Keyboard shortcuts for the Today board (pure, so it can be unit-tested).
 * 1–9 log the matching tile, Y shows yesterday, T shows today.
 * Returns null when the key should be left alone: modifier keys, typing in a
 * field, or a key that isn't a shortcut.
 */
const TYPING = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

export function todayShortcut(event) {
  if (!event || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return null;
  const t = event.target;
  if (t && (TYPING.has(t.tagName) || t.isContentEditable)) return null;
  const key = String(event.key || '');
  if (/^[1-9]$/.test(key)) return { type: 'log', index: Number(key) - 1 };
  const k = key.toLowerCase();
  if (k === 'y') return { type: 'day', offset: -1 };
  if (k === 't') return { type: 'day', offset: 0 };
  return null;
}
