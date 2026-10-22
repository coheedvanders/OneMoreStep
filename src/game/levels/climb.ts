// A climb: one complete layout of a world's platforms, made in the World Generator
// (GAME_DESIGN.md §6, "Climbs"). A world has several climbs; each run picks one at
// random. Platforms are numbered by their order in `platforms` (platform 1 = index 0),
// and that number is the player's score and decides the background tier.
//
// Positions are gameplay surfaces, not art: x is world px across the 720 px wide
// world, and h is the height of the walkable top above the base (the starting
// ground at h = 0), positive upward. The art is drawn from these surfaces.
// No runtime imports, so the logic can be unit-tested outside the game.

export const TIER_IDS = ['starting', 'lower', 'mid', 'higher', 'peak'] as const;
export type TierId = (typeof TIER_IDS)[number];
// Tiers laid out in the plan; the Peak follows the last one and is endless,
// generated during play.
export type PlannedTierId = Exclude<TierId, 'peak'>;

export type RangeMode = 'manual' | 'auto';

export interface ClimbRange {
  from: number; // first platform number, inclusive
  to: number; // last platform number, inclusive
  mode: RangeMode;
}

export interface TierPlan {
  tier: PlannedTierId;
  from: number;
  to: number;
  ranges: ClimbRange[];
}

export type PlatformKind = 'standard' | 'leaf' | 'mover';

export interface ClimbPlatform {
  kind: PlatformKind;
  // Walkable surface, world px. For a mover, at the start of its path.
  left: number;
  right: number;
  h: number;
  // Movers only: back-and-forth path from the start position. Signed distance;
  // for 'y', positive is upward.
  mover?: { axis: 'x' | 'y'; range: number };
  // A bouncy mushroom standing on this platform (standard or mover only), at a
  // fraction along its surface (0 = left end, 1 = right end).
  mushroom?: { at: number };
}

// A wall-bounce trunk (manual ranges only). faceX/faceDir describe the straight
// face as in WallBounceSurface; heights are above the base.
export interface ClimbWall {
  faceX: number;
  faceDir: -1 | 1;
  bottomH: number;
  topH: number;
}

export interface Climb {
  version: 1;
  world: string;
  id: string;
  name: string;
  // Seed the auto ranges were generated from (regenerating with it gives the same
  // auto platforms).
  seed: number;
  plan: TierPlan[];
  platforms: ClimbPlatform[];
  walls: ClimbWall[];
}

export const WORLD_WIDTH = 720;

// Recommended plan (owner may edit every number in the World Generator): each tier
// opens with a short hand-placed stretch that introduces its new platform type,
// then generates the rest. Tier boundaries by platform count are Confirmed
// (2026-10-22): Starting 1–100, Lower 101–300, Mid 301–600, High 601–999, Peak 1000+.
export function defaultPlan(): TierPlan[] {
  return [
    { tier: 'starting', from: 1, to: 100, ranges: [{ from: 1, to: 20, mode: 'manual' }, { from: 21, to: 100, mode: 'auto' }] },
    { tier: 'lower', from: 101, to: 300, ranges: [{ from: 101, to: 115, mode: 'manual' }, { from: 116, to: 300, mode: 'auto' }] },
    { tier: 'mid', from: 301, to: 600, ranges: [{ from: 301, to: 315, mode: 'manual' }, { from: 316, to: 600, mode: 'auto' }] },
    { tier: 'higher', from: 601, to: 999, ranges: [{ from: 601, to: 620, mode: 'manual' }, { from: 621, to: 999, mode: 'auto' }] },
  ];
}

// Problems with a plan's numbers, or [] if it tiles 1…N with no gaps or overlaps.
export function planProblems(plan: readonly TierPlan[]): string[] {
  const problems: string[] = [];
  let next = 1;
  for (const tier of plan) {
    if (tier.from !== next) problems.push(`${tier.tier} should start at ${next}, not ${tier.from}`);
    if (tier.to < tier.from) problems.push(`${tier.tier} ends before it starts`);
    let inner = tier.from;
    for (const r of tier.ranges) {
      if (r.from !== inner) problems.push(`${tier.tier}: range should start at ${inner}, not ${r.from}`);
      if (r.to < r.from) problems.push(`${tier.tier}: range ${r.from}–${r.to} ends before it starts`);
      inner = r.to + 1;
    }
    if (inner !== tier.to + 1) problems.push(`${tier.tier}: ranges should end at ${tier.to}, not ${inner - 1}`);
    next = tier.to + 1;
  }
  return problems;
}

export function planLength(plan: readonly TierPlan[]): number {
  return plan.length ? plan[plan.length - 1].to : 0;
}

// The tier a platform number belongs to (numbers past the plan are the Peak).
export function tierOf(plan: readonly TierPlan[], n: number): TierId {
  for (const tier of plan) if (n >= tier.from && n <= tier.to) return tier.tier;
  return 'peak';
}

// Background progress (0–1) for standing on platform n, so the five tiers follow
// platform numbers (GAME_DESIGN.md §8): each tier's platforms spread evenly across
// that tier's share of the background progression (`tierStarts`, one start per
// tier in TIER_IDS order). The Peak eases to 1 over its first `peakSpan` platforms.
export function progressForPlatform(plan: readonly TierPlan[], n: number, tierStarts: readonly number[], peakSpan = 100): number {
  if (n <= 0) return 0;
  const tierIndex = TIER_IDS.indexOf(tierOf(plan, n));
  const start = tierStarts[tierIndex] ?? 1;
  if (tierIndex === TIER_IDS.length - 1) {
    const into = n - planLength(plan);
    return Math.min(1, start + (1 - start) * Math.min(1, into / peakSpan));
  }
  const tier = plan.find((t) => t.tier === TIER_IDS[tierIndex])!;
  const end = tierStarts[tierIndex + 1] ?? 1;
  return start + ((n - tier.from) / (tier.to - tier.from + 1)) * (end - start);
}

// The range a platform number belongs to, or undefined past the plan.
export function rangeOf(plan: readonly TierPlan[], n: number): { tier: PlannedTierId; range: ClimbRange } | undefined {
  for (const tier of plan) for (const range of tier.ranges) if (n >= range.from && n <= range.to) return { tier: tier.tier, range };
  return undefined;
}

// True for a climb platform (as opposed to a bare surface such as the base).
export function isPlatform(x: ClimbPlatform | { left: number; right: number; h: number }): x is ClimbPlatform {
  return 'kind' in x;
}

export function surfaceWidth(p: ClimbPlatform): number {
  return p.right - p.left;
}

export function centerOf(p: ClimbPlatform): number {
  return (p.left + p.right) / 2;
}

// Every position a platform's surface takes along its path (start, middle, end for
// movers; just its position otherwise), for reachability checks.
export function surfacePositions(p: ClimbPlatform): { left: number; right: number; h: number }[] {
  const at = (t: number) => {
    if (!p.mover) return { left: p.left, right: p.right, h: p.h };
    const d = p.mover.range * t;
    return p.mover.axis === 'x' ? { left: p.left + d, right: p.right + d, h: p.h } : { left: p.left, right: p.right, h: p.h + d };
  };
  return p.mover ? [at(0), at(0.5), at(1)] : [at(0)];
}
