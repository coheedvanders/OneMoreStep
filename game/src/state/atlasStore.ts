// The worlds whose atlas the player has found (owner, 2026-10-26): finding it at the top
// of a world's atlas climb unlocks that world's endless climbs and the menu's Open atlas.
// Saved locally like the selected pet: one namespaced key, a versioned JSON value,
// validated on read. Missing, invalid or inaccessible storage means "none found" and
// never crashes; in that case a find still holds for the session. No imports, so it can
// be unit-tested (tests/atlasStore.test.ts).

export const ATLAS_KEY = 'one-more-step:atlases';
const VERSION = 1;
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function parseAtlases(raw: string | null): Set<string> | null {
  if (raw === null) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return null;
    const { v, worlds } = value as { v?: unknown; worlds?: unknown };
    if (v !== VERSION || !Array.isArray(worlds)) return null;
    return new Set(worlds.filter((w): w is string => typeof w === 'string' && ID.test(w)));
  } catch {
    return null;
  }
}

export function serializeAtlases(worlds: Iterable<string>): string {
  return JSON.stringify({ v: VERSION, worlds: [...new Set(worlds)].sort() });
}

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStorage(): KeyValueStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

// Found this session (kept when storage is blocked).
const session = new Set<string>();

export function hasAtlas(world: string, storage: KeyValueStorage | null = defaultStorage()): boolean {
  if (session.has(world)) return true;
  try {
    return parseAtlases(storage?.getItem(ATLAS_KEY) ?? null)?.has(world) ?? false;
  } catch {
    return false;
  }
}

// Remember the world's atlas as found. Returns false if it could not be saved.
export function markAtlasFound(world: string, storage: KeyValueStorage | null = defaultStorage()): boolean {
  session.add(world);
  if (!storage) return false;
  try {
    const found = parseAtlases(storage.getItem(ATLAS_KEY)) ?? new Set<string>();
    found.add(world);
    storage.setItem(ATLAS_KEY, serializeAtlases(found));
    return true;
  } catch {
    return false;
  }
}
