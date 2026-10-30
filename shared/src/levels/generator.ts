import { defaultPlan, planLength, type Climb, type ClimbPlatform, type ClimbType, type ClimbWall, type TierPlan, type WorldTier } from './climb.ts';
import { isPusher, type ClimbDanger } from './dangers.ts';
import { mulberry32, PlatformGenerator, type PlacementReach, type PlacementRules } from './placement.ts';
import { stageAt, type StageAt, type StageLookup } from './stageAllow.ts';

export { mulberry32 } from './placement.ts';

// Fills a climb's plan: the World Generator's auto ranges and the first draft of its
// manual ranges, a run with no saved climb, and the random run (dev room). Platforms
// are placed by the placement rules (placement.ts; owner, 2026-10-23: the random run's
// rules for every generated climb): an easy backbone where a normal jump never skips a
// floor, gates that need momentum, the skill, a double jump or a wall bounce, the ramp,
// breathers, and types unlocking with height. Seeded, so the same seed and plan give
// the same climb; each range has its own random stream, so regenerating one range
// leaves the others alone.

// Seed for one range's random stream, from its place in the plan (tier position and
// range position), not its numbers: adding or deleting a hand-made platform shifts
// every later number, and the generated ranges should stay the same shape.
export function rangeSeed(seed: number, tierIndex: number, rangeIndex: number): number {
  const key = (tierIndex + 1) * 1000 + rangeIndex;
  return (Math.imul(seed ^ 0x9e3779b9, 31) + key * 2654435761) >>> 0;
}

// A manual range kept from the previous generation: where its platforms sat before
// (the platforms just below and above it), and how far it moved with them.
export interface KeptRange {
  oldBelowH: number;
  oldAboveH: number;
  delta: number;
}

export interface GeneratedClimb {
  platforms: ClimbPlatform[];
  // The trunks of the auto ranges' wall-bounce gates, marked `generated`.
  walls: ClimbWall[];
  // The dangers placed by platforms (owner, 2026-10-28), marked `generated`.
  dangers: ClimbDanger[];
}

export interface GenerateOptions {
  // A store on every multiple of this (storeEveryOf); default the rules' spacing.
  storeEvery?: number;
  // The plan whose tier starts the rules count floors from; default the world's default
  // plan (an evenly split plan passes itself, so its floors count as they are).
  reference?: readonly TierPlan[];
  // The climb's type, for its difficulty (owner, 2026-10-30); default endless.
  type?: ClimbType;
}

// Fill a plan: auto ranges are generated, with gates; manual ranges keep the platforms
// they had in `previous` (the same range of the same tier, same size), else get a
// first draft to edit (backbone hops only, no gates or trunks). A kept range moves up
// or down with the platform just below it, so it stays joined to a regenerated range;
// `onKept` reports each move (the editor moves that range's trunks with it).
// `handWalls`: the hand-placed trunks, which generated floors keep out of.
//
// The rules count floors (the ramp every 100, breathers every 50, types unlocking, the
// first gate) as if every tier before had its default size, so adding or deleting a
// hand-made platform doesn't move the breathers and ramp of the tiers after it.
export function generateClimbPlatforms(
  plan: readonly TierPlan[],
  tiers: readonly WorldTier[],
  seed: number,
  rules: PlacementRules,
  reach: PlacementReach,
  previous?: Pick<Climb, 'plan' | 'platforms'>,
  onKept?: (kept: KeptRange) => void,
  handWalls: readonly ClimbWall[] = [],
  options: GenerateOptions = {},
): GeneratedClimb {
  const platforms: ClimbPlatform[] = [];
  const walls: ClimbWall[] = [];
  const dangers: ClimbDanger[] = [];
  const defaults = options.reference ?? defaultPlan(tiers);
  const length = planLength(plan);
  plan.forEach((tier, tierIndex) => {
    if (!tiers.some((t) => t.id === tier.tier)) throw new Error(`The plan's tier "${tier.tier}" is not one of the world's tiers`);
    const offset = (defaults.find((d) => d.tier === tier.tier)?.from ?? tier.from) - tier.from;
    tier.ranges.forEach((range, rangeIndex) => {
      const count = range.to - range.from + 1;
      const kept = range.mode === 'manual' ? keptManual(previous, tier.tier, rangeIndex, count) : undefined;
      if (kept) {
        const newBelow = platforms.length ? platforms[platforms.length - 1].h : 0;
        const delta = newBelow - kept.oldBelowH;
        platforms.push(...kept.platforms.map((pl) => ({ ...pl, h: pl.h + delta })));
        if (delta !== 0) onKept?.({ oldBelowH: kept.oldBelowH, oldAboveH: kept.oldAboveH, delta });
        return;
      }
      // The range's stage decides what may be placed in it; its floors count from the
      // reference plan, so the stage's bounds are the reference's too.
      const ref = defaults.find((d) => d.tier === tier.tier) ?? tier;
      const stage: StageAt = { allow: tiers.find((t) => t.id === tier.tier)?.allow, from: ref.from, to: ref.to, walls: tier.walls };
      const gen = new PlatformGenerator(rules, reach, mulberry32(rangeSeed(seed, tierIndex, rangeIndex)), {
        gates: range.mode === 'auto',
        walls: [...handWalls, ...walls],
        storeEvery: options.storeEvery,
        stage: () => stage,
        type: options.type,
      });
      const first = range.from + offset;
      const last = range.to < length ? range.to + offset : Infinity;
      // Every 200th floor is a store platform (the generator places them).
      platforms.push(...gen.generate(platforms, count, first, last));
      walls.push(...gen.walls.map((w) => ({ ...w, generated: true as const })));
      dangers.push(...gen.dangers);
    });
  });
  // Dangers by the climb's floors (a pusher by the floor it guards, its arm over that floor's top).
  const topH = (platforms[length - 1]?.h ?? 0) + rules.pushers.centreAbove;
  return { platforms: platforms.slice(0, length), walls, dangers: dangers.filter((d) => (isPusher(d) ? d.h <= topH : d.platform <= length)) };
}

// Floors from..to generated afresh, carrying on from the platforms below them (the World
// Generator's Range generate; owner, 2026-10-25). The caller puts them in place of the
// old ones, or after the last platform to make the climb longer.
export function generateRange(
  below: readonly ClimbPlatform[],
  from: number,
  to: number,
  seed: number,
  rules: PlacementRules,
  reach: PlacementReach,
  storeEvery: number,
  walls: readonly ClimbWall[] = [],
  stage?: StageLookup,
  type?: ClimbType,
): GeneratedClimb {
  const gen = new PlatformGenerator(rules, reach, mulberry32(seed >>> 0), { walls, storeEvery, stage, type });
  const platforms = gen.generate(below, Math.max(0, to - from + 1), from);
  return { platforms, walls: gen.walls.map((w) => ({ ...w, generated: true as const })), dangers: gen.dangers };
}

// The endless part after a climb, one chunk at a time from the same generator (so its
// gates, zig-zag and stores every 200 floors carry on).
export function endlessChunk(gen: PlatformGenerator, context: readonly ClimbPlatform[], count: number, firstFloor: number): ClimbPlatform[] {
  return gen.generate(context, count, firstFloor);
}

// A whole random climb over the world's default plan (the random run), from one
// generator for the whole climb, so backgrounds, banners and stores follow the tiers
// as usual (stores every 200 floors). Returns the climb and its generator, which carries on for the endless
// part; the climb shares the generator's trunk list, so endless trunks show up too.
export function randomClimb(world: string, tiers: readonly WorldTier[], seed: number, rules: PlacementRules, reach: PlacementReach): { climb: Climb; generator: PlatformGenerator } {
  const plan = defaultPlan(tiers);
  const generator = new PlatformGenerator(rules, reach, mulberry32(seed), { stage: stageAt(plan, tiers) });
  const platforms: ClimbPlatform[] = [];
  for (const tier of plan) platforms.push(...generator.generate(platforms, tier.to - tier.from + 1, platforms.length + 1));
  const climb: Climb = { version: 1, world, id: 'random', name: `Random run (seed ${seed})`, seed, plan, platforms: platforms.slice(0, planLength(plan)), walls: generator.walls, dangers: generator.dangers };
  return { climb, generator };
}

function keptManual(
  previous: Pick<Climb, 'plan' | 'platforms'> | undefined,
  tier: string,
  rangeIndex: number,
  count: number,
): { platforms: ClimbPlatform[]; oldBelowH: number; oldAboveH: number } | undefined {
  if (!previous) return undefined;
  const range = previous.plan.find((t) => t.tier === tier)?.ranges[rangeIndex];
  if (!range || range.mode !== 'manual' || range.to - range.from + 1 !== count || previous.platforms.length < range.to) return undefined;
  return {
    platforms: previous.platforms.slice(range.from - 1, range.to).map((pl) => structuredClone(pl)),
    oldBelowH: range.from > 1 ? previous.platforms[range.from - 2].h : 0,
    oldAboveH: previous.platforms[range.to]?.h ?? Infinity,
  };
}
