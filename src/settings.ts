// User settings and saved start/end points, kept in Spicetify.LocalStorage.

export type Snap = "beat" | "bar" | "off";

export interface Settings {
  showSections: boolean;
  markHook: boolean;
  clickToJump: boolean;
  snap: Snap;
  useTrims: boolean;
  shortcuts: boolean;
}

export const DEFAULTS: Settings = {
  showSections: true,
  markHook: true,
  clickToJump: true,
  snap: "beat",
  useTrims: true,
  shortcuts: true,
};

export interface Trim { start?: number; end?: number } // ms

const SETTINGS_KEY = "hookline:settings";
const TRIMS_KEY = "hookline:trims";

function read<T>(key: string, fallback: T): T {
  try {
    const raw = Spicetify.LocalStorage.get(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback; // corrupt value: fall back instead of breaking the client
  }
}

let current: Settings = read(SETTINGS_KEY, DEFAULTS);
const listeners = new Set<(s: Settings) => void>();

export const getSettings = () => current;

export function setSettings(patch: Partial<Settings>) {
  current = { ...current, ...patch };
  Spicetify.LocalStorage.set(SETTINGS_KEY, JSON.stringify(current));
  listeners.forEach((fn) => fn(current));
}

export function onSettings(fn: (s: Settings) => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

let trims: Record<string, Trim> = read(TRIMS_KEY, {});

export const getTrim = (uri: string): Trim | undefined => trims[uri];
export const trimCount = () => Object.keys(trims).length;

export function setTrim(uri: string, patch: Partial<Trim>) {
  const next = { ...trims[uri], ...patch };
  if (next.start == null) delete next.start;
  if (next.end == null) delete next.end;
  trims = { ...trims };
  if (next.start == null && next.end == null) delete trims[uri];
  else trims[uri] = next;
  Spicetify.LocalStorage.set(TRIMS_KEY, JSON.stringify(trims));
  listeners.forEach((fn) => fn(current));
}

export function clearTrims() {
  trims = {};
  Spicetify.LocalStorage.set(TRIMS_KEY, "{}");
  listeners.forEach((fn) => fn(current));
}
