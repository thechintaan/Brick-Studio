# Brick Studio

Browser-based LEGO-tile mosaic editor. Fully client-side: no backend, no build step, no login. All user data lives in the browser's localStorage (`brickwork.projects`, `brickwork.customColors`, `brickwork.templates`) plus files the user downloads (`.brickwork` project files, `.brick` library backups, PNG, CSV).

**Full as-built reference:** [AS-BUILT.md](AS-BUILT.md) — screens, data model, behaviors, and known issues/flags.

## Architecture
- `Brick Studio.dc.html` — the entire app: an `<x-dc>` HTML template (`{{ }}` bindings, `<sc-if>`, `<sc-for>`) plus one `class Component extends DCLogic` in a `<script type="text/x-dc">`. Edit this file.
- `support.js` — **generated dc-runtime, do not edit** (its TypeScript source is not in this repo). Loads React 18 UMD from unpkg at runtime and renders the template.
- `index.html` — redirect stub so the root URL opens the app.
- `fonts/` — local Google Sans Flex. `uploads/`, `scrap/`, `Renders/`, `Project Files/` — design-session leftovers, not code (note: they deploy publicly with the site).

## Run / deploy
- Run locally: any static server from the repo root, e.g. `npx serve . -p 3000` (must be http://, not file://, because the runtime re-fetches the page source).
- Deploy: `git push` → Vercel auto-deploys (static, no build command).

## Gotchas
- The runtime hard-depends on unpkg.com at page load; offline = blank app.
- Mouse events only — no touch support.
- localStorage writes fail silently past quota (`persist()` swallows errors).
