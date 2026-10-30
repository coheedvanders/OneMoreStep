// Falling and fading platforms (owner, 2026-10-24; high-floor progression, phase B):
// the timing, the per-floor curves, and which platforms may get a behaviour. Falling
// platforms (from #100) shake after you land, then drop away, sooner the higher you
// are. Fading platforms (from #500) fade out and back in on a timer, flickering before
// they go; they are solid only while fully there, and fade even while stood on.
// Pure, no Phaser, so it can be unit-tested (tests/hazards.test.ts); the game's values
// are in platformConfig.ts (timing) and placementConfig.ts (how often).

import type { ClimbPlatform, PlatformBehavior } from './climb.ts';
import { risingChance } from './difficulty.ts';

// A value that changes with the floor: [floor, value] points, rising floors; linear in
// between, held flat before the first and after the last.
export type Curve = readonly (readonly [number, number])[];

export function curveAt(floor: number, points: Curve): number {
  if (points.length === 0) return 0;
  if (floor <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [f1, v1] = points[i];
    if (floor <= f1) {
      const [f0, v0] = points[i - 1];
      return v0 + ((v1 - v0) * (floor - f0)) / (f1 - f0);
    }
  }
  return points[points.length - 1][1];
}

// How often each behaviour is given to an eligible platform, from its first floor on:
// `chance[0]` there, rising with the difficulty to `chance[1]` at full difficulty (owner,
// 2026-10-30; levels/difficulty.ts).
export interface HazardChances {
  falling: { from: number; chance: [number, number] };
  fading: { from: number; chance: [number, number] };
}

// `difficulty`: the climb's difficulty by floor; `from`: the kind's first floor (a stage
// list may bring it earlier).
export function behaviorChance(kind: PlatformBehavior, floor: number, chances: HazardChances, difficulty: (floor: number) => number, from = chances[kind].from): number {
  if (floor < from) return 0;
  return Math.max(0, Math.min(1, risingChance(chances[kind].chance, difficulty(floor), difficulty(from))));
}

// A platform that can take a behaviour: a plain static standard one (no mover, no
// mushroom, no store, no side anchor, no behaviour yet).
export function canTakeBehavior(p: ClimbPlatform): boolean {
  return p.kind === 'standard' && !p.mover && !p.mushroom && !p.store && !p.anchor && !p.behavior;
}

// A platform the pet can't stand on for long: a leaf, or a falling or fading one. After
// one, the next platform can't be one you'd have to wait for (a mover, a fading one).
export function isTimeLimited(p: ClimbPlatform | undefined): boolean {
  return !!p && (p.kind === 'leaf' || !!p.behavior);
}

// Falling: the warning (shaking) before the drop shortens with height; then the
// platform drops and collision is off.
export interface FallingTiming {
  warnMs: Curve; // [floor, ms]
  dropMs: number; // how long the drop is drawn before the platform is gone
}

export type FallingPhase = 'ready' | 'shaking' | 'falling' | 'gone';

export function fallingWarnMs(floor: number, timing: FallingTiming): number {
  return Math.max(0, curveAt(floor, timing.warnMs));
}

// `sinceLanding`: ms since the pet first landed on it (null: not yet).
export function fallingPhase(sinceLanding: number | null, warnMs: number, timing: FallingTiming): { phase: FallingPhase; solid: boolean } {
  if (sinceLanding === null) return { phase: 'ready', solid: true };
  if (sinceLanding < warnMs) return { phase: 'shaking', solid: true };
  if (sinceLanding < warnMs + timing.dropMs) return { phase: 'falling', solid: false };
  return { phase: 'gone', solid: false };
}

// Fading: one cycle is fading in, fully there (the last warnMs flickering), fading out,
// then gone (a faint ghost shows where it will come back). Solid only while fully there.
export interface FadingTiming {
  visibleMs: number; // fully there, the flicker included
  goneMs: number; // not solid: fading out, gone, fading in
  fadeMs: number; // each fade
  warnMs: number; // the flicker at the end of the visible part
  flickerMs: number; // half a flicker
  ghostAlpha: number; // how faint it is while gone
  flickerAlpha: number; // the dim half of the flicker
}

export type FadingPhase = 'visible' | 'warning' | 'fadingOut' | 'gone' | 'fadingIn';

const FADE_OUT_START = 0.85;

export function fadingCycleMs(t: FadingTiming): number {
  return t.visibleMs + t.goneMs;
}

// Where in its cycle a fading platform starts, from its number, so neighbours don't
// blink together and the same climb always behaves the same.
export function fadingOffsetMs(n: number, t: FadingTiming): number {
  return (n * 7919) % fadingCycleMs(t);
}

export function fadingState(timeMs: number, t: FadingTiming): { phase: FadingPhase; solid: boolean; alpha: number } {
  const cycle = fadingCycleMs(t);
  const c = ((timeMs % cycle) + cycle) % cycle;
  const fade = Math.min(t.fadeMs, t.goneMs / 2);
  if (c < fade) return { phase: 'fadingIn', solid: false, alpha: t.ghostAlpha + (1 - t.ghostAlpha) * (c / fade) };
  const visibleEnd = fade + t.visibleMs;
  if (c < visibleEnd - t.warnMs) return { phase: 'visible', solid: true, alpha: 1 };
  if (c < visibleEnd) {
    const dim = Math.floor((c - (visibleEnd - t.warnMs)) / t.flickerMs) % 2 === 1;
    return { phase: 'warning', solid: true, alpha: dim ? t.flickerAlpha : 1 };
  }
  // The fade out starts a step below full, so it never looks solid once it isn't.
  if (c < visibleEnd + fade) return { phase: 'fadingOut', solid: false, alpha: FADE_OUT_START - (FADE_OUT_START - t.ghostAlpha) * ((c - visibleEnd) / fade) };
  return { phase: 'gone', solid: false, alpha: t.ghostAlpha };
}
