/**
 * Browser notification helpers (same honest approach as Hearthkeep).
 *
 * Honesty note: this is a static site with no push server. Notifications can
 * only be shown while the app is open (it checks every minute), when you open
 * it, or when the browser decides to run a Periodic Background Sync for an
 * installed PWA (Chromium only, best effort — usually only for apps used
 * recently). The reliable fallback is the .ics calendar export.
 */
import { localTime, startOfWeek, today as todayOf } from './dates.js';
import { activeHabits, isDoneOn, isScheduledOn } from './habits.js';
import { weekCount } from './streaks.js';

const NOTIFIED_KEY = 'daystack-notified';
export const NOTIFY_TAG = 'daystack-reminder';
export const SYNC_TAG = 'daystack-reminder-check';

export function notificationsSupported() {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function permissionState() {
  return notificationsSupported() ? Notification.permission : 'unsupported';
}

export async function requestPermission() {
  if (!notificationsSupported()) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

/**
 * Habits whose reminder time has passed today and that still need doing:
 * scheduled today and not done (weekly habits: not done today and the weekly
 * goal not yet reached).
 */
export function habitsNeedingReminder(habits, date, time, weekStart = 1) {
  return activeHabits(habits).filter((h) => {
    if (!h.reminder || h.reminder > time) return false;
    if (isDoneOn(h, date)) return false;
    if (h.schedule.type === 'weekly') return weekCount(h, startOfWeek(date, weekStart), date) < h.schedule.times;
    return isScheduledOn(h, date);
  });
}

/** Notification title/body for a list of habits. */
export function reminderText(list) {
  if (list.length === 0) return null;
  const title = list.length === 1 ? `Time for: ${list[0].name}` : `${list.length} habits still to do today`;
  const names = list.slice(0, 3).map((h) => `${h.icon ? `${h.icon} ` : ''}${h.name}`).join(', ');
  const more = list.length > 3 ? ` and ${list.length - 3} more` : '';
  return { title, body: list.length === 1 ? 'One tap in Daystack to log it.' : `${names}${more}` };
}

/** Which habit ids were already notified today: { date, ids }. */
function readNotified(date) {
  try {
    const v = JSON.parse(localStorage.getItem(NOTIFIED_KEY) || 'null');
    return v && v.date === date && Array.isArray(v.ids) ? v.ids : [];
  } catch {
    return [];
  }
}

function writeNotified(date, ids) {
  try {
    localStorage.setItem(NOTIFIED_KEY, JSON.stringify({ date, ids }));
  } catch {
    /* ignore */
  }
}

async function show(title, options) {
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) return await reg.showNotification(title, options);
    }
    new Notification(title, options);
  } catch (e) {
    console.warn('Could not show notification', e);
  }
}

/**
 * Notify about habits whose reminder time has passed (each habit at most once
 * per day). Called on app open and every minute while the app is open.
 */
export async function checkAndNotify(habits, { weekStart = 1, now = new Date() } = {}) {
  if (permissionState() !== 'granted') return false;
  const date = todayOf(now);
  const already = readNotified(date);
  const due = habitsNeedingReminder(habits, date, localTime(now), weekStart).filter((h) => !already.includes(h.id));
  const text = reminderText(due);
  if (!text) return false;
  await show(text.title, { body: text.body, tag: NOTIFY_TAG, icon: 'icon-192.png', badge: 'icon.svg' });
  writeNotified(date, [...already, ...due.map((h) => h.id)]);
  return true;
}

/** Show a sample notification so the user can confirm it works. */
export async function sendTestNotification() {
  if (permissionState() !== 'granted') return false;
  await show('Notifications are working', {
    body: 'Daystack will nudge you at each habit’s reminder time while the app is open or was opened recently.',
    tag: 'daystack-test',
    icon: 'icon-192.png'
  });
  return true;
}

/**
 * Try to register Periodic Background Sync (installed Chromium PWAs only).
 * Returns true if registered. The browser decides how often it actually runs.
 */
export async function registerPeriodicCheck() {
  try {
    if (!('serviceWorker' in navigator)) return false;
    const reg = await navigator.serviceWorker.ready;
    if (!('periodicSync' in reg)) return false;
    const status = await navigator.permissions.query({ name: 'periodic-background-sync' });
    if (status.state !== 'granted') return false;
    await reg.periodicSync.register(SYNC_TAG, { minInterval: 60 * 60 * 1000 });
    return true;
  } catch {
    return false;
  }
}
