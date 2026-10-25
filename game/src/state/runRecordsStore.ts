// The player's run records in each world (owner, 2026-10-23): the best floor combo
// and the longest run (ms). Saved locally like the best platform: one namespaced key,
// a versioned JSON value, validated on read. Missing, invalid, or inaccessible
// storage means "no record" and never crashes. No imports, so it can be unit-tested
// (tests/runRecords.test.ts).
//
// Value: {"v":1,"worlds":{"<world id>":{"combo":<floors>,"timeMs":<ms>}}}.

export const RUN_RECORDS_KEY = 'one-more-step:run-records';
const VERSION = 1;
// Anything above these is treated as corrupt.
const MAX_COMBO = 10_000_000;
const MAX_TIME_MS = 1000 * 60 * 60 * 24 * 7;

export interface RunRecord {
  combo: number; // best floor combo (floors)
  timeMs: number; // longest run
}

export type RunRecords = Record<string, RunRecord>;

const validWhole = (v: unknown, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max;

// Every world's records; invalid entries are dropped.
export function parseRunRecords(raw: string | null): RunRecords {
  if (raw === null) return {};
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
    const { v, worlds } = value as { v?: unknown; worlds?: unknown };
    if (v !== VERSION || typeof worlds !== 'object' || worlds === null || Array.isArray(worlds)) return {};
    const records: RunRecords = {};
    for (const [world, r] of Object.entries(worlds)) {
      if (typeof r !== 'object' || r === null) continue;
      const { combo, timeMs } = r as { combo?: unknown; timeMs?: unknown };
      if (validWhole(combo, MAX_COMBO) && validWhole(timeMs, MAX_TIME_MS)) records[world] = { combo, timeMs };
    }
    return records;
  } catch {
    return {};
  }
}

export function serializeRunRecords(records: RunRecords): string {
  return JSON.stringify({ v: VERSION, worlds: records });
}

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStorage(): KeyValueStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

// One world's records (zeros when there are none).
export function loadRunRecord(world: string, storage: KeyValueStorage | null = defaultStorage()): RunRecord {
  try {
    return parseRunRecords(storage?.getItem(RUN_RECORDS_KEY) ?? null)[world] ?? { combo: 0, timeMs: 0 };
  } catch {
    return { combo: 0, timeMs: 0 };
  }
}

// Fold a finished run into a world's records, keeping the others. Returns the records
// after the run (saved if storage works; the game carries on either way).
export function recordRun(world: string, run: RunRecord, storage: KeyValueStorage | null = defaultStorage()): RunRecord {
  const before = loadRunRecord(world, storage);
  const after: RunRecord = {
    combo: Math.min(MAX_COMBO, Math.max(before.combo, Math.floor(run.combo))),
    timeMs: Math.min(MAX_TIME_MS, Math.max(before.timeMs, Math.floor(run.timeMs))),
  };
  if (!storage || !world) return after;
  try {
    const all = parseRunRecords(storage.getItem(RUN_RECORDS_KEY));
    all[world] = after;
    storage.setItem(RUN_RECORDS_KEY, serializeRunRecords(all));
  } catch {
    // Blocked storage: the record holds for this screen only.
  }
  return after;
}

// m:ss.t (h:mm:ss.t past an hour), for the timer and the game-over panel.
export function formatRunTime(ms: number): string {
  const tenths = Math.floor(Math.max(0, ms) / 100);
  const t = tenths % 10;
  const s = Math.floor(tenths / 10) % 60;
  const m = Math.floor(tenths / 600) % 60;
  const h = Math.floor(tenths / 36000);
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}.${t}` : `${m}:${ss}.${t}`;
}
