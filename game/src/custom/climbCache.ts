// Played custom climb versions kept on this device (owner, 2026-11-14), so PLAY doesn't download
// a layout again: a version never changes once made, so a saved copy is never out of date. The
// climb's page still comes from the API first (removed or unplayable climbs are caught there), and
// the server still checks access on every run.
// One key per version plus an index, oldest played dropped past `max`. The keys don't start with
// `one-more-step:`, so the phone's save mirror (state/savesMirror.ts) leaves them out: the cache can
// always be downloaded again. Missing, full, invalid or blocked storage means no cache and never
// crashes. No game imports, so it can be unit-tested (tests/climbCache.test.ts).

export const CLIMB_CACHE_PREFIX = 'oms-climb-cache:';
export const CLIMB_CACHE_INDEX_KEY = `${CLIMB_CACHE_PREFIX}index`;
const VERSION = 1;

export interface CachedVersion {
  // The climb's JSON as the API sent it (checked again with climbForPlaying before playing).
  climb: unknown;
  boardWorldId: string;
}

type Entry = { id: string; at: number };
type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function defaultStorage(): KeyValueStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export const cacheId = (climbId: string, version: number): string => `${climbId}-v${version}`;
const entryKey = (id: string): string => `${CLIMB_CACHE_PREFIX}${id}`;

export class ClimbCache {
  private readonly storage: KeyValueStorage | null;
  private readonly max: number;
  private readonly now: () => number;

  constructor(max: number, storage: KeyValueStorage | null = defaultStorage(), now: () => number = Date.now) {
    this.max = Math.max(0, Math.floor(max));
    this.storage = storage;
    this.now = now;
  }

  // The saved copy, or null. A hit counts as played now.
  get(climbId: string, version: number): CachedVersion | null {
    const id = cacheId(climbId, version);
    const raw = this.read(entryKey(id));
    let value: CachedVersion | null = null;
    try {
      const parsed = raw === null ? null : (JSON.parse(raw) as { v?: unknown; climb?: unknown; boardWorldId?: unknown } | null);
      if (parsed?.v === VERSION && parsed.climb !== undefined && typeof parsed.boardWorldId === 'string' && parsed.boardWorldId) value = { climb: parsed.climb, boardWorldId: parsed.boardWorldId };
    } catch {
      value = null;
    }
    const index = this.index();
    if (!value) {
      if (raw !== null || index.some((e) => e.id === id)) this.forget(id);
      return null;
    }
    this.writeIndex([{ id, at: this.now() }, ...index.filter((e) => e.id !== id)]);
    return value;
  }

  // Saves a version, dropping the oldest played past the limit. When storage is full, drops the
  // oldest one at a time and tries again; gives up quietly.
  put(climbId: string, version: number, value: CachedVersion): void {
    if (!this.storage || this.max === 0) return;
    const id = cacheId(climbId, version);
    const text = JSON.stringify({ v: VERSION, climb: value.climb, boardWorldId: value.boardWorldId });
    let index = [{ id, at: this.now() }, ...this.index().filter((e) => e.id !== id)];
    for (const old of index.slice(this.max)) this.remove(entryKey(old.id));
    index = index.slice(0, this.max);
    for (;;) {
      if (this.write(entryKey(id), text)) break;
      const oldest = index.length > 1 ? index[index.length - 1] : null;
      if (!oldest) {
        index = index.filter((e) => e.id !== id);
        this.writeIndex(index);
        return;
      }
      this.remove(entryKey(oldest.id));
      index = index.slice(0, -1);
    }
    this.writeIndex(index);
  }

  // Drops one saved version (a copy that failed the game's check).
  forget(id: string): void {
    this.remove(entryKey(id));
    this.writeIndex(this.index().filter((e) => e.id !== id));
  }

  private index(): Entry[] {
    try {
      const raw = this.read(CLIMB_CACHE_INDEX_KEY);
      const value = raw === null ? null : (JSON.parse(raw) as { v?: unknown; entries?: unknown } | null);
      if (value?.v !== VERSION || !Array.isArray(value.entries)) return [];
      const seen = new Set<string>();
      return value.entries.filter((e): e is Entry => {
        const ok = typeof e === 'object' && e !== null && typeof (e as Entry).id === 'string' && (e as Entry).id.length > 0 && typeof (e as Entry).at === 'number' && !seen.has((e as Entry).id);
        if (ok) seen.add((e as Entry).id);
        return ok;
      });
    } catch {
      return [];
    }
  }

  private writeIndex(entries: Entry[]): void {
    this.write(CLIMB_CACHE_INDEX_KEY, JSON.stringify({ v: VERSION, entries }));
  }

  private read(key: string): string | null {
    try {
      return this.storage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  private write(key: string, value: string): boolean {
    try {
      if (!this.storage) return false;
      this.storage.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  }

  private remove(key: string): void {
    try {
      this.storage?.removeItem(key);
    } catch {
      /* blocked storage: nothing to drop */
    }
  }
}
