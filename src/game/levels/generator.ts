import { defaultPlan, planLength, type Climb, type ClimbPlatform, type ClimbWall, type TierPlan, type WorldTier } from './climb.ts';
import { mulberry32, PlatformGenerator, type PlacementReach, type PlacementRules } from './placement.ts';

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
): GeneratedClimb {
  const platforms: ClimbPlatform[] = [];
  const walls: ClimbWall[] = [];
  const defaults = defaultPlan(tiers);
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
      const gen = new PlatformGenerator(rules, reach, mulberry32(rangeSeed(seed, tierIndex, rangeIndex)), {
        gates: range.mode === 'auto',
        walls: [...handWalls, ...walls],
      });
      const first = range.from + offset;
      const last = range.to < length ? range.to + offset : Infinity;
      // A tier after the first opens with a store platform: a plain standard one.
      const opensTier = tierIndex > 0 && rangeIndex === 0;
      if (opensTier) platforms.push(gen.store(platforms, first));
      platforms.push(...gen.generate(platforms, opensTier ? count - 1 : count, opensTier ? first + 1 : first, last));
      walls.push(...gen.walls.map((w) => ({ ...w, generated: true as const })));
    });
  });
  const made = platforms.slice(0, length);
  markTierStores(plan, made);
  return { platforms: made, walls };
}

// The endless part after a climb, one chunk at a time from the same generator (so its
// gates and zig-zag carry on); the first chunk opens with the Peak's store.
export function endlessChunk(gen: PlatformGenerator, context: readonly ClimbPlatform[], count: number, firstFloor: number, first: boolean): ClimbPlatform[] {
  const made = first ? [gen.store(context, firstFloor)] : [];
  return [...made, ...gen.generate([...context, ...made], count - made.length, firstFloor + made.length)];
}

// A whole random climb over the world's default plan (the random run), from one
// generator for the whole climb, so backgrounds, banners and stores follow the tiers
// as usual. Returns the climb and its generator, which carries on for the endless
// part; the climb shares the generator's trunk list, so endless trunks show up too.
export function randomClimb(world: string, tiers: readonly WorldTier[], seed: number, rules: PlacementRules, reach: PlacementReach): { climb: Climb; generator: PlatformGenerator } {
  const generator = new PlatformGenerator(rules, reach, mulberry32(seed));
  const plan = defaultPlan(tiers);
  const platforms: ClimbPlatform[] = [];
  plan.forEach((tier, i) => {
    let count = tier.to - tier.from + 1;
    if (i > 0) {
      platforms.push(generator.store(platforms, platforms.length + 1));
      count--;
    }
    platforms.push(...generator.generate(platforms, count, platforms.length + 1));
  });
  markTierStores(plan, platforms);
  const climb: Climb = { version: 1, world, id: 'random', name: `Random run (seed ${seed})`, seed, plan, platforms: platforms.slice(0, planLength(plan)), walls: generator.walls, pushers: generator.pushers };
  return { climb, generator };
}

// Store platforms (owner, 2026-10-23: one after every new tier): the first platform
// of every planned tier after the first, when it is a plain static standard platform
// (a kept hand-made range may open with something else; it is left as it is).
export function markTierStores(plan: readonly TierPlan[], platforms: ClimbPlatform[]): void {
  plan.forEach((tier, tierIndex) => {
    const pl = platforms[tier.from - 1];
    if (tierIndex > 0 && pl && pl.kind === 'standard' && !pl.mover && !pl.mushroom) pl.store = true;
  });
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
