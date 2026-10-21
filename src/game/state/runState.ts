// State of one run (GAME_DESIGN.md §2 Core loop): how high it got, the furthest
// background tier reached, and whether it is still going. Fed from physics and level
// data by the gameplay scene; never from sprites. A new run creates a new RunState.

export type RunStatus = 'running' | 'over' | 'complete';

export class RunState {
  status: RunStatus = 'running';
  // Highest platform stood on, in world px above the start of the climb.
  heightPx = 0;
  // Index into the tier list of the furthest tier reached (0 = the first tier).
  furthestTier = 0;

  // The record before this run started (null = none), for "NEW BEST!".
  readonly bestAtStartPx: number | null;
  // Where each tier begins, as level progress 0–1, in order.
  private readonly tierStarts: readonly number[];

  // Plain fields rather than parameter properties, so the unit tests can run this
  // file with Node's type stripping.
  constructor(bestAtStartPx: number | null, tierStarts: readonly number[]) {
    this.bestAtStartPx = bestAtStartPx;
    this.tierStarts = tierStarts;
  }

  get isNewBest(): boolean {
    return this.heightPx > 0 && (this.bestAtStartPx === null || this.heightPx > this.bestAtStartPx);
  }

  // The pet is standing at this height and level progress. Returns the index of a
  // newly reached tier, or null.
  stand(heightPx: number, progress: number): number | null {
    if (this.status !== 'running') return null;
    this.heightPx = Math.max(this.heightPx, heightPx);
    let tier = 0;
    for (let i = 0; i < this.tierStarts.length; i++) if (progress >= this.tierStarts[i]) tier = i;
    if (tier <= this.furthestTier) return null;
    this.furthestTier = tier;
    return tier;
  }

  end(status: Exclude<RunStatus, 'running'>): void {
    if (this.status === 'running') this.status = status;
  }
}
