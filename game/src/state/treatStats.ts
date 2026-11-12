// Treat counts for measuring the treat economy (custom climbs' Phase 0, owner, 2026-11-12):
// running totals on this device of treats collected in runs, spent at stores and given by the
// daily gift, and of climbs started, since `since`. A snapshot goes with each submitted run, so
// the totals also cover what happens between runs that submit (atlas falls, gifts). The balance
// itself stays in treatStore.ts. Saved like the other stores: one namespaced key, a versioned
// JSON value, validated on read; missing or invalid starts counting afresh, blocked storage
// counts for the session only and never crashes. No imports, so it can be unit-tested
// (tests/treatStats.test.ts). Test-plays and the random run are never counted (callers' rule).

export const TREAT_STATS_KEY = 'one-more-step:treat-stats';
const VERSION = 1;
// The API refuses counts above this; a total that would pass it stops growing.
export const MAX_TREAT_COUNT = 1_000_000_000;

export interface TreatStats {
  since: number; // ms since the epoch, when this device started counting
  earned: number;
  spent: number;
  gift: number;
  runs: number;
}

// What a run carries: its own counts, the balance and the running totals.
export interface TreatSnapshot {
  earned: number;
  spent: number;
  balance: number;
  earnedTotal: number;
  spentTotal: number;
  giftTotal: number;
  runsTotal: number;
  since: number;
}

const isCount = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= MAX_TREAT_COUNT;

export function parseTreatStats(raw: string | null): TreatStats | null {
  if (raw === null) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return null;
    const { v, since, earned, spent, gift, runs } = value as Record<string, unknown>;
    if (v !== VERSION || typeof since !== 'number' || !Number.isFinite(since) || since < 0) return null;
    if (!isCount(earned) || !isCount(spent) || !isCount(gift) || !isCount(runs)) return null;
    return { since, earned, spent, gift, runs };
  } catch {
    return null;
  }
}

export function serializeTreatStats(stats: TreatStats): string {
  return JSON.stringify({ v: VERSION, ...stats });
}

// Whether a snapshot holds only counts the API accepts (an older or edited queue may not).
export function isTreatSnapshot(value: unknown): value is TreatSnapshot {
  if (typeof value !== 'object' || value === null) return false;
  const s = value as Record<string, unknown>;
  return isCount(s.earned) && isCount(s.spent) && isCount(s.balance) && isCount(s.earnedTotal) && isCount(s.spentTotal) && isCount(s.giftTotal) && isCount(s.runsTotal) && typeof s.since === 'number' && Number.isFinite(s.since) && s.since >= 0;
}

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStorage(): KeyValueStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

const add = (total: number, n: number) => Math.min(MAX_TREAT_COUNT, total + Math.max(0, Math.floor(n)));

export class TreatStatsStore {
  private session: TreatStats | null = null;
  private readonly storage: KeyValueStorage | null;
  private readonly now: () => number;

  constructor(storage: KeyValueStorage | null = defaultStorage(), now: () => number = Date.now) {
    this.storage = storage;
    this.now = now;
  }

  // The current totals; the first call on a device (or after a bad value) starts counting now.
  current(): TreatStats {
    let stored: TreatStats | null = null;
    try {
      stored = parseTreatStats(this.storage?.getItem(TREAT_STATS_KEY) ?? null);
    } catch {
      // Blocked: the session's copy.
    }
    const stats = stored ?? this.session ?? { since: this.now(), earned: 0, spent: 0, gift: 0, runs: 0 };
    if (!stored) this.write(stats);
    this.session = stats;
    return stats;
  }

  private write(stats: TreatStats): void {
    this.session = stats;
    try {
      this.storage?.setItem(TREAT_STATS_KEY, serializeTreatStats(stats));
    } catch {
      // The session's copy still holds them.
    }
  }

  private change(apply: (s: TreatStats) => TreatStats): void {
    this.write(apply(this.current()));
  }

  earned(n: number): void {
    this.change((s) => ({ ...s, earned: add(s.earned, n) }));
  }

  spent(n: number): void {
    this.change((s) => ({ ...s, spent: add(s.spent, n) }));
  }

  gift(n: number): void {
    this.change((s) => ({ ...s, gift: add(s.gift, n) }));
  }

  runStarted(): void {
    this.change((s) => ({ ...s, runs: add(s.runs, 1) }));
  }

  // A run's snapshot, taken when it ends.
  snapshot(runEarned: number, runSpent: number, balance: number): TreatSnapshot {
    const s = this.current();
    const clamp = (n: number) => Math.min(MAX_TREAT_COUNT, Math.max(0, Math.floor(n)));
    return { earned: clamp(runEarned), spent: clamp(runSpent), balance: clamp(balance), earnedTotal: s.earned, spentTotal: s.spent, giftTotal: s.gift, runsTotal: s.runs, since: s.since };
  }
}

// The game's one store.
export const treatStats = new TreatStatsStore();
