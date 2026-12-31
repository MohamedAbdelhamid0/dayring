<div align="center">
  <img src="./public/favicon.svg" alt="Dayring logo" width="72" height="72" />
  <h1>Dayring</h1>
  <p><strong>A calm, local-first 24-hour radial daily planner & 2027 year ring.</strong></p>
  <p>
    See your entire day at a glance on an interactive circular dial — zero accounts, zero tracking, zero subscriptions.
  </p>

  <p>
    <a href="https://mohamedabdelhamid0.github.io/dayring/"><strong>Live Demo</strong></a>
    ·
    <a href="https://github.com/MohamedAbdelhamid0/dayring/issues">Report Bug</a>
    ·
    <a href="https://github.com/MohamedAbdelhamid0/dayring/issues">Request Feature</a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/license-MIT-18181B?style=flat-square" alt="MIT License" />
    <img src="https://img.shields.io/badge/local--first-100%25-4D8F74?style=flat-square" alt="100% Local-First" />
    <img src="https://img.shields.io/badge/backend-none-3B6EC4?style=flat-square" alt="Zero Backend" />
    <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?style=flat-square" alt="TypeScript" />
  </p>
</div>

---

## Why Dayring?

Traditional calendars turn your day into a cramped spreadsheet. **Dayring** maps all 24 hours onto a single architectural clock face so you can *feel* how much space is left in your day — and zooms out to a **365-day 2027 Year Ring** so your long-term milestones stay visible without clutter.

Everything runs **100% locally in your browser**. No login wall, no cloud lock-in, no telemetry.

## Features

- **Interactive 24-Hour Radial Ring** — Drag directly along the ring to block time, click arcs to inspect, and watch the live current-time needle move through your day.
- **2027 Radial Year Ring** — View all 365 days of 2027 on one circular timeline, check off completed days, anchor key milestones, and jump directly into any day's 24-hour ring.
- **Calm Focus Mode** — Double-click any arc (or press play) to enter a distraction-free countdown timer with a gentle offline synthesized chime.
- **Keyboard-First Command Palette (`Ctrl+K`)** — Add blocks naturally by typing `14:00-15:30 Deep Work`, toggle views, switch themes, or export in seconds.
- **Shareable Daily Summary Card** — Generate a clean 1200x1200 PNG snapshot of your day's ring right in the browser.
- **Zero-Server QR Phone Sync** — Click the QR icon on your laptop and scan with your phone to transfer your schedule and 2027 milestones directly via a compressed local URL hash (`#sync=`), with zero cloud servers or accounts.
- **Full Offline PWA** — Installable as a standalone app on Windows, macOS, iOS, and Android with a same-origin Service Worker for offline use.
- **Portable Data Ownership** — Export your day to Apple/Google Calendar (`.ics`) or download/restore full local backups (`.json`).
- **Editorial Themes** — Switch seamlessly between **Paper Light** and **Obsidian Dark**.

## Privacy & Security

Dayring is built with a **zero-server architecture** by design:

- **No backend & no telemetry** — Zero external API calls, zero analytics, zero tracking scripts.
- **Strict Content Security Policy (CSP)** — Production builds ship with `default-src 'self'`, `script-src 'self'`, `object-src 'none'`, and `no-referrer`.
- **Validated Local Persistence & Imports** — All stored data and imported `.json` backups are strictly validated at runtime with **Zod** schemas and bounded to a 512 KB safety limit.
- **Safe Rendering** — Zero `eval`, zero raw HTML injection, and escaped RFC 5545 `.ics` export output.

Read [SECURITY.md](./SECURITY.md) for the full security model.

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl + K` / `Cmd + K` | Open Command Palette (supports quick-add like `09:00-11:00 Study`) |
| `N` | Create a new time block |
| `Space` | Pause / resume inside Focus Mode |
| `Esc` | Close active modal or exit Focus Mode |

## Getting Started

### Use Offline as a Standalone Desktop & Mobile App (No Setup)

Open the [Live Demo](https://mohamedabdelhamid0.github.io/dayring/) once and click **Install** (Chrome / Edge on Windows & macOS, or **Add to Home Screen** on iOS / Android). Dayring launches in its own standalone window and continues working **100% offline** even with Wi-Fi turned off.

### Run Locally (`git clone`)

#### Prerequisites

- Node.js 20+ and npm

```bash
git clone https://github.com/MohamedAbdelhamid0/dayring.git
cd dayring
npm install
npm run dev
```

### Build for Production

```bash
npm run build
npm run preview
```

### Deploy Free on GitHub Pages

This repository includes a ready-to-use workflow at `.github/workflows/deploy.yml`:

1. Push this repository to GitHub.
2. Go to **Settings -> Pages**.
3. Under **Build and deployment -> Source**, select **GitHub Actions**.
4. Every push to `main` automatically builds and publishes your live demo.

## Tech Stack

- **React 19** + **TypeScript**
- **Vite 7** + **Tailwind CSS 4**
- **Zod 4** for strict runtime schema validation
- **Lucide Icons** + pure SVG / HTML5 Canvas rendering

## Contributing

Contributions, design refinements, and bug reports are welcome. Please keep the app calm, local-first, and free of tracking or unnecessary dependencies.

## License

MIT License — see [LICENSE](./LICENSE) for details.
