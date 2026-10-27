// The storm cloud (owner, 2026-10-24; high-floor progression, phase C): from #800 it
// comes back again and again. After a random wait it appears over a platform a couple
// of floors ahead, marks it, and after a warning strikes, leaving a trap there that
// shows plainly and wears off after a few seconds. Landing on the trap springs it once:
// a Hold (no moving, jumping or skill for a moment) or Lightning (mana lost and a short
// freeze that keeps momentum and the combo). The cloud never targets a platform the
// pet would have to wait for on a leaf, a falling or fading platform, nor a store, a
// gate, a mover or a mushroom platform. Time only moves while the run does (`step`
// gets the frame's ms). Pure, no Phaser (tests/storm.test.ts); the values are
// STORM_CLOUD in platformConfig.ts.

import { inRanges, type ClimbPlatform, type FloorRange } from './climb.ts';
import { isTimeLimited } from './hazards.ts';

export type TrapKind = 'hold' | 'lightning';
export const TRAP_KINDS: readonly TrapKind[] = ['hold', 'lightning'];

export interface StormTiming {
  from: number; // the floor where the cloud starts coming
  waitMs: readonly [number, number]; // between storms, random in the range
  retryMs: number; // try again this soon when no platform fits
  warnMs: number; // from appearing to striking
  trapMs: number; // how long a trap lasts
  ahead: readonly [number, number]; // floors ahead of the one stood on, nearest and furthest
  kinds: Readonly<Record<TrapKind, number>>; // weights
}

// A platform the cloud may target: a plain static standard platform (no mover,
// mushroom, store, gate or behaviour) whose take-off the pet can wait on (not a leaf,
// a falling or a fading platform). `n` is the platform number.
export function canTarget(platforms: readonly ClimbPlatform[], n: number): boolean {
  const p = platforms[n - 1];
  const takeOff = platforms[n - 2];
  if (!p || !takeOff) return false;
  return p.kind === 'standard' && !p.mover && !p.mushroom && !p.store && !p.gate && !p.behavior && !isTimeLimited(takeOff);
}

export type StormPhase = 'off' | 'waiting' | 'warning' | 'trap';

export type StormEvent = { type: 'warn'; target: number } | { type: 'strike'; target: number; trap: TrapKind } | { type: 'expire'; target: number };

export class StormScheduler {
  phase: StormPhase = 'off';
  target = 0; // the platform number warned of or trapped
  trap: TrapKind | null = null;
  private left = 0;
  private readonly timing: StormTiming;
  private readonly rng: () => number;
  // The climb's punisher ranges (owner, 2026-10-26): the cloud only comes while the pet
  // stands in one. None: from timing.from on, as before.
  private readonly ranges: readonly FloorRange[] | undefined;
  // Where it comes, when the run decides that itself (the world's stage lists with the
  // climb's ranges, levels/stageAllow.ts); otherwise the ranges or timing.from.
  private readonly activeAt: ((standing: number) => boolean) | undefined;

  constructor(timing: StormTiming, rng: () => number, ranges?: readonly FloorRange[], activeAt?: (standing: number) => boolean) {
    this.timing = timing;
    this.rng = rng;
    this.ranges = ranges && ranges.length ? ranges : undefined;
    this.activeAt = activeAt;
  }

  private active(standing: number): boolean {
    if (this.activeAt) return this.activeAt(standing);
    return this.ranges ? inRanges(this.ranges, standing) : standing >= this.timing.from;
  }

  // `standing`: the platform last stood on; `eligible(n)`: platform n can be targeted
  // now (canTarget, and on screen). Returns what happened this frame, if anything.
  step(dtMs: number, standing: number, eligible: (n: number) => boolean): StormEvent | null {
    const t = this.timing;
    if (this.phase === 'off') {
      if (!this.active(standing)) return null;
      this.wait();
      return null;
    }
    this.left -= dtMs;
    if (this.left > 0) return null;
    if (this.phase === 'waiting') {
      // Out of its ranges: no new storm (one already marked or set plays out).
      if (!this.active(standing)) {
        this.left = t.retryMs;
        return null;
      }
      const options: number[] = [];
      for (let n = standing + t.ahead[0]; n <= standing + t.ahead[1]; n++) if (eligible(n)) options.push(n);
      if (options.length === 0) {
        this.left = t.retryMs;
        return null;
      }
      this.target = options[Math.floor(this.rng() * options.length)];
      this.phase = 'warning';
      this.left = t.warnMs;
      return { type: 'warn', target: this.target };
    }
    if (this.phase === 'warning') {
      this.trap = this.pickKind();
      this.phase = 'trap';
      this.left = t.trapMs;
      return { type: 'strike', target: this.target, trap: this.trap };
    }
    const target = this.target;
    this.wait();
    return { type: 'expire', target };
  }

  // The pet landed on platform n: springs the trap if it is set there (once). Returns
  // its kind, or null.
  land(n: number): TrapKind | null {
    if (this.phase !== 'trap' || n !== this.target) return null;
    const kind = this.trap;
    this.wait();
    return kind;
  }

  // The warned or trapped platform went away (collapsed, or the level was rebuilt):
  // drop it and wait for the next storm.
  cancel(): void {
    if (this.phase === 'warning' || this.phase === 'trap') this.wait();
  }

  private wait(): void {
    const [lo, hi] = this.timing.waitMs;
    this.phase = 'waiting';
    this.trap = null;
    this.left = lo + this.rng() * (hi - lo);
  }

  private pickKind(): TrapKind {
    const total = TRAP_KINDS.reduce((sum, k) => sum + Math.max(0, this.timing.kinds[k]), 0);
    let roll = this.rng() * total;
    for (const k of TRAP_KINDS) {
      roll -= Math.max(0, this.timing.kinds[k]);
      if (roll < 0) return k;
    }
    return TRAP_KINDS[TRAP_KINDS.length - 1];
  }
}
