import { ONLINE } from '../config/apiConfig.ts';
import { newUuid } from './identity.ts';
import { defaultStorage, type KeyValueStorage } from './guestStore.ts';
import { isTreatSnapshot, type TreatSnapshot } from '../state/treatStats.ts';

// Finished runs waiting to be sent, oldest first, saved locally (a versioned JSON value,
// validated on read) and kept in memory when storage is blocked. A run keeps its runId, so
// sending it twice is safe. Runs older than the API accepts are dropped.

export const RUN_QUEUE_KEY = 'one-more-step:run-queue';
const VERSION = 1;

export type WorldType = 'Atlas' | 'Endless';

export interface QueuedRun {
  runId: string;
  worldId: string; // saved with the run, so it can't be submitted under another world
  worldType: WorldType;
  durationMilliseconds: number;
  floor?: number;
  completedAt: number; // ms since the epoch
  treats?: TreatSnapshot; // the treat counts when the run ended (Phase 0); absent on older queued runs
}

// Whether a run keeps to the API's limits. One that doesn't would only fail with a 400.
export function runFits(run: Pick<QueuedRun, 'worldType' | 'durationMilliseconds' | 'floor'>): boolean {
  const { runs } = ONLINE;
  const ms = run.durationMilliseconds;
  if (!Number.isInteger(ms)) return false;
  if (run.worldType === 'Atlas') return run.floor === undefined && ms >= runs.atlasMs.min && ms <= runs.atlasMs.max;
  const { floor } = run;
  if (floor === undefined || !Number.isInteger(floor)) return false;
  return ms >= runs.endlessMs.min && ms <= runs.endlessMs.max && floor >= runs.floor.min && floor <= runs.floor.max && floor <= (ms / 1000) * runs.floor.perSecond;
}

// The finished run to send, with its new runId; null when it can't be submitted.
export function makeRun(worldId: string, worldType: WorldType, durationMs: number, floor: number | undefined, now: number, treats?: TreatSnapshot): QueuedRun | null {
  const run: QueuedRun = { runId: newUuid(), worldId, worldType, durationMilliseconds: Math.floor(durationMs), completedAt: now };
  if (worldType === 'Endless') run.floor = floor;
  if (treats && isTreatSnapshot(treats)) run.treats = treats;
  return runFits(run) ? run : null;
}

// The API's optional treat fields for a queued run (none for one queued before Phase 0).
export function treatFields(run: QueuedRun): Partial<{ treatsEarned: number; treatsSpent: number; treatBalance: number; treatsEarnedTotal: number; treatsSpentTotal: number; giftTreatsTotal: number; runsStartedTotal: number; treatCountsSince: Date }> {
  const t = run.treats;
  if (!t || !isTreatSnapshot(t)) return {};
  return { treatsEarned: t.earned, treatsSpent: t.spent, treatBalance: t.balance, treatsEarnedTotal: t.earnedTotal, treatsSpentTotal: t.spentTotal, giftTreatsTotal: t.giftTotal, runsStartedTotal: t.runsTotal, treatCountsSince: new Date(t.since) };
}

export function parseQueue(raw: string | null): QueuedRun[] | null {
  if (raw === null) return null;
  try {
    const value = JSON.parse(raw) as { v?: unknown; runs?: unknown } | null;
    if (value?.v !== VERSION || !Array.isArray(value.runs)) return null;
    return (value.runs as QueuedRun[])
      .filter((r) => typeof r === 'object' && r !== null && typeof r.runId === 'string' && Number.isFinite(r.completedAt) && (r.worldType === 'Atlas' || r.worldType === 'Endless') && runFits(r))
      .map((r) => {
        const run: QueuedRun = { ...r, worldId: typeof r.worldId === 'string' && r.worldId ? r.worldId : ONLINE.runs.legacyWorld };
        // Bad counts would get the whole run refused (a 400 drops it), so only they are dropped.
        if (run.treats !== undefined && !isTreatSnapshot(run.treats)) delete run.treats;
        return run;
      });
  } catch {
    return null;
  }
}

export class RunQueue {
  // Used only while storage doesn't work.
  private session: QueuedRun[] = [];
  private readonly storage: KeyValueStorage | null;

  constructor(storage: KeyValueStorage | null = defaultStorage()) {
    this.storage = storage;
  }

  // Read fresh each time: another tab may have changed it.
  private read(): QueuedRun[] {
    try {
      if (this.storage) return parseQueue(this.storage.getItem(RUN_QUEUE_KEY)) ?? this.session;
    } catch {
      // Blocked: the session's copy.
    }
    return this.session;
  }

  private write(runs: QueuedRun[]): void {
    this.session = runs;
    try {
      this.storage?.setItem(RUN_QUEUE_KEY, JSON.stringify({ v: VERSION, runs }));
    } catch {
      // The session's copy still holds them.
    }
  }

  // The runs still sendable, oldest first; expired ones are dropped here.
  pending(now: number): QueuedRun[] {
    const all = this.read();
    const live = all.filter((r) => now - r.completedAt < ONLINE.runs.keepMs);
    if (live.length !== all.length) this.write(live);
    return live.sort((a, b) => a.completedAt - b.completedAt);
  }

  add(run: QueuedRun): void {
    const runs = this.read().filter((r) => r.runId !== run.runId);
    runs.push(run);
    this.write(runs.slice(-ONLINE.runs.maxQueued));
  }

  remove(runId: string): void {
    this.write(this.read().filter((r) => r.runId !== runId));
  }

  // Forgets every run, here and in the Android app's native copy (state/savesMirror.ts).
  clear(): void {
    this.session = [];
    try {
      this.storage?.removeItem(RUN_QUEUE_KEY);
    } catch {
      // Blocked: the session's copy was all there was.
    }
  }
}
