// Wall pushers (owner, 2026-10-24; high-floor progression, phase D): from #1000 an arm
// slides out from the left or right screen edge across a platform and back, on a
// cycle (out, hold, back, wait). While it is out it pushes the pet away from the wall,
// so landing or standing there then pushes the pet off; with the arm in, the hop works.
// Placed like a gate: on a plain platform near a wall whose take-off the pet can wait
// on, and the arm's band (where the pet's body is when standing on the platform) clear
// of every other platform's standing room and of trunks. Its top can't be stood on (it
// has no body). Pure, no Phaser (tests/pushers.test.ts); the placement values are
// PLACEMENT.rules.pushers, the timing and push PUSHER in platformConfig.ts.

import type { PusherArt } from '../content/schema.ts';
import { WORLD_WIDTH, surfacePositions, type ClimbPlatform, type ClimbPusher, type ClimbWall } from './climb.ts';
import { pusherArmLength } from './dangers.ts';
import { isTimeLimited } from './hazards.ts';

export interface PusherRules {
  from: number; // first floor a pusher may guard
  chance: number; // per eligible platform
  minHopsBetween: number;
  armLength: number; // px from the wall to the head's tip, fully out: the arm's own length (placementRules sets the world's)
  margin: number; // the tip this far past the platform's far edge
  centreAbove: number; // the arm's centre above the platform's top (the body's middle)
  halfBand: number; // half the arm's height
  waitMs: readonly [number, number]; // in the wall between strokes, per pusher
}

// The pusher rules for a world: the arm fully out is its art's own length (owner,
// 2026-10-31). A world without pusher art keeps the rules as they are (it has no pushers).
export function pusherRulesFor(rules: PusherRules, art: PusherArt | undefined): PusherRules {
  return art ? { ...rules, armLength: pusherArmLength(art.arm.box, rules.halfBand) } : rules;
}

export interface PusherTiming {
  outMs: number;
  holdMs: number;
  backMs: number;
}

export function pusherCycleMs(p: ClimbPusher, t: PusherTiming): number {
  return p.waitMs + t.outMs + t.holdMs + t.backMs;
}

// How far out the arm is `timeMs` into the run: 0 in the wall, 1 fully out. It eases
// out (fast, then slowing) and slides back evenly.
export function pusherExtension(timeMs: number, p: ClimbPusher, t: PusherTiming): number {
  const cycle = pusherCycleMs(p, t);
  let c = (((timeMs + p.offsetMs) % cycle) + cycle) % cycle;
  if (c < p.waitMs) return 0;
  c -= p.waitMs;
  if (c < t.outMs) {
    const k = c / t.outMs;
    return 1 - (1 - k) * (1 - k);
  }
  c -= t.outMs;
  if (c < t.holdMs) return 1;
  c -= t.holdMs;
  return Math.max(0, 1 - c / t.backMs);
}

// What the arm sweeps when `ext` out: x from the wall to its tip, and its height band
// (heights above the base).
export function pusherZone(p: ClimbPusher, ext: number, halfBand: number): { left: number; right: number; bottomH: number; topH: number } {
  const tip = Math.max(0, Math.min(1, ext)) * p.reach;
  return {
    left: p.side < 0 ? 0 : WORLD_WIDTH - tip,
    right: p.side < 0 ? tip : WORLD_WIDTH,
    bottomH: p.h - halfBand,
    topH: p.h + halfBand,
  };
}

// The pusher that would guard `target` (with `before`, its take-off), or null when none
// fits: a plain static standard target near a wall (its far edge, plus the margin, within
// the arm's length), a take-off the pet can wait on, and the arm's band, fully out at its
// own length, clear of the standing room of every platform in `others` and of trunks.
// `waitMs` and `offsetMs` are the pusher's own (the caller draws them).
export function pusherFor(
  target: ClimbPlatform,
  before: ClimbPlatform | undefined,
  others: readonly ClimbPlatform[],
  walls: readonly ClimbWall[],
  rules: PusherRules,
  bodyHeight: number,
  waitMs: number,
  offsetMs: number,
): ClimbPusher | null {
  if (target.kind !== 'standard' || target.mover || target.mushroom || target.store || target.gate || target.behavior || target.anchor) return null;
  if (!before || isTimeLimited(before)) return null;
  const side: -1 | 1 = (target.left + target.right) / 2 < WORLD_WIDTH / 2 ? -1 : 1;
  const needs = (side < 0 ? target.right : WORLD_WIDTH - target.left) + rules.margin;
  if (needs > rules.armLength) return null;
  const pusher: ClimbPusher = { side, h: target.h + rules.centreAbove, reach: rules.armLength, waitMs, offsetMs };
  const zone = pusherZone(pusher, 1, rules.halfBand);
  for (const q of others) {
    if (q === target) continue;
    for (const s of surfacePositions(q)) {
      const overlapsX = s.right > zone.left && s.left < zone.right;
      const overlapsH = s.h < zone.topH && s.h + bodyHeight > zone.bottomH;
      if (overlapsX && overlapsH) return null;
    }
  }
  // Trunks: kept well clear (their width isn't known here, so a generous margin).
  for (const w of walls) {
    const overlapsH = w.bottomH < zone.topH + bodyHeight && w.topH > zone.bottomH - bodyHeight;
    if (overlapsH && w.faceX > zone.left - 150 && w.faceX < zone.right + 150) return null;
  }
  return pusher;
}
