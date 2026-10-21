// Local persistence for the selected pet (GAME_DESIGN.md §3, TECH_STACK.md §7):
// one namespaced key, a versioned JSON value, validated against the known pet ids.
// Missing, invalid, or inaccessible storage (private mode, blocked storage, thrown
// exceptions) means "no previous selection" and never crashes. No runtime imports,
// so it can be unit-tested outside the game (tests/petSelectionStorage.test.ts).

export const SELECTED_PET_KEY = 'one-more-step:selected-pet';
const VERSION = 1;

// The stored pet id if it is one of validIds, else null.
export function parseSelectedPet<T extends string>(raw: string | null, validIds: readonly T[]): T | null {
  if (raw === null) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return null;
    const { v, pet } = value as { v?: unknown; pet?: unknown };
    if (v !== VERSION || typeof pet !== 'string') return null;
    return (validIds as readonly string[]).includes(pet) ? (pet as T) : null;
  } catch {
    return null;
  }
}

export function serializeSelectedPet(pet: string): string {
  return JSON.stringify({ v: VERSION, pet });
}

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStorage(): KeyValueStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadSelectedPet<T extends string>(validIds: readonly T[], storage: KeyValueStorage | null = defaultStorage()): T | null {
  try {
    return parseSelectedPet(storage?.getItem(SELECTED_PET_KEY) ?? null, validIds);
  } catch {
    return null;
  }
}

// Returns false if the value could not be saved (the game carries on either way).
export function saveSelectedPet(pet: string, storage: KeyValueStorage | null = defaultStorage()): boolean {
  if (!storage) return false;
  try {
    storage.setItem(SELECTED_PET_KEY, serializeSelectedPet(pet));
    return true;
  } catch {
    return false;
  }
}
