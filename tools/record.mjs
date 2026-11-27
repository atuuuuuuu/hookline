// Record the README demo: captures only the Spotify window (never the rest of the screen) with
// parallel `screencapture -l` workers while tools/demo.mjs runs, then encodes docs/demo.gif.
// Usage: node tools/record.mjs   (needs ffmpeg; Spotify started with --remote-debugging-port=9333)
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const id = execFileSync("swift", ["tools/winid.swift"]).toString().trim();
const dir = join(tmpdir(), "hookline-frames");
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir);

const run = (cmd, args) => new Promise((res) => spawn(cmd, args, { stdio: "ignore" }).on("exit", res));
let done = false;
const worker = async () => {
  while (!done) {
    const t = Date.now();
    await run("screencapture", ["-x", "-o", "-l", id, join(dir, `${t}.png`)]);
  }
};
const demo = run("node", ["tools/demo.mjs"]).then(() => (done = true));
await Promise.all([demo, ...Array.from({ length: 4 }, worker)]);

// constant 15 fps timeline: each output frame shows the latest capture taken before it
const frames = readdirSync(dir).filter((f) => f.endsWith(".png")).map((f) => +f.slice(0, -4)).sort((a, b) => a - b);
const fps = 12, start = frames[0], end = frames.at(-1);
const lines = [];
for (let t = start, i = 0; t <= end; t += 1000 / fps) {
  while (i + 1 < frames.length && frames[i + 1] <= t) i++;
  lines.push(`file '${join(dir, `${frames[i]}.png`)}'`, `duration ${1 / fps}`);
}
writeFileSync(join(dir, "list.txt"), lines.join("\n"));
console.log(`${frames.length} captures over ${((end - start) / 1000).toFixed(1)} s`);
// crop to the player area (CSS x 380-1460, y 560-923 at 2x), scale to 800 wide
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", join(dir, "list.txt"),
  "-vf", `fps=${fps},crop=2160:726:760:1120,scale=800:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=64:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`,
  "docs/demo.gif"]);
console.log("saved docs/demo.gif");
