// Whether the game has asked Google Play for its rating card (owner, 2026-11-12): asked once
// ever, after the player's first ATLAS FOUND! (GAME_DESIGN §2 "Rating and sharing"). Saved locally like
// the found atlases: one namespaced key, a versioned JSON value, validated on read. Missing
// or invalid means "not asked"; blocked storage still asks only once a session and never
// crashes. No imports, so it can be unit-tested (tests/reviewStore.test.ts).

export const REVIEW_KEY = 'one-more-step:review-asked';
const VERSION = 1;

export function parseReviewAsked(raw: string | null): boolean {
  if (raw === null) return false;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return false;
    const { v, at } = value as { v?: unknown; at?: unknown };
    return v === VERSION && typeof at === 'number' && Number.isFinite(at);
  } catch {
    return false;
  }
}

export function serializeReviewAsked(at: number): string {
  return JSON.stringify({ v: VERSION, at });
}

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStorage(): KeyValueStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

// Asked this session (kept when storage is blocked).
let askedThisSession = false;

export function reviewAsked(storage: KeyValueStorage | null = defaultStorage()): boolean {
  if (askedThisSession) return true;
  try {
    return parseReviewAsked(storage?.getItem(REVIEW_KEY) ?? null);
  } catch {
    return false;
  }
}

// Remember that the card was asked for. Returns false if it could not be saved.
export function markReviewAsked(at: number, storage: KeyValueStorage | null = defaultStorage()): boolean {
  askedThisSession = true;
  if (!storage) return false;
  try {
    storage.setItem(REVIEW_KEY, serializeReviewAsked(at));
    return true;
  } catch {
    return false;
  }
}
