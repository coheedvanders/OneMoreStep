// The collapse wave (owner, 2026-10-24; high-floor progression): from #300, the
// platforms behind the pet collapse like dominoes, in floor order. Each gives a quick
// shake, then drops away, slowly at first and faster as it falls (destroyed once off
// screen); the next starts a moment after the one before, while it is still falling,
// so several fall at once. Forgiving at #300: a long shake and a gentle drop. Only
// platforms below the one the pet last stood on, and only ones on screen (the rest are
// already gone). Higher floors shake shorter, drop faster and start sooner. Pure, no
// Phaser (tests/collapse.test.ts); the values are COLLAPSE_WAVE in platformConfig.ts.

import { curveAt, type Curve } from './hazards.ts';

export interface CollapseTiming {
  from: number; // first floor that collapses
  shakeMs: Curve; // [floor, ms]
  dropGravity: Curve; // [floor, px/s²]
  nextAfterMs: Curve; // [floor, ms] from one starting to the next starting
}

export function collapseShakeMs(floor: number, t: CollapseTiming): number {
  return Math.max(0, curveAt(floor, t.shakeMs));
}

export function collapseGravity(floor: number, t: CollapseTiming): number {
  return Math.max(1, curveAt(floor, t.dropGravity));
}

// From one platform starting to shake to the next starting.
export function collapseIntervalMs(floor: number, t: CollapseTiming): number {
  return Math.max(0, curveAt(floor, t.nextAfterMs));
}

// Which platform collapses next, and when. Time only moves while the run does
// (`step` is given the frame's ms), so the wave pauses with the store or notes.
export class CollapseWave {
  private front: number; // the next platform number to consider
  private wait = 0;
  private readonly timing: CollapseTiming;

  // `startFloor`: where the run starts (a test-play may start above `from`).
  constructor(timing: CollapseTiming, startFloor = 0) {
    this.timing = timing;
    this.front = Math.max(timing.from, startFloor);
  }

  get next(): number {
    return this.front;
  }

  // `standing`: the platform the pet last stood on; `onScreen(n)`: platform n is still
  // there and visible. Returns the platform number to collapse now, or null. Platforms
  // below the pet that are off screen or already gone are passed over at once.
  step(dtMs: number, standing: number, onScreen: (n: number) => boolean): number | null {
    this.wait = Math.max(0, this.wait - dtMs);
    if (this.wait > 0) return null;
    while (this.front < standing) {
      const n = this.front++;
      if (!onScreen(n)) continue;
      this.wait = collapseIntervalMs(n, this.timing);
      return n;
    }
    return null;
  }
}
