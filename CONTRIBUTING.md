# Contributing to Hookline

Bug reports, ideas and pull requests are welcome. Please open an issue first for anything larger than a small fix, so we can agree on the approach.

## Set up

You need Node.js 20 or newer, Spotify, and [Spicetify](https://spicetify.app).

```sh
git clone https://github.com/atuuuuuuu/hookline.git
cd hookline
npm install
npm run build                       # builds into Spicetify's Extensions folder
spicetify config extensions hookline.js
spicetify apply
```

While you work, `npm run watch` rebuilds on every save, and `spicetify watch -le` reloads Spotify when the extension changes. Turn on DevTools with `spicetify enable-devtools`.

## Before you open a pull request

- `npm test` passes. It checks the song-structure logic in `src/analysis.ts`.
- `npm run build-local` passes, and you commit the new `dist/hookline.js` (the Marketplace installs that file).
- The Spotify DevTools console shows no errors from Hookline after a full Spotify restart.
- Colors come from the theme's `--spice-*` variables, never hard-coded hex values (fallbacks are fine).
- Any Spicetify API you use is feature-detected. If it is missing, Hookline logs a `[Hookline]` warning and turns that feature off. It must never break the client.

## Project layout

| File | What it does |
|---|---|
| `src/app.tsx` | Waits for Spicetify, then starts Hookline |
| `src/hookline.ts` | Song map, loops, start and end points, playbar button, shortcuts, right-click menu |
| `src/analysis.ts` | Groups a song's sections into parts and picks the hook |
| `src/settings.ts` | Settings and saved start/end points in `Spicetify.LocalStorage` |
| `src/settingsModal.tsx` | The settings window |
| `src/menu.ts` | The right-click menu, built on Spotify's own menu classes |
| `tools/` | Dev helpers that drive a Spotify started with `--remote-debugging-port=9333`. `node tools/record.mjs` re-records `docs/demo.gif` (it captures only the Spotify window). |
