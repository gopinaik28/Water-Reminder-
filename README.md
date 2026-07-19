# Water Reminder 💧🐘

A cross-platform desktop menu-bar app that reminds you to drink water — with a cute animated elephant that sprays water, a screen-wide droplet splash effect, a synthesized notification chime, daily hydration goals, and streak tracking.

Built with [Electron](https://www.electronjs.org/).

## Features

- **Animated reminder card** — pops in from the corner of your screen every 40 minutes (configurable) with a looping elephant video and a rotating set of greetings.
- **Fullscreen water splash** — every time the reminder fires, water droplets rain down slowly across your *entire screen* for a few seconds (click-through overlay, never blocks whatever you're working in) before settling.
- **Notification sound** — a synthesized "knock" chime followed by a water-drop sound, generated in-browser via the Web Audio API (no audio files needed).
- **Snooze / Completed actions** — snooze pushes the reminder back 5 minutes; completing it logs a glass of water and resets the timer.
- **Daily goal + streak tracking** — set a daily glass goal from the tray menu; hitting it triggers a confetti celebration. Streaks are tracked day-to-day and persisted to disk, with milestone badges at 3/7/14/30/60/100 days.
- **Idle-aware scheduling** — uses `powerMonitor` to skip reminders while you're away from your desk, instead of popping up to an empty room.
- **Menu-bar only** — lives in the system tray with a live "today / streak" summary; the tray menu also lets you change the reminder interval and daily goal on the fly.
- **Runs quietly in the background** — auto-launches at login (once packaged) and ignores Cmd+Q / Dock-quit, so it keeps reminding you regardless of how you interact with the window. Only the tray's **Quit** actually exits it.

## Project structure

```
.
├── main.js               # Electron main process: window/tray lifecycle, scheduling, persistence
├── renderer.js           # Reminder card UI logic (buttons, sounds, animations)
├── store.js              # Reads/writes persisted stats & settings (JSON in userData)
├── index.html            # Reminder card markup
├── rain-overlay.html     # Fullscreen click-through droplet splash effect
├── style.css             # Reminder card styling
├── assets/
│   ├── icon.png                # App / Dock icon (1024x1024)
│   ├── trayIconTemplate.png    # Menu bar icon (macOS template image, 22x22)
│   ├── trayIconTemplate@2x.png
│   └── elephant.mp4            # Elephant animation shown in the reminder card
├── .github/workflows/
│   └── build-windows.yml       # CI job that builds a Windows installer on push
├── prd.md                # Original product requirements doc
└── package.json
```

## Getting started

Install dependencies:

```bash
npm install
```

Run in normal mode (real 40-minute interval):

```bash
npm start
```

Run in test mode (15-second reminder / 5-second snooze, for quickly seeing changes):

```bash
npx electron . --test
```

## Configuring

Everything is controlled from the tray icon's menu:

- **Trigger Reminder Now** — show the reminder immediately.
- **Reset Timer** — restart the countdown from the current interval.
- **Reminder Interval** — 30 / 40 / 60 / 90 minutes.
- **Daily Goal** — 6 / 8 / 10 / 12 glasses.

Settings and stats (today's count, streak, totals) are saved to a small JSON file at:

```
~/Library/Application Support/water-drink-reminder/water-reminder-store.json   # macOS
```

## Building a standalone app

This project uses [electron-builder](https://www.electron.build/) to package a real, double-clickable app (no terminal needed to run it).

```bash
npm run pack   # unpacked build, in dist/mac-arm64 (fastest, good for testing)
npm run dist   # full installer (.dmg on macOS)
```

The built app auto-registers itself as a login item the first time it's launched, so it starts automatically on every login from then on. For that to keep working reliably, move the built `.app` into `/Applications` (or wherever you install apps) before its first launch — the login-item registration points at wherever it was launched from.

### Windows installer

Building a Windows `.exe` from macOS isn't reliable (it needs Wine), so instead a GitHub Actions workflow (`.github/workflows/build-windows.yml`) builds it on GitHub's own `windows-latest` runner every time you push to `main`:

1. Push to GitHub, then check the **Actions** tab for the "Build Windows Installer" run.
2. Once it finishes, open the run and download the `WaterReminder-Windows-Installer` artifact (a zip containing the `.exe`).
3. Share that installer with any Windows user — double-click to install. Since it isn't code-signed, Windows SmartScreen will show a warning the first time; click **More info → Run anyway**.

## Tech stack

- [Electron](https://www.electronjs.org/) — cross-platform desktop shell
- Plain HTML/CSS/JS for the UI — no frontend framework or build step
- Web Audio API for all sound effects (synthesized, no audio assets)
- [electron-builder](https://www.electron.build/) for packaging
- [GitHub Actions](https://github.com/features/actions) for cross-platform CI builds

## License

ISC
