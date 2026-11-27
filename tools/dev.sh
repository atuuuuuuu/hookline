#!/bin/sh
# Dev loop: build into Spicetify's Extensions folder, push it into Spotify, reload the page and report console problems.
set -e
cd "$(dirname "$0")/.."
npm run build >/dev/null
spicetify refresh -e >/dev/null 2>&1
node tools/cdp.mjs console "${1:-10}" reload > "${TMPDIR:-/tmp}/hookline-console.txt"
grep -i -E "hookline" "${TMPDIR:-/tmp}/hookline-console.txt" || echo "no Hookline console lines"
