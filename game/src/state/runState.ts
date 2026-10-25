// State of one run (GAME_DESIGN.md §2 Core loop, revised 2026-10-22: endless, the
// score is the platform number): the highest platform reached, the furthest
// background tier, and whether the run is still going. Fed by the climb scene from
// the platform the pet stands on; never from sprites. A new run creates a new RunState.

export type RunStatus = 'running' | 'over';

export class RunState {
  status: RunStatus = 'running';
  // Highest platform number stood on (0 = still on the starting ground).
  platform = 0;
  // Index of the furthest tier reached (0 = Starting).
  furthestTier = 0;
  // The record before this run started (null = none), for "NEW BEST!".
  readonly bestAtStart: number | null;

  // Plain fields rather than parameter properties, so the unit tests can run this
  // file with Node's type stripping.
  constructor(bestAtStart: number | null, startTier = 0) {
    this.bestAtStart = bestAtStart;
    this.furthestTier = startTier;
  }

  get isNewBest(): boolean {
    return this.platform > 0 && (this.bestAtStart === null || this.platform > this.bestAtStart);
  }

  // The pet is standing on platform n, in tier `tier`. Returns a newly reached tier
  // index, or null.
  stand(n: number, tier: number): number | null {
    if (this.status !== 'running') return null;
    this.platform = Math.max(this.platform, n);
    if (tier <= this.furthestTier) return null;
    this.furthestTier = tier;
    return tier;
  }

  end(): void {
    this.status = 'over';
  }
}
