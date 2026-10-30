// Smart platform floors (owner, 2026-10-30): generation gets harder as the floor number
// rises. One difficulty value per floor, 0 to 1, from the floor alone (owner: "floor
// only"), scaled by the climb's type: an atlas climb (the introduction) barely feels it,
// an endless one (competitive) feels it fully, reaching 1 at `fullAt`. The placement rules
// ease from their easy values (difficulty 0) to their hard ones (difficulty 1): the normal
// gap grows, widths shrink, and leaves, falling and fading platforms, storms and bees come
// more often. Pure, no Phaser, so it can be unit-tested (tests/difficulty.test.ts).

import type { ClimbType } from './climb.ts';

export interface DifficultyRules {
  fullAt: number; // the floor where an endless climb is at full difficulty
  scale: Record<ClimbType, number>; // how much of it each climb type feels
  // The backbone at full difficulty (difficulty 0 is `gaps.normal`, `backbone.rise` and
  // `backbone.width`): the #n to #n+2 normal gap, the rise per hop without normal gaps,
  // and the walkable width, px.
  hard: { normalGap: [number, number]; rise: [number, number]; width: [number, number] };
}

// The floor's difficulty in a climb of this type, 0 to 1.
export function difficultyAt(floor: number, type: ClimbType, rules: DifficultyRules): number {
  return Math.max(0, Math.min(1, rules.scale[type] * Math.min(1, Math.max(0, floor) / rules.fullAt)));
}

// A band eased from its easy value to its hard one.
export function easeBand(easy: readonly [number, number], hard: readonly [number, number], d: number): [number, number] {
  return [easy[0] + (hard[0] - easy[0]) * d, easy[1] + (hard[1] - easy[1]) * d];
}

// A chance (or weight) that starts at `range[0]` on its kind's first floor (difficulty
// `dFrom` there) and rises to `range[1]` at full difficulty, linearly with the difficulty.
// A kind that starts at full difficulty takes its hard value at once.
export function risingChance(range: readonly [number, number], d: number, dFrom: number): number {
  const t = dFrom >= 1 ? 1 : Math.max(0, Math.min(1, (d - dFrom) / (1 - dFrom)));
  return range[0] + (range[1] - range[0]) * t;
}
