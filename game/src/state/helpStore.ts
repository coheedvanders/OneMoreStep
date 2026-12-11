// What help with the atlas needs on this device (owner, 2026-12-11): how many times each world's
// atlas climb was failed, the request being climbed for someone, and a reached top the server
// hasn't heard about yet. Saved like the other stores: one namespaced key, a versioned JSON
// value, validated on read; missing or blocked storage never crashes. No game imports, so it
// can be unit-tested (tests/helpStore.test.ts).

export const HELP_KEY = 'one-more-step:help';
const VERSION = 1;

// `done`: the top was reached. `name`: whose request. `told`: the helper the seeker was last
// told about.
export interface HelpClaim {
  seekerId: string;
  name: string;
  done: boolean;
}

interface Saved {
  fails: Record<string, number>;
  claim: HelpClaim | null;
  told: string | null;
}

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStorage(): KeyValueStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

// Used only while storage doesn't work.
let session: Saved = { fails: {}, claim: null, told: null };

function read(storage: KeyValueStorage | null): Saved {
  try {
    const raw = storage?.getItem(HELP_KEY);
    if (!raw) return storage ? { fails: {}, claim: null, told: null } : session;
    const value = JSON.parse(raw) as { v?: unknown; fails?: unknown; claim?: Partial<HelpClaim> | null; told?: unknown };
    if (value.v !== VERSION) return { fails: {}, claim: null, told: null };
    const fails = value.fails && typeof value.fails === 'object' ? Object.entries(value.fails as Record<string, unknown>) : [];
    const claim = value.claim;
    return {
      fails: Object.fromEntries(fails.filter((e): e is [string, number] => typeof e[1] === 'number' && Number.isInteger(e[1]) && e[1] > 0)),
      claim: claim && typeof claim.seekerId === 'string' && typeof claim.name === 'string' ? { seekerId: claim.seekerId, name: claim.name, done: claim.done === true } : null,
      told: typeof value.told === 'string' ? value.told : null,
    };
  } catch {
    return session;
  }
}

function write(saved: Saved, storage: KeyValueStorage | null): void {
  session = saved;
  try {
    storage?.setItem(HELP_KEY, JSON.stringify({ v: VERSION, ...saved }));
  } catch {
    // The session's copy still holds it.
  }
}

export function atlasFails(world: string, storage: KeyValueStorage | null = defaultStorage()): number {
  return read(storage).fails[world] ?? 0;
}

export function noteAtlasFail(world: string, storage: KeyValueStorage | null = defaultStorage()): void {
  const saved = read(storage);
  write({ ...saved, fails: { ...saved.fails, [world]: (saved.fails[world] ?? 0) + 1 } }, storage);
}

export function helpClaim(storage: KeyValueStorage | null = defaultStorage()): HelpClaim | null {
  return read(storage).claim;
}

export function setHelpClaim(claim: HelpClaim | null, storage: KeyValueStorage | null = defaultStorage()): void {
  write({ ...read(storage), claim }, storage);
}

export function toldHelper(storage: KeyValueStorage | null = defaultStorage()): string | null {
  return read(storage).told;
}

export function setToldHelper(told: string | null, storage: KeyValueStorage | null = defaultStorage()): void {
  write({ ...read(storage), told }, storage);
}
