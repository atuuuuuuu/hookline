import { buildSongMap, letter, snap, Section, SongMap } from "./analysis";
import { ICON } from "./icon";
import { MenuEntry, closeMenu, openMenu } from "./menu";
import { getSettings, getTrim, onSettings, setTrim } from "./settings";
import { MOD, openSettings } from "./settingsModal";

const TAG = "[Hookline]";
const warn = (...a: unknown[]) => console.warn(TAG, ...a);
const notify = (msg: string, isError = false) => Spicetify.showNotification?.(msg, isError);

// shades for song parts; repeated parts share one
const TONES = [0.32, 0.58, 0.44, 0.7, 0.38, 0.52, 0.64, 0.48];
const MIN_LOOP_MS = 500;
const CACHE_MAX = 50;

let uri: string | null = null;
let map: SongMap | null = null;
let loop: { a: number; b: number } | null = null;
let last = 0; // progress at the previous tick, ms
let seekedAt = 0;
const cache = new Map<string, SongMap | null>();

let layer: HTMLDivElement | null = null;
let segs: HTMLDivElement[] = [];
let trimZones: HTMLDivElement[] = [];
let nowIndex = -1;
let tip: HTMLDivElement | null = null;
let button: HTMLButtonElement | null = null;
let tippy: { setContent(c: string): void } | null = null;
let fallbackButton: Spicetify.Playbar.Button | null = null;
const hooked = new WeakSet<Element>();

const container = () => document.querySelector<HTMLElement>('[data-testid="playback-progressbar"]');
const bar = () => document.querySelector<HTMLElement>('[data-testid="progress-bar"]');
const duration = () => Spicetify.Player.getDuration() || 0;
const fmt = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
const pct = (ms: number) => `${Math.min(100, Math.max(0, (ms / (duration() || 1)) * 100))}%`;

function seekTo(ms: number) {
  seekedAt = Date.now();
  Spicetify.Player.seek(Math.max(0, Math.round(ms))); // integer ms: Spicetify reads 0..1 floats as a percentage
}

const sectionAt = (ms: number): Section | undefined => map?.sections.find((s) => ms / 1000 >= s.start && ms / 1000 < s.end);

function timeAtX(clientX: number, snapped = true) {
  const r = bar()!.getBoundingClientRect();
  const ms = Math.min(1, Math.max(0, (clientX - r.left) / r.width)) * duration();
  const mode = getSettings().snap;
  if (!snapped || !map || mode === "off") return Math.round(ms);
  return Math.round(snap(ms / 1000, mode === "bar" ? map.bars : map.beats) * 1000);
}

// ---------- loops ----------

function setLoop(a: number, b: number, announce = true) {
  a = Math.max(0, a);
  b = Math.min(duration(), b);
  if (b - a < MIN_LOOP_MS) return notify("That loop is too short. Pick a longer stretch.", true);
  loop = { a, b };
  const p = Spicetify.Player.getProgress();
  if (p < a || p >= b) seekTo(a);
  last = Math.max(a, Math.min(p, b - 1));
  render();
  updateButton();
  if (announce) notify(`Looping ${fmt(a)} – ${fmt(b)}`);
}

function clearLoop() {
  if (!loop) return;
  loop = null;
  render();
  updateButton();
  notify("Loop off");
}

export function toggleLoop() {
  if (loop) return clearLoop();
  if (!uri) return;
  const sec = sectionAt(Spicetify.Player.getProgress());
  if (!sec) return notify("Hookline can't see the parts of this song. Right-click the progress bar to set a loop.");
  setLoop(sec.start * 1000, sec.end * 1000, false);
  notify(`Looping part ${letter(sec.group)} (${fmt(sec.start * 1000)} – ${fmt(sec.end * 1000)})`);
}

export function jumpToHook() {
  if (!map || map.hook < 0) return notify("No hook found for this song.");
  seekTo(map.sections[map.hook].start * 1000);
  notify("Jumped to the hook");
}

// ---------- track changes ----------

async function onSong() {
  const item = Spicetify.Player.data?.item;
  const next = item?.uri?.startsWith("spotify:track:") ? item.uri : null; // episodes, ads and local files have no analysis
  if (next !== uri) loop = null;
  uri = next;
  map = uri ? cache.get(uri) ?? null : null;
  last = 0;
  render();
  updateButton();
  if (!uri || cache.has(uri) || typeof Spicetify.getAudioData !== "function") return;
  const want = uri;
  try {
    const data = await Spicetify.getAudioData(want);
    const m = data?.sections?.length ? buildSongMap(data) : null;
    cache.set(want, m);
    if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value!);
    if (uri === want) { map = m; render(); }
  } catch (e) {
    cache.set(want, null);
    warn("no song parts for this track, map hidden:", e);
  }
}

// ---------- playback engine ----------

function tick() {
  ensureLayer();
  ensureButton();
  if (!uri) return;
  const p = Spicetify.Player.getProgress();
  const settling = Date.now() - seekedAt < 500; // progress lags right after a seek
  if (Spicetify.Player.isPlaying() && !settling) {
    if (loop) {
      // only loop when playback reached the end naturally from inside the loop, not after a scrub past it
      if (last >= loop.a - 250 && last < loop.b && p >= loop.b - 40) { seekTo(loop.a); last = loop.a; return; }
    } else if (getSettings().useTrims) {
      const t = getTrim(uri);
      if (t?.start != null && p < 1500 && p < t.start - 500) { seekTo(t.start); last = t.start; return; }
      if (t?.end != null && last < t.end && p >= t.end && p - last < 2000) {
        if (Spicetify.Player.getRepeat() === 2) seekTo(t.start ?? 0);
        else Spicetify.Player.next();
        last = p;
        return;
      }
    }
  }
  markNow(p);
  last = p;
}

// ---------- drawing on the progress bar ----------

function ensureLayer() {
  const c = container(); // the bar itself clips overflow, so draw on its parent
  if (!c || !bar()) return;
  if (!hooked.has(c)) {
    hooked.add(c);
    c.addEventListener("contextmenu", onBarMenu);
  }
  if (layer?.parentElement === c) return;
  layer = document.createElement("div");
  layer.className = "hookline-layer";
  if (getComputedStyle(c).position === "static") c.style.position = "relative";
  c.append(layer);
  render();
}

const stop = (e: Event) => e.stopPropagation(); // keep our clicks from seeking Spotify's bar
function guard(el: HTMLElement) {
  for (const t of ["pointerdown", "mousedown", "click"]) el.addEventListener(t, stop);
}

function el(cls: string, parent: HTMLElement) {
  const d = document.createElement("div");
  d.className = cls;
  parent.append(d);
  return d;
}

function showTip(target: HTMLElement, text: string) {
  tip ??= Object.assign(document.createElement("div"), { className: "hl-tip encore-text encore-text-body-small" });
  tip.textContent = text;
  document.body.append(tip);
  const r = target.getBoundingClientRect();
  const w = tip.getBoundingClientRect().width;
  tip.style.left = `${Math.max(8, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 8))}px`;
  tip.style.top = `${r.top - 34}px`;
}
const hideTip = () => tip?.remove();

function withTip(node: HTMLElement, text: () => string) {
  node.addEventListener("mouseenter", () => showTip(node, text()));
  node.addEventListener("mouseleave", hideTip);
}

function render() {
  if (!layer) return;
  layer.replaceChildren();
  trimZones.forEach((z) => z.remove());
  trimZones = [];
  segs = [];
  nowIndex = -1;
  hideTip();
  const d = duration();
  if (!uri || !d) return;
  const s = getSettings();

  if (s.showSections && map) {
    const strip = el("hl-strip", layer);
    const hookGroup = s.markHook && map.hook >= 0 ? map.sections[map.hook].group : -1;
    map.sections.forEach((sec, i) => {
      const seg = el("hl-sec", strip);
      seg.style.left = pct(sec.start * 1000);
      seg.style.width = `calc(${pct((sec.end - sec.start) * 1000)} - 2px)`;
      seg.style.setProperty("--hl-tone", String(TONES[sec.group % TONES.length]));
      const isHook = sec.group === hookGroup;
      seg.classList.toggle("is-hook", isHook);
      seg.classList.toggle("is-static", !s.clickToJump);
      guard(seg);
      if (s.clickToJump) seg.addEventListener("click", () => seekTo(sec.start * 1000));
      withTip(seg, () => `Part ${letter(sec.group)}${isHook ? " · Hook" : ""} · ${fmt(sec.start * 1000)} – ${fmt(sec.end * 1000)}`);
      segs[i] = seg;
    });
  }

  // cut-off parts sit inside Spotify's bar, under its playhead knob
  const t = s.useTrims ? getTrim(uri) : undefined;
  const host = bar()?.querySelector<HTMLElement>('[data-testid="progress-bar-background"]') ?? layer;
  const knob = host.querySelector('[data-testid="progress-bar-handle"]');
  const zone = (left: string, width: string) => {
    const z = document.createElement("div");
    z.className = "hl-trim";
    z.style.left = left;
    z.style.width = width;
    host.insertBefore(z, knob && knob.parentElement === host ? knob : null);
    trimZones.push(z);
  };
  if (t?.start != null) zone("0", pct(t.start));
  if (t?.end != null) zone(pct(t.end), pct(d - t.end));

  if (loop) {
    const band = el("hl-loop", layer);
    const ha = el("hl-handle", layer);
    const hb = el("hl-handle", layer);
    const place = () => {
      band.style.left = pct(loop!.a);
      band.style.width = pct(loop!.b - loop!.a);
      ha.style.left = pct(loop!.a);
      hb.style.left = pct(loop!.b);
    };
    place();
    for (const [h, side] of [[ha, "a"], [hb, "b"]] as const) {
      guard(h);
      withTip(h, () => `Loop ${side === "a" ? "start" : "end"} · ${fmt(loop![side])} · drag to move`);
      h.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        h.setPointerCapture(e.pointerId);
        const move = (ev: PointerEvent) => {
          if (!loop) return;
          const ms = timeAtX(ev.clientX);
          if (side === "a") loop.a = Math.min(ms, loop.b - MIN_LOOP_MS);
          else loop.b = Math.max(ms, loop.a + MIN_LOOP_MS);
          place();
          showTip(h, `Loop ${side === "a" ? "start" : "end"} · ${fmt(loop[side])}`);
        };
        const up = () => {
          h.removeEventListener("pointermove", move);
          h.removeEventListener("pointerup", up);
          h.removeEventListener("pointercancel", up);
          hideTip();
          if (loop) setLoop(loop.a, loop.b, false);
        };
        h.addEventListener("pointermove", move);
        h.addEventListener("pointerup", up);
        h.addEventListener("pointercancel", up);
      });
    }
  }
  markNow(Spicetify.Player.getProgress());
}

function markNow(p: number) {
  if (!segs.length || !map) return;
  const i = map.sections.findIndex((s) => p / 1000 >= s.start && p / 1000 < s.end);
  if (i === nowIndex) return;
  segs[nowIndex]?.classList.remove("is-now");
  segs[i]?.classList.add("is-now");
  nowIndex = i;
}

// ---------- right-click menu ----------

function onBarMenu(e: MouseEvent) {
  if (!uri || !bar()) return;
  e.preventDefault();
  e.stopPropagation();
  hideTip();
  const t = timeAtX(e.clientX);
  const sec = sectionAt(timeAtX(e.clientX, false));
  const s = getSettings();
  const trim = getTrim(uri);
  const items: MenuEntry[] = [];

  if (sec) items.push({ label: `Loop part ${letter(sec.group)} (${fmt(sec.start * 1000)} – ${fmt(sec.end * 1000)})`, run: () => setLoop(sec.start * 1000, sec.end * 1000) });
  items.push(
    { label: loop ? `Move loop start to ${fmt(t)}` : `Start a loop at ${fmt(t)}`, run: () => setLoop(t, loop ? loop.b : sec ? sec.end * 1000 : t + 15000) },
    { label: loop ? `Move loop end to ${fmt(t)}` : `End a loop at ${fmt(t)}`, run: () => setLoop(loop ? loop.a : sec ? sec.start * 1000 : t - 15000, t) },
  );
  if (loop) items.push({ label: "Stop looping", run: clearLoop });
  if (map && map.hook >= 0) items.push("divider", { label: "Jump to the hook", run: jumpToHook });
  if (s.useTrims) {
    const u = uri;
    items.push(
      "divider",
      {
        label: `Start this song at ${fmt(t)}`,
        run: () => {
          if (trim?.end != null && t >= trim.end) return notify("The start has to come before the end point.", true);
          setTrim(u, { start: t });
          notify(`This song now starts at ${fmt(t)}`);
        },
      },
      {
        label: `End this song at ${fmt(t)}`,
        run: () => {
          if (trim?.start != null && t <= trim.start) return notify("The end has to come after the start point.", true);
          setTrim(u, { end: t });
          notify(`This song now ends at ${fmt(t)}`);
        },
      },
    );
    if (trim) items.push({ label: "Remove start and end points", run: () => { setTrim(u, { start: undefined, end: undefined }); notify("Start and end points removed"); } });
  }
  items.push("divider", { label: "Hookline settings", run: openSettings });
  openMenu(e.clientX, e.clientY - 8, items);
}

// ---------- playbar button ----------

const buttonLabel = () => (loop ? `Stop looping (${MOD}L)` : `Loop the part that's playing (${MOD}L)`);

function updateButton() {
  if (fallbackButton) {
    fallbackButton.active = !!loop;
    fallbackButton.disabled = !uri;
    fallbackButton.label = buttonLabel();
  }
  if (!button) return;
  button.classList.toggle("is-active", !!loop);
  button.disabled = !uri;
  button.setAttribute("aria-pressed", String(!!loop));
  button.setAttribute("aria-label", buttonLabel());
  tippy ? tippy.setContent(buttonLabel()) : (button.title = buttonLabel());
}

// Spotify 1.3.x dropped the container Spicetify.Playbar.Button mounts into, so sit next to Spotify's
// own lyrics/queue buttons instead and copy their classes for a native look.
const ANCHOR = '[data-testid="lyrics-button"], [data-testid="control-button-queue"]';
function ensureButton() {
  const anchor = document.querySelector<HTMLElement>(ANCHOR);
  if (!anchor) return;
  if (button?.isConnected && button.nextElementSibling === anchor) return;
  if (!button) {
    button = document.createElement("button");
    button.innerHTML = ICON;
    button.addEventListener("click", toggleLoop);
    const T = (Spicetify as any).Tippy;
    if (typeof T === "function") tippy = T(button, { content: buttonLabel(), ...(Spicetify as any).TippyProps });
  }
  button.className = `${anchor.className} hl-playbar-btn`.replace(/\S*active\S*/gi, "");
  anchor.before(button);
  updateButton();
}

// ---------- shortcuts ----------

const KEYS = [
  [{ key: "l", alt: true }, toggleLoop],
  [{ key: "h", alt: true }, jumpToHook],
] as const;
let shortcutsOn = false;
function syncShortcuts(on: boolean) {
  const kb = Spicetify.Keyboard;
  if (on === shortcutsOn || typeof kb?.registerShortcut !== "function") return;
  for (const [keys, fn] of KEYS) on ? kb.registerShortcut(keys, fn) : kb._deregisterShortcut?.(keys);
  shortcutsOn = on;
}

// ---------- start ----------

export function start() {
  const P = Spicetify.Player;
  if (typeof Spicetify.getAudioData !== "function") warn("Spicetify.getAudioData is missing: song parts and the hook are off. Loops and start/end points still work.");

  P.addEventListener("songchange", () => { closeMenu(); void onSong(); });
  void onSong();
  setInterval(tick, 50);
  onSettings((s) => { render(); syncShortcuts(s.shortcuts); });
  syncShortcuts(getSettings().shortcuts);

  // give Spotify a few seconds to render its playbar, then fall back to Spicetify's own button slot
  setTimeout(() => {
    if (button?.isConnected) return;
    if (typeof Spicetify.Playbar?.Button === "function") {
      fallbackButton = new Spicetify.Playbar.Button(buttonLabel(), ICON, toggleLoop, false, false);
      updateButton();
    } else warn("no place for the playbar button: use the right-click menu or shortcuts.");
  }, 8000);

  if (typeof Spicetify.Menu?.Item === "function" && typeof Spicetify.PopupModal?.display === "function") new Spicetify.Menu.Item("Hookline", false, openSettings, ICON).register();
  else warn("Spicetify.Menu or PopupModal is missing: open settings by right-clicking the progress bar.");

  window.addEventListener("resize", render);
}
