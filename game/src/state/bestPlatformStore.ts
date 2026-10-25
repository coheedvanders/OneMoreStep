// The player's best score in each world: the highest platform number reached
// (GAME_DESIGN.md §2, revised 2026-10-22), saved locally like the selected pet: one
// namespaced key, a versioned JSON value, validated on read. Missing, invalid, or
// inaccessible storage (private mode, blocked storage, thrown exceptions) means "no
// record" and never crashes. No imports, so the read/validate logic can be
// unit-tested outside the game (tests/bestPlatformStore.test.ts).
//
// Version 2 (2026-10-22, worlds): {"v":2,"worlds":{"<world id>":<platform>}}. A
// version 1 value ({"v":1,"platform":n}) was saved when The Sprout Trail was the
// only world, so it is read as that world's best (the caller names it).

export const BEST_PLATFORM_KEY = 'one-more-step:best-platform';
const VERSION = 2;
// Anything above this is treated as corrupt.
const MAX_PLATFORM = 10_000_000;

export type BestPlatforms = Record<string, number>;

const validPlatform = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= MAX_PLATFORM;

// Every world's best; invalid entries are dropped. legacyWorld receives a version 1 value.
export function parseBestPlatforms(raw: string | null, legacyWorld: string): BestPlatforms {
  if (raw === null) return {};
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
    const { v, platform, worlds } = value as { v?: unknown; platform?: unknown; worlds?: unknown };
    if (v === 1) return validPlatform(platform) ? { [legacyWorld]: platform } : {};
    if (v !== VERSION || typeof worlds !== 'object' || worlds === null || Array.isArray(worlds)) return {};
    const best: BestPlatforms = {};
    for (const [world, n] of Object.entries(worlds)) if (validPlatform(n)) best[world] = n;
    return best;
  } catch {
    return {};
  }
}

export function serializeBestPlatforms(best: BestPlatforms): string {
  return JSON.stringify({ v: VERSION, worlds: best });
}

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStorage(): KeyValueStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadBestPlatforms(legacyWorld: string, storage: KeyValueStorage | null = defaultStorage()): BestPlatforms {
  try {
    return parseBestPlatforms(storage?.getItem(BEST_PLATFORM_KEY) ?? null, legacyWorld);
  } catch {
    return {};
  }
}

export function loadBestPlatform(world: string, legacyWorld: string, storage: KeyValueStorage | null = defaultStorage()): number | null {
  return loadBestPlatforms(legacyWorld, storage)[world] ?? null;
}

// Save one world's best, keeping the others. Returns false if the value could not be
// saved (the game carries on either way).
export function saveBestPlatform(world: string, platform: number, legacyWorld: string, storage: KeyValueStorage | null = defaultStorage()): boolean {
  if (!storage || !validPlatform(platform) || !world) return false;
  try {
    const best = loadBestPlatforms(legacyWorld, storage);
    best[world] = platform;
    storage.setItem(BEST_PLATFORM_KEY, serializeBestPlatforms(best));
    return true;
  } catch {
    return false;
  }
}
