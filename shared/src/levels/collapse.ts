// The collapse wave (owner, 2026-10-24; high-floor progression): from #300, the
// platforms behind the pet collapse like dominoes, in floor order. Each gives a quick
// shake, then drops away, slowly at first and faster as it falls (destroyed once off
// screen); the next starts a moment after the one before, while it is still falling,
// so several fall at once. Forgiving at #300: a long shake and a gentle drop. Only
// platforms on screen (the rest are already gone), up to and including the one the pet
// last stood on (owner, 2026-10-24): that one waits a grace after the landing (shorter
// higher up), and a store waits while the pet shops, up to a stay limit, so nobody
// stays there for good. Higher floors shake shorter, drop faster and start sooner.
// Which platforms it takes: from `from` up, or, in a climb with Falling start / Falling
// stop lines (owner, 2026-10-30; fallLines.ts), those its `falls` predicate names.
// Pure, no Phaser (tests/collapse.test.ts); the values are COLLAPSE_WAVE in
// platformConfig.ts.

import { curveAt, type Curve } from './hazards.ts';

export interface CollapseTiming {
  from: number; // first floor that collapses
  shakeMs: Curve; // [floor, ms]
  dropGravity: Curve; // [floor, px/s²]
  nextAfterMs: Curve; // [floor, ms] from one starting to the next starting
  standGraceMs: Curve; // [floor, ms] the platform stood on waits this long after the landing
  storeStayMs: number; // a store stood on waits this long instead
}

export function collapseShakeMs(floor: number, t: CollapseTiming): number {
  return Math.max(0, curveAt(floor, t.shakeMs));
}

export function collapseGravity(floor: number, t: CollapseTiming): number {
  return Math.max(1, curveAt(floor, t.dropGravity));
}

// How long the platform the pet stands on waits after its landing before it can go.
export function collapseGraceMs(floor: number, t: CollapseTiming): number {
  return Math.max(0, curveAt(floor, t.standGraceMs));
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
  private readonly falls: (n: number) => boolean;

  // `startFloor`: where the run starts (a test-play may start above `from`); `falls(n)`:
  // whether platform n is one the wave takes (left out: from `from` up). Platforms it
  // doesn't take are passed over.
  constructor(timing: CollapseTiming, startFloor = 0, falls?: (n: number) => boolean) {
    this.timing = timing;
    this.falls = falls ?? ((n) => n >= timing.from);
    this.front = Math.max(1, startFloor);
  }

  // Consider the platforms from n again (an edit moved the lines in a test-play; the
  // rebuilt level has its collapsed platforms back).
  rewind(n: number): void {
    this.front = Math.min(this.front, Math.max(1, n));
  }

  get next(): number {
    return this.front;
  }

  // `standing`: the platform the pet last stood on, `standingMs`: for how long (run
  // time since it landed there); `onScreen(n)`: platform n is still there and visible;
  // `isStore(n)`: platform n is a store. Returns the platform number to collapse now, or
  // null. Platforms that are off screen or already gone are passed over at once; the
  // one stood on waits its grace (a store its stay) first.
  step(dtMs: number, standing: number, standingMs: number, onScreen: (n: number) => boolean, isStore: (n: number) => boolean = () => false): number | null {
    this.wait = Math.max(0, this.wait - dtMs);
    if (this.wait > 0) return null;
    while (this.front <= standing) {
      const n = this.front;
      if (!this.falls(n)) {
        this.front++;
        continue;
      }
      if (n === standing && standingMs < (isStore(n) ? this.timing.storeStayMs : collapseGraceMs(n, this.timing))) return null;
      this.front++;
      if (!onScreen(n)) continue;
      this.wait = collapseIntervalMs(n, this.timing);
      return n;
    }
    return null;
  }
}
