/**
 * Settings: preferences, reminders (with an honest explanation), calendar
 * export, JSON/CSV backup, import and reset.
 */
import { useEffect, useRef, useState } from 'react';
import { navigate, useHabits } from '../hooks.js';
import { buildCSV, buildExport, parseImport } from '../lib/backup.js';
import { buildICS } from '../lib/ics.js';
import { downloadText } from '../lib/download.js';
import { activeHabits } from '../lib/habits.js';
import {
  checkAndNotify, notificationsSupported, permissionState, registerPeriodicCheck, requestPermission, sendTestNotification
} from '../lib/notify.js';
import ConfirmButton from '../components/ConfirmButton.jsx';
import { useToast } from '../components/Toast.jsx';
import Icon from '../components/Icon.jsx';

const PERMISSION_TEXT = {
  granted: 'Notifications are on.',
  denied: 'Notifications are blocked. You can re-enable them in your browser’s site settings.',
  default: 'Notifications are off.',
  unsupported: 'This browser does not support notifications.'
};

export default function Settings({ today }) {
  const store = useHabits();
  const toast = useToast();
  const fileRef = useRef(null);
  const [perm, setPerm] = useState(permissionState());
  const [explained, setExplained] = useState(false);
  const [periodic, setPeriodic] = useState(null);
  const [importMsg, setImportMsg] = useState('');
  const { weekStart, gamification } = store.settings;
  const active = activeHabits(store.habits);
  const withReminder = active.filter((h) => h.reminder).length;

  useEffect(() => {
    if (perm === 'granted') registerPeriodicCheck().then(setPeriodic);
  }, [perm]);

  const enable = async () => {
    const result = await requestPermission();
    setPerm(result);
    setExplained(false);
    if (result === 'granted') {
      toast('Notifications enabled.');
      checkAndNotify(store.habits, { weekStart });
    }
  };

  const exportJSON = () => {
    downloadText(`daystack-backup-${today}.json`, JSON.stringify(buildExport(store.habits, store.settings), null, 2));
    toast('Backup downloaded.');
  };

  const exportCSV = () => {
    downloadText(`daystack-log-${today}.csv`, buildCSV(store.habits), 'text/csv');
    toast('CSV downloaded.');
  };

  const exportAllICS = () => {
    downloadText('daystack-habits.ics', buildICS(active, { from: today, weekStart }), 'text/calendar');
    toast('Calendar file downloaded.');
  };

  const importJSON = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const { habits, settings, skipped } = parseImport(await file.text());
      await store.replaceAll(habits, settings);
      setImportMsg(`Imported ${habits.length} habit${habits.length === 1 ? '' : 's'}${skipped ? ` (${skipped} invalid entr${skipped === 1 ? 'y' : 'ies'} skipped)` : ''}.`);
    } catch (err) {
      setImportMsg(`Import failed: ${err.message}`);
    }
  };

  return (
    <>
      <h1 className="tape tape-pink">Settings</h1>

      <section aria-labelledby="pref-h" className="group panel">
        <h2 id="pref-h" className="tape tape-teal">Preferences</h2>
        <div className="field">
          <label htmlFor="week-start">Week starts on</label>
          <select id="week-start" className="input-mid" value={weekStart} onChange={(e) => store.setSettings({ weekStart: Number(e.target.value) })}>
            <option value={1}>Monday</option>
            <option value={0}>Sunday</option>
          </select>
          <p className="hint">Used for the weekly review, heatmap rows and “times per week” habits.</p>
        </div>
        <label className="check-row">
          <input type="checkbox" checked={gamification} onChange={(e) => store.setSettings({ gamification: e.target.checked })} />
          Show levels, XP and badges
        </label>
      </section>

      <section aria-labelledby="rem-h" className="group panel">
        <h2 id="rem-h" className="tape tape-teal">Reminders</h2>
        <p role="status">{PERMISSION_TEXT[perm]}</p>
        <div className="callout">
          <p><strong>How reminders work (honestly):</strong></p>
          <ul>
            <li>Daystack is a static website with no server, so it can’t send push messages.</li>
            <li>
              Give a habit a reminder time (Edit habit). While Daystack is open — or when you next open it — it notifies you about
              habits whose time has passed and that aren’t logged yet, once per habit per day.
            </li>
            <li>
              Some browsers (Chrome/Edge with the app installed) may also run a background check now and then — but the browser
              decides when, and it typically only works if you’ve opened the app recently. Don’t rely on it.
              {perm === 'granted' && periodic !== null && (
                <> Background check on this device: <strong>{periodic ? 'enabled' : 'not available'}</strong>.</>
              )}
            </li>
            <li><strong>For reliable reminders, use “Add to calendar” below</strong> — your calendar app will remind you on schedule.</li>
          </ul>
        </div>
        <p className="hint">{withReminder} of {active.length} habit{active.length === 1 ? '' : 's'} have a reminder time.</p>
        {notificationsSupported() && perm === 'default' && !explained && (
          <button type="button" className="btn btn-primary" onClick={() => setExplained(true)}><Icon name="bell" size={18} /> Turn on notifications…</button>
        )}
        {explained && (
          <div className="confirm">
            <p>Your browser will now ask for permission. Daystack will only use it for your habit reminders — nothing else.</p>
            <div className="btn-row">
              <button type="button" className="btn btn-primary" onClick={enable}>Continue</button>
              <button type="button" className="btn" onClick={() => setExplained(false)}>Not now</button>
            </div>
          </div>
        )}
        {perm === 'granted' && (
          <button type="button" className="btn" onClick={() => sendTestNotification()}>Send test notification</button>
        )}
      </section>

      <section aria-labelledby="cal-h" className="group panel">
        <h2 id="cal-h" className="tape tape-teal">Calendar</h2>
        <p>
          Download every active habit as a repeating calendar event (.ics with RRULE). Habits with a reminder time get an event and alert
          at that time; others get an all-day event with a 9:00 alert. Import the file into Google Calendar, Apple Calendar or Outlook.
        </p>
        <p className="hint">Times are “floating” local times, so 07:30 stays 07:30 when you travel. Re-export after changing schedules.</p>
        <button type="button" className="btn" onClick={exportAllICS} disabled={active.length === 0}><Icon name="calendar" size={18} /> Export all to calendar</button>
      </section>

      <section aria-labelledby="bk-h" className="group panel">
        <h2 id="bk-h" className="tape tape-teal">Backup &amp; restore</h2>
        <p>Your habits live only in this browser. Export a JSON backup to keep them safe or move them to another device.</p>
        <div className="btn-row">
          <button type="button" className="btn" onClick={exportJSON}><Icon name="download" size={18} /> Export JSON</button>
          <button type="button" className="btn" onClick={() => fileRef.current?.click()}><Icon name="upload" size={18} /> Import JSON…</button>
          <button type="button" className="btn" onClick={exportCSV} disabled={store.habits.length === 0}><Icon name="download" size={18} /> Export CSV</button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="visually-hidden" onChange={importJSON}
            aria-label="Choose a backup file to import" tabIndex={-1} />
        </div>
        <p className="hint">Importing replaces all current habits. CSV is a one-way export for spreadsheets (one row per logged day).</p>
        {importMsg && <p role="status">{importMsg}</p>}
      </section>

      <section aria-labelledby="rs-h" className="group panel danger-zone">
        <h2 id="rs-h" className="tape tape-teal">Reset</h2>
        <p>Permanently delete all habits, history and settings from this browser.</p>
        <ConfirmButton
          label="Reset all data"
          prompt="Delete ALL habits and history? This can’t be undone (export a backup first)."
          confirmLabel="Yes, delete everything"
          onConfirm={async () => {
            await store.resetAll();
            toast('All data deleted.');
            navigate('');
          }}
        />
      </section>
    </>
  );
}
