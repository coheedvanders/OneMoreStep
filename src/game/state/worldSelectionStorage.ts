// Local persistence for the selected world (owner, 2026-10-22), like the selected
// pet: one namespaced key, a versioned JSON value, validated against the ids passed
// in. Missing, invalid, or inaccessible storage means "no previous selection" and
// never crashes. No runtime imports, so it can be unit-tested outside the game
// (tests/worldSelectionStorage.test.ts).

export const SELECTED_WORLD_KEY = 'one-more-step:selected-world';
const VERSION = 1;

// The stored world id if it is one of validIds, else null.
export function parseSelectedWorld(raw: string | null, validIds: readonly string[]): string | null {
  if (raw === null) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return null;
    const { v, world } = value as { v?: unknown; world?: unknown };
    if (v !== VERSION || typeof world !== 'string') return null;
    return validIds.includes(world) ? world : null;
  } catch {
    return null;
  }
}

export function serializeSelectedWorld(world: string): string {
  return JSON.stringify({ v: VERSION, world });
}

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStorage(): KeyValueStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadSelectedWorld(validIds: readonly string[], storage: KeyValueStorage | null = defaultStorage()): string | null {
  try {
    return parseSelectedWorld(storage?.getItem(SELECTED_WORLD_KEY) ?? null, validIds);
  } catch {
    return null;
  }
}

// Returns false if the value could not be saved (the game carries on either way).
export function saveSelectedWorld(world: string, storage: KeyValueStorage | null = defaultStorage()): boolean {
  if (!storage) return false;
  try {
    storage.setItem(SELECTED_WORLD_KEY, serializeSelectedWorld(world));
    return true;
  } catch {
    return false;
  }
}
