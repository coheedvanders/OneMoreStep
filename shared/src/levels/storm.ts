// The storm cloud (owner, 2026-10-24; high-floor progression, phase C; placed by
// platforms since 2026-10-28, levels/dangers.ts): once its trigger fires it appears over
// its platform, marks it, and after a warning strikes, leaving a trap there that shows
// plainly and wears off after a few seconds. Landing on the trap springs it once:
// a Hold (no moving, jumping or skill for a moment) or Lightning (mana lost and a short
// freeze that keeps momentum and the combo). The cloud never targets a platform the
// pet would have to wait for on a leaf, a falling or fading platform, nor a store, a
// gate, a mover or a mushroom platform. Time only moves while the run does (`step`
// gets the frame's ms). Pure, no Phaser (tests/storm.test.ts); the values are
// STORM_CLOUD in platformConfig.ts.

import type { ClimbPlatform } from './climb.ts';
import { isTimeLimited } from './hazards.ts';

export type TrapKind = 'hold' | 'lightning';
export const TRAP_KINDS: readonly TrapKind[] = ['hold', 'lightning'];

export interface StormTiming {
  warnMs: number; // from appearing to striking
  trapMs: number; // how long a trap lasts
  kinds: Readonly<Record<TrapKind, number>>; // weights
}

// A platform the generator may put a storm cloud by: a plain static standard platform
// (no mover, mushroom, store, gate or behaviour) whose take-off the pet can wait on (not
// a leaf, a falling or a fading platform). `n` is the platform number. Placed by hand,
// any platform will do.
export function canTarget(platforms: readonly ClimbPlatform[], n: number): boolean {
  const p = platforms[n - 1];
  const takeOff = platforms[n - 2];
  if (!p || !takeOff) return false;
  return p.kind === 'standard' && !p.mover && !p.mushroom && !p.store && !p.gate && !p.behavior && !isTimeLimited(takeOff);
}

export type StormPhase = 'off' | 'warning' | 'trap';

export type StormEvent = { type: 'warn'; target: number } | { type: 'strike'; target: number; trap: TrapKind } | { type: 'expire'; target: number };

// One storm at a time, started by a placed storm cloud's trigger (owner, 2026-10-28:
// dangers are placed by platforms; levels/dangers.ts): `trigger(n)` queues platform n; the
// cloud gathers over it (a warning), strikes, and leaves its trap until it wears off or
// is sprung, then the next queued one starts. It no longer comes by itself.
export class StormScheduler {
  phase: StormPhase = 'off';
  target = 0; // the platform number warned of or trapped
  trap: TrapKind | null = null;
  private left = 0;
  private readonly queue: number[] = [];
  private readonly timing: StormTiming;
  private readonly rng: () => number;

  constructor(timing: StormTiming, rng: () => number) {
    this.timing = timing;
    this.rng = rng;
  }

  // A placed storm cloud by platform n was triggered.
  trigger(n: number): void {
    if (this.queue.includes(n) || (this.phase !== 'off' && this.target === n)) return;
    this.queue.push(n);
  }

  // Run time passing. Returns what happened this frame, if anything.
  step(dtMs: number): StormEvent | null {
    const t = this.timing;
    if (this.phase === 'off') {
      const next = this.queue.shift();
      if (next === undefined) return null;
      this.target = next;
      this.phase = 'warning';
      this.left = t.warnMs;
      return { type: 'warn', target: next };
    }
    this.left -= dtMs;
    if (this.left > 0) return null;
    if (this.phase === 'warning') {
      this.trap = this.pickKind();
      this.phase = 'trap';
      this.left = t.trapMs;
      return { type: 'strike', target: this.target, trap: this.trap };
    }
    const target = this.target;
    this.stop();
    return { type: 'expire', target };
  }

  // The pet landed on platform n: springs the trap if it is set there (once). Returns
  // its kind, or null.
  land(n: number): TrapKind | null {
    if (this.phase !== 'trap' || n !== this.target) return null;
    const kind = this.trap;
    this.stop();
    return kind;
  }

  // The warned or trapped platform went away (collapsed, or the level was rebuilt).
  cancel(): void {
    if (this.phase === 'warning' || this.phase === 'trap') this.stop();
  }

  // Everything dropped (the level was rebuilt).
  reset(): void {
    this.stop();
    this.queue.length = 0;
  }

  private stop(): void {
    this.phase = 'off';
    this.trap = null;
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
