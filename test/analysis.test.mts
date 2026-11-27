// Self-check for the song-structure logic. Run: npm test
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { buildSongMap, findHook, snap, letter } from "../src/analysis.ts";

// Synthetic song: intro, verse, chorus, verse, chorus, outro. Chorus is loud and timbre-distinct.
const tone = (k: number) => Array.from({ length: 12 }, (_, i) => (i === 0 ? 40 : Math.sin(i * k) * 50));
const parts = [
  { len: 10, k: 1, loud: -20 }, // intro
  { len: 20, k: 2, loud: -12 }, // verse
  { len: 20, k: 3, loud: -6 }, // chorus
  { len: 20, k: 2, loud: -12 }, // verse
  { len: 20, k: 3, loud: -6 }, // chorus
  { len: 10, k: 4, loud: -22 }, // outro
];
let t = 0;
const sections: any[] = [], segments: any[] = [];
for (const p of parts) {
  sections.push({ start: t, duration: p.len, loudness: p.loud });
  for (let s = 0; s < p.len; s += 0.5) segments.push({ start: t + s, duration: 0.5, loudness_max: p.loud, timbre: tone(p.k) });
  t += p.len;
}
const map = buildSongMap({ sections, segments, beats: [{ start: 0 }, { start: 0.5 }], bars: [{ start: 0 }] });
assert.deepEqual(map.sections.map((s) => letter(s.group)).join(""), "ABCBCD", "repeated parts share a letter");
assert.equal(map.hook, 2, "hook is the first loud repeated part");
assert.equal(snap(0.4, map.beats), 0.5);
assert.equal(snap(3, []), 3);
assert.equal(findHook([]), -1);
const opensWithHook = [
  { start: 0, end: 20, group: 0, loudness: -5 },
  { start: 20, end: 40, group: 1, loudness: -12 },
  { start: 40, end: 60, group: 0, loudness: -5 },
];
assert.equal(findHook(opensWithHook), 2, "hook that opens the song jumps to its next appearance");
assert.equal(findHook([{ start: 0, end: 5, group: 0, loudness: -5 }]), -1, "no hook in very short songs");

// Real tracks captured from the live client (not committed): print the map for a manual sanity check.
const local = new URL("./fixtures/local.json", import.meta.url);
if (existsSync(local)) {
  for (const tr of JSON.parse(readFileSync(local, "utf8"))) {
    if (!tr.sections) continue;
    const m = buildSongMap(tr);
    assert.ok(m.hook >= 0 && m.hook < m.sections.length);
    const fmt = (x: number) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, "0")}`;
    console.log(tr.name.padEnd(42).slice(0, 42), m.sections.map((s, i) => `${letter(s.group)}${i === m.hook ? "*" : ""}`).join(" "), " hook@" + fmt(m.sections[m.hook].start), m.sections.map((s) => s.loudness.toFixed(0)).join(","));
  }
}
console.log("analysis ok");
