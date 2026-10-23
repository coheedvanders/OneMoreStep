import {
  centerOf,
  isPlatform,
  planLength,
  WORLD_WIDTH,
  type Climb,
  type ClimbPlatform,
  type PlatformKind,
  type TierPlan,
  type WorldTier,
} from './climb.ts';
import { ARC_MARGIN, arcConflicts, BASE_SURFACE, canHop, hopArc, inArc, type ReachParams, type Surface } from './reach.ts';

// Platform generator for the World Generator's auto ranges, the first draft of its
// manual ranges, and (later) the endless Peak. Every platform it keeps is reachable
// from the one before (canHop) and sits in no recent hop's arc (arcConflicts).
// Seeded, so the same seed and plan give the same climb; each range has its own
// random stream, so regenerating one range leaves the others alone.

export interface TierRules {
  // Relative chance of each kind of platform ('mushroom' = a standard platform with
  // a bouncy mushroom on it).
  weights: Record<PlatformKind | 'mushroom', number>;
  rise: [number, number]; // px between consecutive platform tops
  width: [number, number]; // walkable width of standard platforms
  side: [number, number]; // horizontal distance between consecutive centres
}

// A tier's rules come from its world.json entry (tiers[].generator; TEMPORARY tuning:
// each tier adds the platform type the design introduces there, and hops get a
// little bigger).
export function tierRules(tier: WorldTier): TierRules {
  const g = tier.generator;
  return { weights: { ...g.weights }, rise: [g.rise[0], g.rise[1]], width: [g.width[0], g.width[1]], side: [g.side[0], g.side[1]] };
}

// For a manual range's first draft: the tier's introWeights, leaning on its new
// platform type (its normal weights if it has none).
function introRules(tier: WorldTier): TierRules {
  return { ...tierRules(tier), weights: { ...(tier.introWeights ?? tier.generator.weights) } };
}

// Small, fast, seedable PRNG (mulberry32). Returns floats in [0, 1).
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const EDGE = 12; // keep platforms this far inside the world's sides
const MUSHROOM_HOST_WIDTH: [number, number] = [240, 280];
const AFTER_MUSHROOM_RISE: [number, number] = [250, 330]; // from the host's top
const AFTER_MUSHROOM_SIDE: [number, number] = [130, 190]; // from the mushroom's centre
const MIN_SIDE_STEP = 110; // smallest sideways step when a platform stops at the world's edge
const MOVER_RANGE: [number, number] = [120, 200];
const ATTEMPTS = 60;

interface Cursor {
  dir: 1 | -1; // current zig-zag direction
}

// Append `count` platforms after the existing ones (which may be empty), following
// `rules`; returns the new platforms only.
export function generatePlatforms(
  existing: readonly ClimbPlatform[],
  count: number,
  rules: TierRules,
  rng: () => number,
  p: ReachParams,
): ClimbPlatform[] {
  const all = [...existing];
  const made: ClimbPlatform[] = [];
  const last = all[all.length - 1];
  const cursor: Cursor = { dir: last && centerOf(last) > WORLD_WIDTH / 2 ? -1 : 1 };
  const between = (r: [number, number]) => r[0] + rng() * (r[1] - r[0]);

  for (let k = 0; k < count; k++) {
    const prev: ClimbPlatform | Surface = all.length ? all[all.length - 1] : BASE_SURFACE;
    let chosen: ClimbPlatform | undefined;
    for (let attempt = 0; attempt < ATTEMPTS && !chosen; attempt++) {
      const kind = pickKind(rules, rng, prev);
      const candidate = makeCandidate(kind, prev, cursor, rules, between);
      // Raise it just clear of any recent hop's arc it overlaps (turning back at a
      // wall needs this), as long as it stays reachable (checked next).
      candidate.h += clearanceLift(all, candidate, p);
      if (acceptable(all, prev, candidate, p)) chosen = candidate;
    }
    // Nothing random fitted: search positions and heights systematically for a plain
    // platform; only if even that fails, place a small central hop (the checker
    // will flag it).
    chosen ??= searchPlain(all, prev, cursor, rules, p) ?? fallback(prev, cursor);
    all.push(chosen);
    made.push(chosen);
  }
  return made;
}

// Reachable from prev, its hop's arc is clear, and it sits in no recent hop's arc.
// `all` is every platform before the candidate (its last one is `prev`).
export function acceptable(all: readonly ClimbPlatform[], prev: ClimbPlatform | Surface, candidate: ClimbPlatform, p: ReachParams): boolean {
  const hop = canHop(prev, candidate, p);
  if (!hop.ok) return false;
  const index = all.length;
  const trial = [...all, candidate];
  if (arcConflicts(trial, index, hop.how ?? 'jump', p).length) return false;
  return !inRecentArc(all, candidate, p);
}

// Whether `candidate` (placed after `all`) sits where one of the last few hops could
// land on it instead of its own target.
export function inRecentArc(all: readonly ClimbPlatform[], candidate: ClimbPlatform, p: ReachParams): boolean {
  const index = all.length;
  const trial = [...all, candidate];
  for (let i = Math.max(0, index - 6); i < index; i++) {
    const how = canHop(i === 0 ? BASE_SURFACE : trial[i - 1], trial[i], p).how ?? 'jump';
    if (arcConflicts(trial, i, how, p).includes(index)) return true;
  }
  return false;
}

function searchPlain(all: readonly ClimbPlatform[], prev: ClimbPlatform | Surface, cursor: Cursor, rules: TierRules, p: ReachParams): ClimbPlatform | undefined {
  const width = Math.round((rules.width[0] + rules.width[1]) / 2);
  const prevCenter = isPlatform(prev) ? centerOf(prev) : WORLD_WIDTH * 0.15;
  // Prefer the current direction, the farthest sideways first, lowest rise first.
  const centers: number[] = [];
  for (let c = width / 2 + EDGE; c <= WORLD_WIDTH - width / 2 - EDGE; c += 20) centers.push(c);
  centers.sort((a, b) => Math.sign(b - prevCenter) * cursor.dir - Math.sign(a - prevCenter) * cursor.dir || Math.abs(b - prevCenter) - Math.abs(a - prevCenter));
  for (let rise = rules.rise[0]; rise <= 170; rise += 10) {
    for (const c of centers) {
      if (Math.abs(c - prevCenter) < MIN_SIDE_STEP) continue;
      const candidate: ClimbPlatform = { kind: 'standard', left: Math.round(c - width / 2), right: Math.round(c + width / 2), h: Math.round(prev.h + rise) };
      if (acceptable(all, prev, candidate, p)) {
        cursor.dir = c > prevCenter ? 1 : -1;
        return candidate;
      }
    }
  }
  return undefined;
}

// Extra height that lifts `candidate` above the catching band of the last few hops
// whose arcs it overlaps (0 if none).
export function clearanceLift(all: readonly ClimbPlatform[], candidate: ClimbPlatform, p: ReachParams): number {
  let lift = 0;
  for (let i = Math.max(0, all.length - 6); i < all.length; i++) {
    const how = canHop(i === 0 ? BASE_SURFACE : all[i - 1], all[i], p).how ?? 'jump';
    const arc = hopArc(all, i, how, p);
    if (inArc(arc, candidate)) lift = Math.max(lift, Math.ceil(arc.peakH + ARC_MARGIN.abovePeak - candidate.h));
  }
  return lift;
}

// No two mushrooms in a row. No mover right after a leaf or a mover: the pet would
// have to wait for the mover to come into reach, and a leaf collapses about 1 s after
// landing (found in the full test-play, 2026-10-22).
function pickKind(rules: TierRules, rng: () => number, prev: ClimbPlatform | Surface): PlatformKind | 'mushroom' {
  const prevKind = isPlatform(prev) ? (prev.mushroom ? 'mushroom' : prev.kind) : 'standard';
  const allowed = (k: string) => !(prevKind === 'mushroom' && k === 'mushroom') && !((prevKind === 'leaf' || prevKind === 'mover') && k === 'mover');
  const entries = Object.entries(rules.weights).filter(([k, w]) => w > 0 && allowed(k)) as [
    PlatformKind | 'mushroom',
    number,
  ][];
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let roll = rng() * total;
  for (const [kind, w] of entries) {
    roll -= w;
    if (roll < 0) return kind;
  }
  return 'standard';
}

function makeCandidate(
  kind: PlatformKind | 'mushroom',
  prev: ClimbPlatform | Surface,
  cursor: Cursor,
  rules: TierRules,
  between: (r: [number, number]) => number,
): ClimbPlatform {
  const width = kind === 'mushroom' ? between(MUSHROOM_HOST_WIDTH) : between(rules.width);
  const prevHasMushroom = isPlatform(prev) && !!prev.mushroom;
  const rise = prevHasMushroom ? between(AFTER_MUSHROOM_RISE) : between(rules.rise);
  const prevCenter = isPlatform(prev) ? centerOf(prev) : WORLD_WIDTH * 0.15;
  const min = width / 2 + EDGE;
  const max = WORLD_WIDTH - width / 2 - EDGE;
  let center: number;
  if (isPlatform(prev) && prev.mushroom) {
    // After a mushroom: land toward the side with more room, and keep heading that
    // way, so the next platforms clear the launch's tall arc instead of crossing it.
    const cap = prev.left + prev.mushroom.at * (prev.right - prev.left);
    cursor.dir = cap < WORLD_WIDTH / 2 ? 1 : -1;
    center = cap + cursor.dir * between(AFTER_MUSHROOM_SIDE);
  } else {
    center = prevCenter + cursor.dir * between(rules.side);
  }
  if (center < min || center > max) {
    // Past the world's edge: stop at the edge if that is still a real step sideways;
    // otherwise turn back.
    const atEdge = Math.min(max, Math.max(min, center));
    if (Math.abs(atEdge - prevCenter) >= MIN_SIDE_STEP) center = atEdge;
    else {
      cursor.dir = cursor.dir === 1 ? -1 : 1;
      center = prevCenter + cursor.dir * between(rules.side);
    }
  }
  center = Math.min(max, Math.max(min, center));
  const h = Math.round(prev.h + rise);
  const left = Math.round(center - width / 2);
  const platform: ClimbPlatform = { kind: kind === 'mushroom' ? 'standard' : kind, left, right: left + Math.round(width), h };
  if (kind === 'mushroom') {
    // Put the mushroom on the far side, leaving the near side free to land on.
    platform.mushroom = { at: prevCenter < center ? 0.7 : 0.3 };
  }
  if (kind === 'mover') {
    // Horizontal, swinging back toward the side it came from, kept inside the world.
    const room = cursor.dir === 1 ? left - EDGE : WORLD_WIDTH - EDGE - platform.right;
    const range = Math.min(between(MOVER_RANGE), Math.max(0, room));
    if (range < 60) platform.kind = 'standard';
    else platform.mover = { axis: 'x', range: Math.round(-cursor.dir * range) };
  }
  return platform;
}

function fallback(prev: ClimbPlatform | Surface, cursor: Cursor): ClimbPlatform {
  const prevCenter = isPlatform(prev) ? centerOf(prev) : WORLD_WIDTH * 0.15;
  const center = Math.min(WORLD_WIDTH - 100, Math.max(100, prevCenter + cursor.dir * 160));
  cursor.dir = cursor.dir === 1 ? -1 : 1;
  return { kind: 'standard', left: Math.round(center - 80), right: Math.round(center + 80), h: Math.round(prev.h + 70) };
}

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

// Fill a plan: auto ranges are generated; manual ranges keep the platforms they had
// in `previous` (the same range of the same tier, same size), else get a first draft
// to edit. A kept range moves up or down with the platform just below it, so it
// stays joined to a regenerated range; `onKept` reports each move (the editor moves
// that range's trunks with it).
export function generateClimbPlatforms(
  plan: readonly TierPlan[],
  tiers: readonly WorldTier[],
  seed: number,
  p: ReachParams,
  previous?: Pick<Climb, 'plan' | 'platforms'>,
  onKept?: (kept: KeptRange) => void,
): ClimbPlatform[] {
  const platforms: ClimbPlatform[] = [];
  plan.forEach((tier, tierIndex) => {
    const worldTier = tiers.find((t) => t.id === tier.tier);
    if (!worldTier) throw new Error(`The plan's tier "${tier.tier}" is not one of the world's tiers`);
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
      const rng = mulberry32(rangeSeed(seed, tierIndex, rangeIndex));
      const rules = range.mode === 'manual' ? introRules(worldTier) : tierRules(worldTier);
      // A tier after the first opens with a store platform: a plain standard one.
      const opensTier = tierIndex > 0 && rangeIndex === 0;
      if (opensTier) platforms.push(...generatePlatforms(platforms, 1, storeRules(rules), rng, p));
      platforms.push(...generatePlatforms(platforms, opensTier ? count - 1 : count, rules, rng, p));
    });
  });
  const made = platforms.slice(0, planLength(plan));
  markTierStores(plan, made);
  return made;
}

// Rules for a store platform: standard platforms only, wide enough for the stall to
// stand taller than the pet.
export const STORE_WIDTH: [number, number] = [220, 240];
export function storeRules(rules: TierRules): TierRules {
  return {
    ...rules,
    weights: { standard: 1, leaf: 0, mover: 0, mushroom: 0 },
    width: [Math.max(rules.width[0], STORE_WIDTH[0]), Math.max(rules.width[1], STORE_WIDTH[1])],
  };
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
