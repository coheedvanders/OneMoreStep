// A climb: one complete layout of a world's platforms, made in the World Generator
// (GAME_DESIGN.md §6, "Climbs"). A world has several climbs; each run picks one at
// random. Platforms are numbered by their order in `platforms` (platform 1 = index 0),
// and that number is the player's score and decides the background tier.
//
// Positions are gameplay surfaces, not art: x is world px across the 720 px wide
// world, and h is the height of the walkable top above the base (the starting
// ground at h = 0), positive upward. The art is drawn from these surfaces.
// No runtime imports, so the logic can be unit-tested outside the game.
import type { ClimbDanger } from './dangers.ts';
import type { FallLine } from './fallLines.ts';
//
// Tiers belong to the world (content/worlds/<world>/world.json, owner 2026-10-22): an
// ordered list whose last tier is endless (generated during play, never planned).
// Functions that need them take the world's tier list.

import type { WorldTier } from '../content/schema.ts';

export type TierId = string;
export type PlannedTierId = TierId;
export type { WorldTier };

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
  // How many treats Generate places in this stage (owner, 2026-10-28: the World Generator's
  // stage table). Left out: by the placement chances, as before (levels/treats.ts).
  treats?: number;
  // How many wall-bounce gates Generate places in this stage, alternating sides (owner,
  // 2026-10-28: "set per climb"). Left out: by the gate chances, at least one a stage.
  walls?: number;
}

export type PlatformKind = 'standard' | 'leaf' | 'mover';

// A bouncy mushroom on its host platform: where along it (0 = left end, 1 = right end) and,
// when resized, its cap's width in px.
export interface ClimbMushroom {
  at: number;
  width?: number;
}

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
  // `width`: the cap's width in px (owner, 2026-10-28: resized in the World Builder); left
  // out, half the host's walkable width (MUSHROOM.capOfHostSurface).
  mushroom?: ClimbMushroom;
  // A store platform (owner, 2026-10-23): a static standard platform with the world's
  // shop stall on it. Every planned tier after the first opens with one; the owner
  // can add more in manual ranges. Shown as a plain platform in a world without a
  // store (world.json `store` and `platforms.store`).
  store?: true;
  // A gate (generator, 2026-10-23): the hop onto this platform needs help on purpose,
  // a momentum jump, the pet's skill, a double jump (with the skill), or a wall
  // bounce; the checker checks it with that help.
  gate?: GateKind;
  // A behaviour (owner, 2026-10-24; plain static standard platforms only): `falling`
  // shakes after you land, then drops away; `fading` fades out and back in on a timer
  // (levels/hazards.ts).
  behavior?: PlatformBehavior;
  // A side anchor (owner, 2026-10-26; standard platforms only): a branch growing from
  // the left or right edge of the screen, its surface flush with that edge. Landing on
  // it may shake something loose (levels/sideAnchor.ts).
  anchor?: 'left' | 'right';
}

export type GateKind = 'momentum' | 'skill' | 'doubleJump' | 'wall';
export type PlatformBehavior = 'falling' | 'fading';

// A wall-bounce trunk: placed by hand in a manual range, or `generated` for an auto
// range's wall-bounce gate (Generate redoes those and keeps the hand-placed ones).
// faceX/faceDir describe the straight face as in WallBounceSurface; heights are
// above the base.
export interface ClimbWall {
  faceX: number;
  faceDir: -1 | 1;
  bottomH: number;
  topH: number;
  generated?: true;
  // Standing free of the sides (owner, 2026-10-31: "anywhere"; levels/wallAnchor.ts
  // freeWallAt): the editor keeps it where it is put instead of anchoring it to a side.
  anywhere?: true;
}

// A wall pusher's arm in the run (owner, 2026-10-24; levels/pushers.ts, placed as a
// danger since 2026-10-28, levels/dangers.ts): sliding out from the left (side -1) or
// right (1) screen edge, its centre at height `h` above the base, reaching `reach` px
// from the edge when fully out (its own length, 2026-10-31). Its cycle: `waitMs` in the
// wall, then out, hold and back (PUSHER), shifted by `offsetMs`.
export interface ClimbPusher {
  side: -1 | 1;
  h: number;
  reach: number;
  waitMs: number;
  offsetMs: number;
}

// A treat, the collectible currency (owner, 2026-10-22): its centre, world px across
// and height above the base. Visual and pickup only; it never collides. `hand` marks
// one placed by hand in a manual range (Generate keeps it; generated ones are redone).
export interface ClimbTreat {
  x: number;
  h: number;
  hand?: boolean;
}

// A climb's type (owner, 2026-10-26): an atlas climb is a world's introduction, a fixed
// number of floors with the world's atlas at the top; an endless climb is unlocked by
// the atlas, its hand-made floors followed by random ones forever (from about #1000).
export type ClimbType = 'atlas' | 'endless';
export const CLIMB_TYPES: readonly ClimbType[] = ['atlas', 'endless'];

// The fonts a climb's text can use (owner, 2026-10-26: five, matching the game's art;
// the game bundles them, game/src/ui/textFonts.ts).
export const TEXT_FONT_IDS = ['fredoka', 'baloo', 'nunito', 'sniglet', 'chewy'] as const;
export type TextFontId = (typeof TEXT_FONT_IDS)[number];

// Free text placed in a climb (owner, 2026-10-26): world px across, height above the
// base, size in px, angle in degrees, one of the game's text fonts (TEXT_FONTS), and a
// #rrggbb colour. Decoration only.
export interface ClimbText {
  text: string;
  x: number;
  h: number;
  size: number;
  angle: number;
  font: string;
  color: string;
}

export interface Climb {
  version: 1;
  world: string; // the world's id (content/worlds/<id>)
  id: string;
  name: string;
  // Atlas or endless (owner, 2026-10-26). Climbs saved before then are endless.
  type?: ClimbType;
  // Seed the auto ranges were generated from (regenerating with it gives the same
  // auto platforms).
  seed: number;
  plan: TierPlan[];
  platforms: ClimbPlatform[];
  walls: ClimbWall[];
  // Treats: generated in auto ranges, placed by hand in manual ranges. Optional, so
  // climbs saved before treats existed still load.
  treats?: ClimbTreat[];
  // The dangers placed by platforms (owner, 2026-10-28; levels/dangers.ts): the storm
  // cloud, the chaser bees and the wall pusher, each with its side and trigger. They
  // replaced `pushers` and the storm and bee floor ranges (`punisher`, `chaser`), which
  // older files may still carry and nothing reads. Optional.
  dangers?: ClimbDanger[];
  texts?: ClimbText[];
  // The Falling start / Falling stop lines (owner, 2026-10-30; levels/fallLines.ts): where
  // the collapse wave starts and stops. Optional; none = its automatic start (#300).
  fallLines?: FallLine[];
  // A store platform on every multiple of this floor, the endless part included (owner,
  // 2026-10-27: set per climb in the World Generator). Missing: storeEveryOf's spacing.
  storeEvery?: number;
}

export function climbTypeOf(climb: Pick<Climb, 'type'>): ClimbType {
  return climb.type ?? 'endless';
}

// A climb's file in its world's folder: <world>-<type>-<id>.json (owner, 2026-10-26).
export function climbFileName(climb: Pick<Climb, 'world' | 'id' | 'type'>): string {
  return `${climb.world}-${climbTypeOf(climb)}-${climb.id}.json`;
}

export const WORLD_WIDTH = 720;

// Each world has up to this many climbs of each type, one picked at random per run
// (owner, 2026-10-22; per type since 2026-10-26), saved as
// content/worlds/<world>/climb/<world>-<type>-climb01.json … climb10.json.
export const CLIMBS_PER_WORLD = 10;

export function climbFileId(n: number): string {
  return `climb${String(n).padStart(2, '0')}`;
}

// The world's last tier: endless, generated during play.
export function endlessTier(tiers: readonly WorldTier[]): WorldTier {
  return tiers[tiers.length - 1];
}

// The tiers laid out in a plan (all but the endless one).
export function plannedTiers(tiers: readonly WorldTier[]): readonly WorldTier[] {
  return tiers.slice(0, -1);
}

// The world's recommended plan (owner may edit every number in the World
// Generator): each planned tier opens with a short hand-placed stretch (its
// manualIntro) that introduces its new platform type, then generates the rest.
// For The Sprout Trail: Starting 1–100, Lower 101–300, Mid 301–600, High 601–999
// (Confirmed 2026-10-22), then the endless Peak.
export function defaultPlan(tiers: readonly WorldTier[]): TierPlan[] {
  const plan: TierPlan[] = [];
  let next = 1;
  for (const t of plannedTiers(tiers)) {
    const count = t.platforms ?? 1;
    const manual = Math.min(count, t.manualIntro ?? 0);
    const from = next;
    const to = next + count - 1;
    const ranges: ClimbRange[] = [];
    if (manual > 0) ranges.push({ from, to: from + manual - 1, mode: 'manual' });
    if (manual < count) ranges.push({ from: from + manual, to, mode: 'auto' });
    plan.push({ tier: t.id, from, to, ranges });
    next = to + 1;
  }
  return plan;
}

// The World Generator's plan for a number of platforms (owner, 2026-10-25): every tier
// of the world, the endless one too, gets an equal share (the last takes any remainder),
// one generated range each; past the last platform the run carries on endlessly in the
// last tier. 1000 → five tiers of 200.
export function evenPlan(tiers: readonly WorldTier[], total: number): TierPlan[] {
  const count = Math.max(tiers.length, Math.round(total));
  const share = Math.floor(count / tiers.length);
  return tiers.map((t, i) => {
    const from = i * share + 1;
    const to = i === tiers.length - 1 ? count : (i + 1) * share;
    return { tier: t.id, from, to, ranges: [{ from, to, mode: 'auto' as const }] };
  });
}

// How often a store platform comes: a tier's share in a climb laid out by evenPlan (its
// plan includes the endless tier), on every multiple of it, the endless part included;
// otherwise `fallback` (PLACEMENT.rules.stores.everyFloors).
export function storeEveryOf(plan: readonly TierPlan[], tiers: readonly WorldTier[], fallback: number): number {
  const endless = endlessTier(tiers).id;
  if (!plan.length || !plan.some((t) => t.tier === endless)) return fallback;
  return Math.max(1, plan[0].to - plan[0].from + 1);
}

// A climb's plan from the World Generator's stage table (owner, 2026-10-27: the floors
// are set per climb, each stage its number, all of them generated): the world's stages
// in order with their floors (one number per planned stage; 0 leaves a stage out), each
// one generated range; the endless stage follows the last floor.
// `treats`: each stage's treat count, in the same order (left out: by chance); `walls`: its
// wall-bounce gates (left out: by chance, at least one a stage).
export function planFromFloors(tiers: readonly WorldTier[], floors: readonly number[], treats?: readonly number[], walls?: readonly number[]): TierPlan[] {
  const plan: TierPlan[] = [];
  let next = 1;
  plannedTiers(tiers).forEach((t, i) => {
    const count = Math.max(0, Math.round(floors[i] ?? 0));
    if (count === 0) return;
    const from = next;
    const to = next + count - 1;
    const treatCount = treats?.[i];
    const wallCount = walls?.[i];
    plan.push({
      tier: t.id,
      from,
      to,
      ranges: [{ from, to, mode: 'auto' }],
      ...(treatCount !== undefined && Number.isFinite(treatCount) ? { treats: Math.max(0, Math.round(treatCount)) } : {}),
      ...(wallCount !== undefined && Number.isFinite(wallCount) ? { walls: Math.max(0, Math.round(wallCount)) } : {}),
    });
    next = to + 1;
  });
  return plan;
}

// The store spacing a climb uses: its own (set in the World Generator), else storeEveryOf.
export function climbStoreEvery(climb: Pick<Climb, 'plan' | 'storeEvery'>, tiers: readonly WorldTier[], fallback: number): number {
  return climb.storeEvery && climb.storeEvery >= 1 ? Math.round(climb.storeEvery) : storeEveryOf(climb.plan, tiers, fallback);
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

// The tier a platform number belongs to (numbers past the plan are in the world's
// endless tier).
export function tierOf(plan: readonly TierPlan[], n: number, tiers: readonly WorldTier[]): TierId {
  for (const tier of plan) if (n >= tier.from && n <= tier.to) return tier.tier;
  return endlessTier(tiers).id;
}

// Index of that tier in the world's list (0 for the starting ground).
export function tierIndexOf(plan: readonly TierPlan[], n: number, tiers: readonly WorldTier[]): number {
  if (n <= 0) return 0;
  return Math.max(0, tiers.findIndex((t) => t.id === tierOf(plan, n, tiers)));
}

// Background progress (0–1) for standing on platform n, so the tiers follow
// platform numbers (GAME_DESIGN.md §8): each tier's platforms spread evenly across
// that tier's share of the background progression (from its backgroundStart to the
// next tier's). The endless tier eases to 1 over its first `endlessSpan` platforms.
export function progressForPlatform(plan: readonly TierPlan[], n: number, tiers: readonly WorldTier[], endlessSpan = 100): number {
  if (n <= 0) return 0;
  const tierIndex = tierIndexOf(plan, n, tiers);
  const start = tiers[tierIndex].backgroundStart;
  if (tierIndex === tiers.length - 1) {
    // From the endless tier's first platform (in the plan, or just after it).
    const peak = plan.find((t) => t.tier === tiers[tierIndex].id);
    const into = n - (peak ? peak.from - 1 : planLength(plan));
    return Math.min(1, start + (1 - start) * Math.min(1, into / endlessSpan));
  }
  const tier = plan.find((t) => t.tier === tiers[tierIndex].id);
  if (!tier) return start;
  const end = tiers[tierIndex + 1]?.backgroundStart ?? 1;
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
