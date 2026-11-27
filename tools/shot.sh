#!/bin/sh
# Capture the real Spotify window (shows hover states, unlike CDP screenshots).
# Usage: tools/shot.sh out.png [x,y,w,h in CSS px]
set -e
cd "$(dirname "$0")/.."
id=$(swift tools/winid.swift)
tmp="${TMPDIR:-/tmp}/hookline-win.png"
screencapture -x -o -l "$id" "$tmp"
if [ -n "$2" ]; then
  IFS=, read x y w h <<EOT
$2
EOT
  sips -c $((h * 2)) $((w * 2)) --cropOffset $((y * 2)) $((x * 2)) "$tmp" --out "$1" >/dev/null
else
  cp "$tmp" "$1"
fi
echo "saved $1"
