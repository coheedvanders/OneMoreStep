// The player's best height (GAME_DESIGN.md §2 Core loop), saved locally like the
// selected pet: one namespaced key, a versioned JSON value, validated on read.
// Missing, invalid, or inaccessible storage (private mode, blocked storage, thrown
// exceptions) means "no record" and never crashes. No imports, so the read/validate
// logic can be unit-tested outside the game (tests/bestHeightStore.test.ts).

export const BEST_HEIGHT_KEY = 'one-more-step:best-height';
const VERSION = 1;
// Anything above this is treated as corrupt (World 1 is a few thousand px tall).
const MAX_HEIGHT_PX = 1_000_000;

// Height in world pixels above the start of the climb, or null for "no record".
export function parseBestHeight(raw: string | null): number | null {
  if (raw === null) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return null;
    const { v, heightPx } = value as { v?: unknown; heightPx?: unknown };
    if (v !== VERSION || typeof heightPx !== 'number' || !Number.isFinite(heightPx)) return null;
    return heightPx >= 0 && heightPx <= MAX_HEIGHT_PX ? heightPx : null;
  } catch {
    return null;
  }
}

export function serializeBestHeight(heightPx: number): string {
  return JSON.stringify({ v: VERSION, heightPx: Math.round(heightPx) });
}

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStorage(): KeyValueStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadBestHeight(storage: KeyValueStorage | null = defaultStorage()): number | null {
  try {
    return parseBestHeight(storage?.getItem(BEST_HEIGHT_KEY) ?? null);
  } catch {
    return null;
  }
}

// Returns false if the value could not be saved (the game carries on either way).
export function saveBestHeight(heightPx: number, storage: KeyValueStorage | null = defaultStorage()): boolean {
  if (!storage || !Number.isFinite(heightPx) || heightPx < 0) return false;
  try {
    storage.setItem(BEST_HEIGHT_KEY, serializeBestHeight(heightPx));
    return true;
  } catch {
    return false;
  }
}
