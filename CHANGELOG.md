# Changelog

All notable changes to Daystack are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.1.0] - 2026-12-11

### Changed
- New look: Daystack is now printed like a two-ink risograph zine. Fluorescent pink and teal inks on recycled off-white paper with a light grain, slightly out-of-register illustrations, taped-on headings and a deep blue-violet text ink where the two inks overlap. Dark mode prints the same inks on black paper. Headings use Darker Grotesque and the interface uses Epilogue, both stored with the app so nothing loads from the internet.
- Every habit now has a round sticker with its initials (or the emoji or letters you choose in "Sticker"), and all icons are drawn for the app instead of emoji.
- Today tiles are stickers that turn pink and get a teal stamp when done; counts and timers fill up with pink halftone ink as you go.
- On phones the tabs moved to the bottom of the screen, within thumb reach.
- The hint for exact amounts and notes now sits above the board, and the details button is a labelled pencil.
- The weekly review uses the same stamped squares as the heatmaps instead of text symbols, with a key underneath.
- First run shows the starter habits as a sheet of stickers with clearer copy; Habits opens starter ideas when the list is empty.
- The footer is quieter and the app icons were redrawn in the new inks.

### Added
- A seven-day stamp strip on every Today tile shows how the last week went for that habit at a glance.
- Stacked days: every day on which you finish all planned habits adds a slab to a growing stack beside the board, with your current and best run, and a "Day stacked" stamp lands when you finish today.
- Keyboard shortcuts on Today: 1–9 log the matching habit, Y shows yesterday and T shows today (shown on the tiles on computers).
- A short "How streaks and freezes work" note on Today.
- Unit tests for stacked days, the shortcuts and stickers.

## [1.0.1] - 2026-12-02

### Security

- Closed GHSA-g3hv-75wg-m249 in the development-only `minimatch` dependency (vulnerable >=7.0.0 <11.0.1), which arrives through `vite-plugin-pwa` → `workbox-build` → `glob`. An npm `overrides` entry moves `workbox-build`'s `glob` from 11.1.0 to 14.0.7, which depends on the patched `minimatch` 11 line (11.0.10). This also clears the `glob` advisory GHSA-3g3m-2fjr-6pw4 (vulnerable 9.0.0–13.0.6). Forcing `minimatch` 11 under `glob` 11 was tried and rejected because it silently emptied the service worker precache. Build and test tooling only; nothing in the shipped app changes, and `npm audit` now reports 0 vulnerabilities.

## [1.0.0] - 2026-11-27

### Added
- Daystack branding: original logo (stack-of-days mark with a checked-off top tile, plus wordmark that adapts to dark mode), dusk-plum/violet/mint palette for light and dark mode, PNG and SVG PWA icons (192, 512, maskable).
- Yes/no, count and timed habits with daily, specific-weekday and "N times per week" schedules.
- One-tap Today board with big tiles; long-press (or ⋯ / right-click) for exact counts, minutes and notes; undo; a Yesterday switch to catch up.
- Streaks with freeze days (earn 1 per 7 in a row, bank up to 3, applied automatically), best streak, completion rates and total check-ins.
- Accessible year heatmaps per habit and for all habits (keyboard-navigable grid, text labels on hover/focus, shape-based marks and a legend).
- Weekly review ("you kept 5 of 7") for this week or any past week.
- Optional XP, levels and badges, with a switch to turn them off.
- Reminder times with honest in-app notifications and best-effort Periodic Background Sync, plus `.ics` calendar export with RRULE per habit.
- JSON export/import, CSV export and "Reset all data" with confirmation; settings for week start (Monday/Sunday).
- In-app feedback: "Report a bug" and "Request a feature" links in the footer open a pre-filled GitHub issue (app version and browser only, no habit data) in a new tab; GitHub issue forms and CONTRIBUTING.md triage flow.
- Anonymous visit counter in the footer via the open-source Abacus service (one count per browser session, skipped on localhost and with Do Not Track / Global Privacy Control, never cached by the service worker), a Content-Security-Policy, and a "Privacy & analytics" README section.
- "Install app" button in the header, shown only when the browser can install the app and it isn't installed yet (Add to Home Screen steps on iPhone/iPad).
- LICENSE.md (PolyForm Noncommercial 1.0.0), Silverlight DevTech studio credit and "More apps" link in the footer, trademark note.
- Unit tests for due logic, streak and freeze maths (including DST changes and time-zone shifts), completion rates, weekly review, gamification, `.ics`, backup/CSV, reminders, feedback URLs and the visit counter.

[Unreleased]: https://github.com/lance6x5/habit-tracker/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/lance6x5/habit-tracker/compare/v1.0.1...v1.1.0
[1.0.1]: https://github.com/lance6x5/habit-tracker/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/lance6x5/habit-tracker/releases/tag/v1.0.0
