#!/bin/sh
# Record the Spotify window while tools/demo.mjs runs, then build docs/demo.gif.
# Usage: tools/record.sh   (needs ffmpeg)
set -e
cd "$(dirname "$0")/.."
id=$(swift tools/winid.swift)
frames="${TMPDIR:-/tmp}/hookline-frames"
rm -rf "$frames" && mkdir -p "$frames"
node tools/demo.mjs & demo=$!
start=$(date +%s)
n=0
while kill -0 $demo 2>/dev/null; do
  screencapture -x -o -l "$id" "$frames/$(printf %05d $n).png"
  n=$((n + 1))
done
secs=$(( $(date +%s) - start ))
fps=$(echo "scale=2; $n / $secs" | bc)
echo "$n frames in ${secs}s ($fps fps)"
# crop to the player area (CSS x 380-1460, y 560-923 at 2x), scale to 960 wide
ffmpeg -y -loglevel error -framerate "$fps" -i "$frames/%05d.png" \
  -vf "crop=2160:726:760:1120,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle" \
  docs/demo.gif
ls -la docs/demo.gif
