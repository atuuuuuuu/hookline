// Song structure from Spotify's audio analysis: group sections that sound alike
// (same letter = same part of the song) and guess which part is the hook.

export interface RawSection { start: number; duration: number; loudness: number }
export interface RawSegment { start: number; duration: number; loudness_max: number; timbre: number[] }
export interface AudioData { sections: RawSection[]; segments: RawSegment[]; beats: { start: number }[]; bars: { start: number }[] }

export interface Section {
  start: number; // seconds
  end: number;
  group: number; // 0 = A, 1 = B, ...
  loudness: number; // mean segment peak, dB
}

export interface SongMap {
  sections: Section[];
  hook: number; // index into sections, -1 if none
  beats: number[]; // seconds
  bars: number[];
}

const SAME_PART = 0.55; // cosine similarity of normalized timbre needed to call two sections the same part
const MIN_HOOK_SECONDS = 8;

function meanTimbre(seg: RawSegment[], from: number, to: number): { vec: number[]; loud: number } {
  const vec = new Array(11).fill(0);
  let loud = 0;
  let weight = 0;
  for (const s of seg) {
    if (s.start < from || s.start >= to) continue;
    const w = s.duration;
    for (let i = 1; i < 12; i++) vec[i - 1] += (s.timbre[i] ?? 0) * w; // timbre[0] is loudness, skip it
    loud += s.loudness_max * w;
    weight += w;
  }
  if (!weight) return { vec, loud: -60 };
  return { vec: vec.map((v) => v / weight), loud: loud / weight };
}

function cosine(a: number[], b: number[]): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

export function buildSongMap(data: AudioData): SongMap {
  const raw = data.sections ?? [];
  const stats = raw.map((s) => meanTimbre(data.segments ?? [], s.start, s.start + s.duration));

  // z-normalize each timbre dimension across sections so similarity compares how sections differ from each other
  const dims = 11;
  const z = stats.map((s) => s.vec.slice());
  for (let d = 0; d < dims; d++) {
    const col = stats.map((s) => s.vec[d]);
    const mean = col.reduce((a, b) => a + b, 0) / (col.length || 1);
    const sd = Math.sqrt(col.reduce((a, b) => a + (b - mean) ** 2, 0) / (col.length || 1)) || 1;
    z.forEach((v) => (v[d] = (v[d] - mean) / sd));
  }

  // greedy grouping: join the most similar earlier group if it is similar enough
  const groupVecs: number[][] = [];
  const groupSize: number[] = [];
  const groupOf: number[] = [];
  z.forEach((v) => {
    let best = -1, bestSim = SAME_PART;
    groupVecs.forEach((g, gi) => { const sim = cosine(v, g); if (sim >= bestSim) { best = gi; bestSim = sim; } });
    if (best < 0) { groupVecs.push(v.slice()); groupSize.push(1); groupOf.push(groupVecs.length - 1); return; }
    const n = ++groupSize[best];
    groupVecs[best] = groupVecs[best].map((x, i) => x + (v[i] - x) / n);
    groupOf.push(best);
  });

  const sections: Section[] = raw.map((s, i) => ({ start: s.start, end: s.start + s.duration, group: groupOf[i], loudness: stats[i].loud }));
  return { sections, hook: findHook(sections), beats: (data.beats ?? []).map((b) => b.start), bars: (data.bars ?? []).map((b) => b.start) };
}

// The hook is the loudest part that comes back at least twice; we jump to its first full-length appearance.
export function findHook(sections: Section[]): number {
  const long = sections.map((s, i) => ({ s, i })).filter(({ s }) => s.end - s.start >= MIN_HOOK_SECONDS);
  if (!long.length) return -1;
  const byGroup = new Map<number, { i: number; loud: number }[]>();
  for (const { s, i } of long) byGroup.set(s.group, [...(byGroup.get(s.group) ?? []), { i, loud: s.loudness }]);
  let best: { i: number; loud: number } | null = null;
  for (const members of byGroup.values()) {
    if (members.length < 2) continue;
    const loud = members.reduce((a, m) => a + m.loud, 0) / members.length;
    // a hook that opens the song is useless to jump to, so use its next appearance
    const first = members[0].i === 0 ? members[1].i : members[0].i;
    if (!best || loud > best.loud) best = { i: first, loud };
  }
  if (best) return best.i;
  // nothing repeats: take the loudest long section that is not the intro
  const pool = long.filter(({ i }) => i > 0);
  const pick = (pool.length ? pool : long).reduce((a, b) => (b.s.loudness > a.s.loudness ? b : a));
  return pick.i;
}

// Nearest beat or bar start to t (seconds); returns t if there is no grid.
export function snap(t: number, grid: number[]): number {
  let best = t, dist = Infinity;
  for (const g of grid) { const d = Math.abs(g - t); if (d < dist) { dist = d; best = g; } }
  return best;
}

export const letter = (group: number) => String.fromCharCode(65 + (group % 26));
