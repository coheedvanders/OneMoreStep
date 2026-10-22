// The player's best score: the highest platform number reached (GAME_DESIGN.md §2,
// revised 2026-10-22), saved locally like the selected pet: one namespaced key, a
// versioned JSON value, validated on read. Missing, invalid, or inaccessible
// storage (private mode, blocked storage, thrown exceptions) means "no record" and
// never crashes. No imports, so the read/validate logic can be unit-tested outside
// the game (tests/bestPlatformStore.test.ts). Replaces the earlier best-height store.

export const BEST_PLATFORM_KEY = 'one-more-step:best-platform';
const VERSION = 1;
// Anything above this is treated as corrupt.
const MAX_PLATFORM = 10_000_000;

export function parseBestPlatform(raw: string | null): number | null {
  if (raw === null) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return null;
    const { v, platform } = value as { v?: unknown; platform?: unknown };
    if (v !== VERSION || typeof platform !== 'number' || !Number.isInteger(platform)) return null;
    return platform >= 1 && platform <= MAX_PLATFORM ? platform : null;
  } catch {
    return null;
  }
}

export function serializeBestPlatform(platform: number): string {
  return JSON.stringify({ v: VERSION, platform: Math.floor(platform) });
}

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStorage(): KeyValueStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadBestPlatform(storage: KeyValueStorage | null = defaultStorage()): number | null {
  try {
    return parseBestPlatform(storage?.getItem(BEST_PLATFORM_KEY) ?? null);
  } catch {
    return null;
  }
}

// Returns false if the value could not be saved (the game carries on either way).
export function saveBestPlatform(platform: number, storage: KeyValueStorage | null = defaultStorage()): boolean {
  if (!storage || !Number.isInteger(platform) || platform < 1) return false;
  try {
    storage.setItem(BEST_PLATFORM_KEY, serializeBestPlatform(platform));
    return true;
  } catch {
    return false;
  }
}
