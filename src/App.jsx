/**
 * App shell: header, navigation, hash-based view switching and footer.
 */
import { useEffect, useRef, useState } from 'react';
import { useHabits, useHashRoute, useToday } from './hooks.js';
import { checkAndNotify } from './lib/notify.js';
import { buildIssueUrl } from './lib/feedback.js';
import { getVisitCount, formatVisits } from './lib/visits.js';
import Today from './views/Today.jsx';
import Habits from './views/Habits.jsx';
import HabitForm from './views/HabitForm.jsx';
import HabitDetail from './views/HabitDetail.jsx';
import Review from './views/Review.jsx';
import Stats from './views/Stats.jsx';
import Settings from './views/Settings.jsx';
import Icon from './components/Icon.jsx';

/* global __APP_VERSION__ */
// Injected at build time by vite.config.js (define).
const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';

const UA = typeof navigator !== 'undefined' ? navigator.userAgent : '';
const bugUrl = buildIssueUrl('bug', { version: APP_VERSION, userAgent: UA });
const featureUrl = buildIssueUrl('feature', { version: APP_VERSION });

const NAV = [
  { path: '', label: 'Today', icon: 'today' },
  { path: 'habits', label: 'Habits', icon: 'habits' },
  { path: 'review', label: 'Review', icon: 'review' },
  { path: 'stats', label: 'Stats', icon: 'stats' },
  { path: 'settings', label: 'Settings', icon: 'settings' }
];

function View({ parts, today }) {
  const [view, id] = parts;
  switch (view) {
    case undefined: return <Today today={today} />;
    case 'habits': return <Habits today={today} />;
    case 'new': return <HabitForm />;
    case 'edit': return <HabitForm id={id} key={id} />;
    case 'habit': return <HabitDetail id={id} today={today} key={id} />;
    case 'review': return <Review ws={id} today={today} />;
    case 'stats': return <Stats today={today} />;
    case 'settings': return <Settings today={today} />;
    default:
      return (
        <section>
          <h1 className="tape tape-pink">Page not found</h1>
          <p>That page isn’t in this zine. <a href="#/">Back to Today</a></p>
        </section>
      );
  }
}

export default function App() {
  const parts = useHashRoute();
  const today = useToday();
  const store = useHabits();
  const mainRef = useRef(null);
  const habitsRef = useRef(store.habits);
  const [visits, setVisits] = useState(null);
  const active = ['new', 'edit', 'habit'].includes(parts[0]) ? 'habits' : parts[0] || '';
  habitsRef.current = store.habits;

  // Reminders: check when the app opens and every minute while it's open
  // (only does anything if the user already granted permission).
  useEffect(() => {
    if (!store.loaded) return undefined;
    const check = () => checkAndNotify(habitsRef.current, { weekStart: store.settings.weekStart });
    check();
    const id = setInterval(check, 60 * 1000);
    return () => clearInterval(id);
  }, [store.loaded, store.settings.weekStart]);

  // Anonymous visit count (fails silently; never blocks the app; never sends habit data).
  useEffect(() => {
    let alive = true;
    getVisitCount().then((v) => { if (alive && v !== null) setVisits(v); });
    return () => { alive = false; };
  }, []);

  return (
    <>
      <a className="skip-link" href="#main" onClick={(e) => { e.preventDefault(); mainRef.current?.focus(); }}>
        Skip to content
      </a>
      <header className="app-header">
        <a className="brand" href="#/">
          <img src="icon.svg" alt="" width="40" height="40" />
          <span className="brand-text">
            <span className="brand-name">Daystack</span>
            <span className="brand-tagline">Stack good days</span>
          </span>
        </a>
        <nav aria-label="Main">
          <ul className="nav">
            {NAV.map((n) => (
              <li key={n.path}>
                <a href={`#/${n.path}`} aria-current={active === n.path ? 'page' : undefined}>
                  <Icon name={n.icon} size={22} />
                  <span>{n.label}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <main id="main" ref={mainRef} tabIndex={-1}>
        {store.error && (
          <div className="alert" role="alert">
            {store.error}{' '}
            <button type="button" className="btn btn-small" onClick={store.clearError}>Dismiss</button>
          </div>
        )}
        {store.loaded ? <View parts={parts} today={today} /> : <p className="loading" aria-busy="true">Loading your habits…</p>}
      </main>
      <footer className="app-footer">
        <p className="footer-privacy">
          Your habit data stays in this browser; the only outside request is an anonymous visit count. Back it up from Settings → Export.
        </p>
        <nav className="feedback" aria-labelledby="feedback-heading">
          <h2 id="feedback-heading" className="feedback-heading">Feedback</h2>
          <ul className="feedback-actions">
            <li>
              <a href={bugUrl} target="_blank" rel="noopener noreferrer">
                Report a bug<span className="visually-hidden"> (opens GitHub in a new tab)</span>
              </a>
            </li>
            <li>
              <a href={featureUrl} target="_blank" rel="noopener noreferrer">
                Request a feature<span className="visually-hidden"> (opens GitHub in a new tab)</span>
              </a>
            </li>
          </ul>
          <p className="feedback-note">Opens GitHub (a free account is needed). Please don’t include personal data.</p>
        </nav>
        <p className="studio-credit">
          <img src="silverlight-mark.svg" alt="" width="16" height="16" />
          <span>A Silverlight DevTech project</span>
          <span aria-hidden="true">·</span>
          <span>© 2026 Silverlight DevTech</span>
          <span aria-hidden="true">·</span>
          <a href="https://github.com/lance6x5/habit-tracker/blob/main/LICENSE.md">Noncommercial license</a>
          <span aria-hidden="true">·</span>
          <a href="https://lance6x5.github.io/">More apps</a>
        </p>
        <p className="footer-version">
          Daystack <span className="version">v{APP_VERSION}</span> ·{' '}
          <a href="https://github.com/lance6x5/habit-tracker/blob/main/CHANGELOG.md">Changelog</a>
          <span className="visits" aria-live="polite" hidden={visits === null}>
            {visits !== null ? ` · ${formatVisits(visits)}` : ''}
          </span>
        </p>
      </footer>
    </>
  );
}
