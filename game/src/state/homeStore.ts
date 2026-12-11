// What the home screen remembers (owner, 2026-12-11): the climb PLAY starts, each world's
// fastest finished atlas climb, shown on the ATLAS tile, and whether the Rate star was used.
// Namespaced keys, versioned JSON,
// validated on read; blocked storage never crashes (the choice then lasts the session). No
// imports, so it can be unit-tested (tests/homeStore.test.ts).

export const CLIMB_MODE_KEY = 'one-more-step:climb-mode';
export const ATLAS_TIMES_KEY = 'one-more-step:atlas-times';
export const RATE_OPENED_KEY = 'one-more-step:rate-opened';
export const GUIDE_KEY = 'one-more-step:home-guide';
export const TOURS_KEY = 'one-more-step:tours';
const VERSION = 1;
const MODES = ['atlas', 'endless', 'custom'] as const;
export type ClimbMode = (typeof MODES)[number];

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStorage(): KeyValueStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function read(key: string, storage: KeyValueStorage | null): Record<string, unknown> | null {
  try {
    const value = JSON.parse(storage?.getItem(key) ?? 'null') as Record<string, unknown> | null;
    return value && typeof value === 'object' && value.v === VERSION ? value : null;
  } catch {
    return null;
  }
}

function write(key: string, value: object, storage: KeyValueStorage | null): void {
  try {
    storage?.setItem(key, JSON.stringify({ v: VERSION, ...value }));
  } catch {
    // The session's copy holds it.
  }
}

let sessionMode: ClimbMode | null = null;

export function savedClimbMode(storage: KeyValueStorage | null = defaultStorage()): ClimbMode | null {
  const mode = read(CLIMB_MODE_KEY, storage)?.mode;
  return MODES.find((m) => m === mode) ?? sessionMode;
}

export function saveClimbMode(mode: ClimbMode, storage: KeyValueStorage | null = defaultStorage()): void {
  sessionMode = mode;
  write(CLIMB_MODE_KEY, { mode }, storage);
}

// What PLAY starts: the atlas until it is found; then the last one picked, else endless.
// A custom challenge needs the internet.
export function playMode(found: boolean, online: boolean, saved: ClimbMode | null): ClimbMode {
  if (!found) return 'atlas';
  if (saved === 'custom' && !online) return 'endless';
  return saved ?? 'endless';
}

function atlasTimes(storage: KeyValueStorage | null): Record<string, number> {
  const worlds = read(ATLAS_TIMES_KEY, storage)?.worlds;
  if (!worlds || typeof worlds !== 'object') return {};
  return Object.fromEntries(Object.entries(worlds).filter((e): e is [string, number] => typeof e[1] === 'number' && Number.isFinite(e[1]) && e[1] > 0));
}

export function atlasBestTime(world: string, storage: KeyValueStorage | null = defaultStorage()): number | null {
  return atlasTimes(storage)[world] ?? null;
}

// Kept only when faster than what is there. Returns the time that was just beaten, or null.
// `world` is a world's id, or a custom climb version's board id.
export function noteAtlasTime(world: string, ms: number, storage: KeyValueStorage | null = defaultStorage()): number | null {
  if (!(ms > 0)) return null;
  const times = atlasTimes(storage);
  const best = times[world];
  if (best !== undefined && best <= Math.floor(ms)) return null;
  write(ATLAS_TIMES_KEY, { worlds: { ...times, [world]: Math.floor(ms) } }, storage);
  return best ?? null;
}

let sessionRateOpened = false;

export function rateOpened(storage: KeyValueStorage | null = defaultStorage()): boolean {
  return read(RATE_OPENED_KEY, storage) !== null || sessionRateOpened;
}

export function noteRateOpened(storage: KeyValueStorage | null = defaultStorage()): void {
  sessionRateOpened = true;
  write(RATE_OPENED_KEY, {}, storage);
}

let sessionGuideSeen = false;

// The wisp's tour of the home screen: shown once, and again after "Show tips again".
export function guideSeen(storage: KeyValueStorage | null = defaultStorage()): boolean {
  const done = read(GUIDE_KEY, storage)?.done;
  return typeof done === 'boolean' ? done : sessionGuideSeen;
}

export function setGuideSeen(done: boolean, storage: KeyValueStorage | null = defaultStorage()): void {
  sessionGuideSeen = done;
  write(GUIDE_KEY, { done }, storage);
}

// The wisp's other tours (owner, 2026-12-11): each shown once, and again after "Show tips again".
export type Tour = 'challenge' | 'maker' | 'editor' | 'builder';

let sessionTours: Tour[] = [];

function tours(storage: KeyValueStorage | null): Tour[] {
  const done = read(TOURS_KEY, storage)?.done;
  return Array.isArray(done) ? (done as Tour[]) : sessionTours;
}

export function tourSeen(tour: Tour, storage: KeyValueStorage | null = defaultStorage()): boolean {
  return tours(storage).includes(tour);
}

export function noteTour(tour: Tour, storage: KeyValueStorage | null = defaultStorage()): void {
  sessionTours = [...new Set([...tours(storage), tour])];
  write(TOURS_KEY, { done: sessionTours }, storage);
}

export function resetTours(storage: KeyValueStorage | null = defaultStorage()): void {
  sessionTours = [];
  write(TOURS_KEY, { done: [] }, storage);
}
