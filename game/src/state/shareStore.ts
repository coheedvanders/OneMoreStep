// The day the reward for sharing the game was last taken (owner, 2026-12-11). The server
// pays it once per UTC day, so the day here is UTC too. One namespaced key, a versioned JSON
// value, validated on read; kept in memory when storage is blocked. No imports, so it can be
// unit-tested (tests/shareStore.test.ts).

export const SHARE_KEY = 'one-more-step:share';
const VERSION = 1;

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

export const utcDay = (now: Date) => now.toISOString().slice(0, 10);

export function parseShareDay(raw: string | null): string | null {
  if (raw === null) return null;
  try {
    const value = JSON.parse(raw) as { v?: unknown; day?: unknown } | null;
    return value?.v === VERSION && typeof value.day === 'string' ? value.day : null;
  } catch {
    return null;
  }
}

function defaultStorage(): KeyValueStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

let session: string | null = null;

export function shareRewardDue(now: Date, storage: KeyValueStorage | null = defaultStorage()): boolean {
  let day = session;
  try {
    day = parseShareDay(storage?.getItem(SHARE_KEY) ?? null) ?? session;
  } catch {
    // Blocked: the session's copy.
  }
  return day !== utcDay(now);
}

export function markShareRewarded(now: Date, storage: KeyValueStorage | null = defaultStorage()): void {
  session = utcDay(now);
  try {
    storage?.setItem(SHARE_KEY, JSON.stringify({ v: VERSION, day: session }));
  } catch {
    // The session's copy holds it.
  }
}
