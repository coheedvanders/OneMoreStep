import type { StageAllow, StageDanger, StagePlatform, WorldTier } from '../content/schema.ts';
import { inRanges, planLength, type FloorRange, type TierPlan } from './climb.ts';

// What a stage lets the generator place and the run bring (owner, 2026-10-27: each
// stage lists the platforms and dangers that can be generated there; world.json stage
// `platforms` and `dangers`). A stage without a list keeps the usual rules (every type
// from its own floor: leaves #30, falling #100, the storm #800, pushers #1000 …). With a
// list (owner, the same day: a type turned on also comes earlier):
// - a type it leaves out never comes in that stage;
// - a type it names comes from its usual floor if that falls inside the stage (or
//   before it), so a stage keeps its introductions; otherwise from the stage's first
//   floor (fading platforms listed in the first stage come from #1).
// A climb's own hazard ranges (the World Builder's Hazard ranges) are more specific and
// decide that danger by themselves (dangerActive).

// A floor's stage: its list (if any) and its first and last floor (Infinity for the
// endless stage), in the numbering the caller uses.
export interface StageAt {
  allow?: StageAllow;
  from: number;
  to: number;
}

export type StageLookup = (floor: number) => StageAt;

// The floor a platform kind (or what it needs) starts at in this stage: `usualFrom`
// without a list, Infinity when the list leaves it out.
export function typeStart(stage: StageAt | undefined, kind: StagePlatform | StageDanger, usualFrom: number, list: 'platforms' | 'dangers'): number {
  const named = stage?.allow?.[list];
  if (!stage || !named) return usualFrom;
  if (!(named as readonly string[]).includes(kind)) return Infinity;
  // (A danger that never comes by itself, Infinity, comes from the stage's start.)
  return Number.isFinite(usualFrom) && usualFrom <= stage.to ? usualFrom : stage.from;
}

export function platformStart(stage: StageAt | undefined, kind: StagePlatform, usualFrom: number): number {
  return typeStart(stage, kind, usualFrom, 'platforms');
}

// Whether a danger may target or reach a platform in this stage at all (not left out).
export function allowsDanger(stage: StageAt | undefined, kind: StageDanger): boolean {
  const named = stage?.allow?.dangers;
  return !named || named.includes(kind);
}

// Whether a danger comes while the pet stands on `floor`: a climb's own ranges for it
// decide alone; otherwise the stage's list (from its usual floor or the stage's start,
// as typeStart); without a list, from `usualFrom` (Infinity: never, as the bees without
// ranges).
export function dangerActive(stage: StageAt | undefined, kind: StageDanger, floor: number, climbRanges: readonly FloorRange[] | undefined, usualFrom: number): boolean {
  if (climbRanges?.length) return inRanges(climbRanges, floor);
  return floor >= typeStart(stage, kind, usualFrom, 'dangers');
}

// The stage of a platform number in a plan (past the plan: the endless stage).
export function stageAt(plan: readonly TierPlan[], tiers: readonly WorldTier[]): StageLookup {
  const end = planLength(plan);
  const endless = tiers[tiers.length - 1];
  return (floor) => {
    const n = Math.max(1, floor);
    const t = plan.find((p) => n >= p.from && n <= p.to);
    if (t) return { allow: tiers.find((w) => w.id === t.tier)?.allow, from: t.from, to: t.to };
    return { allow: endless?.allow, from: end + 1, to: Infinity };
  };
}
