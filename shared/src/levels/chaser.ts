// The chaser (owner, 2026-10-26): in the floor ranges a climb sets, angry bees fly in
// from the screen's sides and chase the pet; one that reaches it stings (a short freeze
// and some mana lost) and flies off. They get faster as the floor rises. This is the
// pure part, no Phaser (tests/chaser.test.ts): when one comes and how fast it flies;
// the values are CHASER in platformConfig.ts.

import { inRanges, type FloorRange } from './climb.ts';

export interface ChaserTiming {
  waitMs: readonly [number, number]; // between bees, random in the range
  maxLive: number; // bees at once
  speed: { base: number; perFloor: number; max: number }; // px/s
}

// A bee's speed on floor n: base, growing with the floor, up to the max.
export function chaserSpeed(floor: number, t: ChaserTiming): number {
  return Math.min(t.speed.max, t.speed.base + t.speed.perFloor * Math.max(0, floor));
}

export class ChaserScheduler {
  private left: number;
  private readonly timing: ChaserTiming;
  private readonly rng: () => number;
  private readonly ranges: readonly FloorRange[];

  // Where they come, when the run decides that itself (the world's stage lists with the
  // climb's ranges, levels/stageAllow.ts); otherwise the ranges.
  private readonly activeAt: ((standing: number) => boolean) | undefined;

  constructor(timing: ChaserTiming, rng: () => number, ranges: readonly FloorRange[] | undefined, activeAt?: (standing: number) => boolean) {
    this.timing = timing;
    this.rng = rng;
    this.ranges = ranges ?? [];
    this.activeAt = activeAt;
    this.left = this.nextWait();
  }

  get anyRange(): boolean {
    return this.ranges.length > 0;
  }

  // Run time passing while the pet last stood on `standing` with `live` bees about.
  // True when a new bee should come now.
  step(dtMs: number, standing: number, live: number): boolean {
    if (!(this.activeAt ? this.activeAt(standing) : inRanges(this.ranges, standing))) return false;
    this.left -= dtMs;
    if (this.left > 0) return false;
    this.left = this.nextWait();
    return live < this.timing.maxLive;
  }

  private nextWait(): number {
    const [lo, hi] = this.timing.waitMs;
    return lo + this.rng() * (hi - lo);
  }
}
