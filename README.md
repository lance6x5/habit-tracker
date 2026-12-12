<p align="center"><img src="public/logo.svg" alt="Daystack logo" width="460"></p>

# Daystack

![Visits](https://abacus.jasoncameron.dev/get/lance6x5.github.io/habit-tracker/shield)

A **Silverlight DevTech** project · © 2026 Silverlight DevTech. Source-available under the [PolyForm Noncommercial License 1.0.0](LICENSE.md).

More apps: https://lance6x5.github.io/

**Stack good days.** Daystack is a habit and streak tracker (repo: `habit-tracker`).

The #1 reason people quit habit trackers is forgetting to log, so in Daystack logging takes **one tap**: today's habits are big tiles on the home screen. Streaks come with earned **freeze days**, every habit gets a **year heatmap**, and a **weekly review** tells you how you did ("you kept 5 of 7").

**Live app:** https://lance6x5.github.io/habit-tracker/

100% client-side: no backend, no accounts, no cookies. Your habit data is stored in your browser (IndexedDB) and never leaves your device; the only outside request is an anonymous visit count (see [Privacy & analytics](#privacy--analytics)).

## Features

- **Three habit types:** yes/no ("Floss"), count ("8 glasses of water") and timed ("Read 20 min").
- **Flexible schedules:** every day, specific weekdays (e.g. Mon/Wed/Fri), or *N times per week* on any days.
- **One-tap Today board:** tap a sticker to log it (counts go +1). **Long-press** (or the pencil button, or right-click) to enter an exact count/minutes and a note. Undo is always one tap away, and a **Yesterday** switch lets you catch up on a day you forgot. Each tile shows a seven-day stamp strip, and on a keyboard **1–9** log a habit while **Y**/**T** switch between yesterday and today.
- **Stacked days:** every day you finish all planned habits adds a slab to your stack, with your current and best run.
- **Streaks with freeze days:** earn 1 freeze for every 7 in a row (bank up to 3). A banked freeze automatically covers a missed day, so one slip doesn't wipe out a long streak. Also shows best streak, completion rate (last 30 days / 4 weeks and all time) and total check-ins.
- **Year heatmaps** per habit and for all habits together. Click or press Enter on any past day to edit it.
- **Weekly review:** per-habit "kept X of Y", a day-by-day strip and your strongest habit, for this week or any past week.
- **Light gamification (optional):** XP, levels and badges. One switch in Settings turns it all off.
- **Reminders:** per-habit reminder time with browser notifications (with honest caveats, below) and a reliable **calendar (.ics) export with RRULE** per habit.
- **Your data:** JSON export/import, CSV export (one row per logged day), and "Reset all data" with confirmation.
- Installable **PWA** that works offline, with an **Install app** button when your browser supports it; light & dark mode (a two-ink risograph look, with self-hosted Darker Grotesque and Epilogue fonts); keyboard and screen-reader friendly.

## How streaks are counted

- Days are **local calendar days** (`YYYY-MM-DD`), taken from your device clock when you log. Day maths never uses UTC or "24 hours", so DST changes can't skip or repeat a day, and an entry stays on the day you logged it if you later travel to another time zone.
- Daily and specific-weekday habits count streaks in **scheduled days**; unscheduled days neither extend nor break a streak.
- *N times per week* habits count streaks in **weeks** (a week succeeds with at least N done days). A partial first week is forgiven if you started mid-week. The week start (Monday or Sunday) is a setting.
- Today (or this week) is never counted as missed until it's over.
- A count or timed habit is "done" when it reaches its goal; partial days show as partly filled in the heatmap but don't extend a streak.

## Accessibility of the heatmaps

- Each heatmap is an ARIA grid with a single tab stop. **Arrow keys** move by day (up/down) and week (left/right), **Home/End** jump to the first/last day, **PageUp/PageDown** move four weeks, and **Enter/Space** opens the day for editing.
- Every day has a full text label (e.g. "Tue, Nov 24, 2026: 6 of 8 glasses, partly done. Note: …"), and the same text appears under the grid on hover or focus.
- **Not colour-only:** progress is shown as fill height (empty, partly filled, full), missed days are outlined empty squares, freeze days are striped, unplanned days are dotted and today has a ring. A text legend explains each mark. The weekly review uses the same stamped squares, a key, and hidden text for screen readers.

## About reminders (please read)

This is a static site on GitHub Pages — there is **no push server**. That means:

- Notifications are shown **while the app is open** (it checks every minute) or **when you next open it**, for habits whose reminder time has passed and that aren't logged yet — at most once per habit per day.
- On Chromium browsers with the app **installed**, it also registers a Periodic Background Sync check. The browser decides if and when that runs (often only for apps you've used recently). It is best effort, not guaranteed.
- Notification permission is only requested after you click **Settings → Turn on notifications** and read the explanation — never on page load.
- **For reliable reminders, use "Add to calendar"**. The `.ics` file contains one repeating event per habit (`FREQ=DAILY`, `FREQ=WEEKLY;BYDAY=MO,WE,FR`, or a weekly nudge for *N times per week*). Reminder times are floating local times, so 07:30 stays 07:30 when you travel. Re-export after changing schedules.

## Privacy & analytics

Daystack counts one anonymous page load per browser session using the open-source [Abacus](https://github.com/JasonLovesDoggo/abacus) counter, and shows the total in the footer.

- No cookies, no accounts, and no personal or habit data are sent or stored — the request contains only the counter name.
- Do Not Track and Global Privacy Control are respected: with either on, your visit is not counted (the total is still displayed).
- Like any web request, it reveals your IP address to the counter service.
- The count is approximate (it includes bots and is not unique visitors) and public.

The production page sets a Content-Security-Policy that only allows connections to the app itself and `https://abacus.jasoncameron.dev`.

## Feedback & issues

Found a bug or have an idea? Use the **Feedback** links in the app footer, or go straight to GitHub:

- [Report a bug](https://github.com/lance6x5/habit-tracker/issues/new?template=bug_report.yml)
- [Request a feature](https://github.com/lance6x5/habit-tracker/issues/new?template=feature_request.yml)
- [All issues](https://github.com/lance6x5/habit-tracker/issues)

The app only opens a pre-filled GitHub form (app version and browser info) in a new tab; nothing from your habit data is sent. A free GitHub account is required to submit. See [CONTRIBUTING.md](CONTRIBUTING.md) for how issues are triaged.

## Local development

```bash
npm install
npm run dev      # start dev server
npm test         # run unit tests (Vitest)
npm run build    # production build to dist/
npm run preview  # preview the production build
```

Requires Node 20+ (CI uses Node 22). The tests switch `process.env.TZ` to check DST changes and time-zone shifts in several zones (New York, London, Berlin, Sydney, Lord Howe, Kolkata, Auckland, Tokyo, Honolulu).

## Deploy (GitHub Pages)

1. Push this repo to GitHub on the `main` branch.
2. One-time setup: **Repo Settings → Pages → Source: "GitHub Actions"**.
3. Every push to `main` (or a manual run of the workflow) runs `.github/workflows/deploy.yml`, which installs, tests, builds and deploys `dist/` to Pages.

The Vite `base` is set to `/habit-tracker/` in `vite.config.js`. If you rename the repo, update `BASE` there.

## Versioning

Daystack follows [Semantic Versioning](https://semver.org/). The current version is in `package.json`, shown in the app footer, and every release is listed in [CHANGELOG.md](CHANGELOG.md) (Keep a Changelog format) with a matching git tag and GitHub release.

- **MAJOR**: breaking change to stored data or the export/import schema.
- **MINOR**: new features that keep existing data compatible.
- **PATCH**: bug fixes and small tweaks.

To release: update `version` in `package.json`, move the Unreleased notes into a dated section in `CHANGELOG.md`, commit, push, then `git tag -a vX.Y.Z -m "Daystack vX.Y.Z"` and `git push origin vX.Y.Z`, and create a GitHub release from that changelog section.

## Project structure

```
src/
  main.jsx, App.jsx      App entry, shell and hash routing (#/, #/habits, #/habit/:id, #/new, #/edit/:id,
                         #/review[/:weekStart], #/stats, #/settings)
  hooks.js               Hash router, local "today" clock, IndexedDB-backed habit store (React context)
  install.js/.css        "Install app" button
  lib/dates.js           Local calendar-day maths (DST- and time-zone-safe)
  lib/habits.js          Habit model: due logic, one-tap logging, validation, starters
  lib/streaks.js         Streaks, freeze days, stacked days, completion rates, heatmap states, weekly review
  lib/shortcuts.js       Today keyboard shortcuts
  lib/gamify.js          Optional XP, levels and badges
  lib/ics.js             iCalendar export with RRULE
  lib/backup.js          JSON export/import + validation, CSV export
  lib/settings.js        Week start and gamification switch (localStorage)
  lib/db.js              IndexedDB wrapper (localStorage fallback)
  lib/notify.js          Notification + Periodic Background Sync helpers
  lib/feedback.js        Pre-filled GitHub issue URLs for in-app feedback
  lib/visits.js          Anonymous visit counter (Abacus), once per session
  views/, components/    UI (Today tiles, entry dialog, accessible heatmap, review, stats, settings)
public/logo.svg, icon*   Logo, favicon and PWA icons
public/fonts/            Self-hosted fonts (see THIRD-PARTY-NOTICES.md)
public/reminder-sw.js    Service-worker handlers (periodic reminder check, notification click)
tests/                   Vitest unit tests
.github/ISSUE_TEMPLATE/  Bug report and feature request issue forms
```

## Data format

Exports are JSON: `{ "app": "habit-tracker", "version": 1, "exportedAt": "...", "settings": {...}, "habits": [...] }`. Each habit has `kind`, `target`, `unit`, `schedule` and a `log` map of `"YYYY-MM-DD": { "value": n, "note": "..." }`. Streaks are always recomputed from the log, never stored. Imports are validated; invalid entries are skipped, and importing replaces current data.

## License

Copyright © 2026 Silverlight DevTech. Daystack is **source-available**, not OSI-approved open source. It is licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE.md) (SPDX: `PolyForm-Noncommercial-1.0.0`).

- **Free for noncommercial use:** personal, educational, research, nonprofit and other noncommercial use is allowed under the license terms.
- **Commercial use needs a separate license:** selling it, hosting it as a paid service, or using it inside a business product requires a commercial license from Silverlight DevTech. To ask, open a [GitHub issue](https://github.com/lance6x5/habit-tracker/issues) on this repo.
- **Redistribution:** anyone redistributing the code must keep [LICENSE.md](LICENSE.md), including its `Required Notice` line.

Third-party dependencies and the bundled fonts keep their own licenses; see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

## Trademarks

Daystack and its logo are trademarks of Silverlight DevTech. The license covers the code only, not the names or logos, so forks must use a different name and logo.
