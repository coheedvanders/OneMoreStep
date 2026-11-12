// The tutorial tips already shown (playtest feedback, 2026-10-23: a tutorial for
// treats, skills, mana, the double jump and its recharge; owner approved one-time tips
// during play, remembered on the device). Saved locally like the selected pet: one
// namespaced key, a versioned JSON value, validated on read. Missing, invalid, or
// inaccessible storage means "none seen" and never crashes. No imports, so it can be
// unit-tested (tests/tipsStore.test.ts).

// move, jump and wall: the controls, for the testers' walkthrough note (owner, 2026-11-12).
export const TIP_IDS = ['treat', 'skill', 'mana', 'charge', 'doubleJump', 'shop', 'combo', 'move', 'jump', 'wall'] as const;
export type TipId = (typeof TIP_IDS)[number];

export const TIPS_KEY = 'one-more-step:tips-seen';
const VERSION = 1;

// The seen tips in a stored value; unknown ids are dropped (a removed tip).
export function parseTipsSeen(raw: string | null): Set<TipId> | null {
  if (raw === null) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return null;
    const { v, seen } = value as { v?: unknown; seen?: unknown };
    if (v !== VERSION || !Array.isArray(seen)) return null;
    return new Set(seen.filter((id): id is TipId => (TIP_IDS as readonly unknown[]).includes(id)));
  } catch {
    return null;
  }
}

export function serializeTipsSeen(seen: Iterable<TipId>): string {
  return JSON.stringify({ v: VERSION, seen: TIP_IDS.filter((id) => new Set(seen).has(id)) });
}

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStorage(): KeyValueStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadTipsSeen(storage: KeyValueStorage | null = defaultStorage()): Set<TipId> {
  try {
    return parseTipsSeen(storage?.getItem(TIPS_KEY) ?? null) ?? new Set();
  } catch {
    return new Set();
  }
}

// Returns false if it could not be saved (the tips then come back next session).
export function saveTipsSeen(seen: Iterable<TipId>, storage: KeyValueStorage | null = defaultStorage()): boolean {
  if (!storage) return false;
  try {
    storage.setItem(TIPS_KEY, serializeTipsSeen(seen));
    return true;
  } catch {
    return false;
  }
}

// The seen tips for this session: loaded once, then kept in memory as well, so a tip
// isn't shown twice in a session even if storage is blocked.
let seenNow: Set<TipId> | null = null;

export function tipSeen(id: TipId): boolean {
  seenNow ??= loadTipsSeen();
  return seenNow.has(id);
}

// Every tip shows again (the world menu's Show tips again; owner, 2026-11-12). Returns false
// if it could not be saved (the tips still show again this session).
export function resetTipsSeen(storage: KeyValueStorage | null = defaultStorage()): boolean {
  seenNow = new Set();
  return saveTipsSeen(seenNow, storage);
}

// Mark a tip as shown and save straight away.
export function markTipSeen(id: TipId): void {
  seenNow ??= loadTipsSeen();
  seenNow.add(id);
  saveTipsSeen(seenNow);
}
