# Dalender

A clean, local-first gym calendar. Tap a day to mark a workout, track your streak, and see monthly totals. Data stays in your browser.

## Quick Start

1. Install dependencies: `npm install`
2. Run locally: `npm run dev`
3. Open the URL shown in the terminal (usually `http://localhost:5173`).

## Build

```
npm run build
npm run preview
```

## Deploy (GitHub Pages)

This repo includes a GitHub Actions workflow that builds and deploys to GitHub Pages on every push to `main`.

1. In GitHub: `Settings → Pages → Source → GitHub Actions`
2. Push to `main`
3. Your site will be live at: `https://ylemnox.github.io/Dalender/`

## Local Storage

Check-ins are stored in the browser using `localStorage`. Clearing site data will reset your calendar.
