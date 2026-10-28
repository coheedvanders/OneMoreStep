import { DEFAULT_STAGE_GAPS, type StageAllow, type StageDanger, type StageGap, type StagePlatform, type WorldTier } from '../content/schema.ts';
import { planLength, type TierPlan } from './climb.ts';

// What a stage lets the generator place and the run bring (owner, 2026-10-27: each
// stage lists the platforms and dangers that can be generated there; world.json stage
// `platforms` and `dangers`). A stage without a list keeps the usual rules (every type
// from its own floor: leaves #30, falling #100, the storm #800, pushers #1000 …). With a
// list (owner, the same day: a type turned on also comes earlier):
// - a type it leaves out never comes in that stage;
// - a type it names comes from its usual floor if that falls inside the stage (or
//   before it), so a stage keeps its introductions; otherwise from the stage's first
//   floor (fading platforms listed in the first stage come from #1). A list that names
//   what the usual rules bring into the stage generates exactly as without one.

// A floor's stage: its list (if any) and its first and last floor (Infinity for the
// endless stage), in the numbering the caller uses.
export interface StageAt {
  allow?: StageAllow;
  from: number;
  to: number;
  // How many wall-bounce gates a climb gives the stage (TierPlan.walls; owner, 2026-10-28).
  walls?: number;
}

export type StageLookup = (floor: number) => StageAt;

// The floor a type starts at in this stage. `typeFrom` is the type's usual first floor
// (for movers the earliest of their variants), `ownFrom` a variant's own (an up-and-down
// mover's, a mushroom on a mover's; the type's by default). Without a list: `ownFrom`.
// Left out of the list: Infinity. Listed: `ownFrom` when the type already comes by this
// stage's last floor (so every variant keeps its usual start), else the stage's first
// floor (a danger that never comes by itself, Infinity, too).
export function typeStart(stage: StageAt | undefined, kind: StagePlatform | StageDanger, typeFrom: number, list: 'platforms' | 'dangers', ownFrom = typeFrom): number {
  const named = stage?.allow?.[list];
  if (!stage || !named) return ownFrom;
  if (!(named as readonly string[]).includes(kind)) return Infinity;
  return Number.isFinite(typeFrom) && typeFrom <= stage.to ? ownFrom : stage.from;
}

export function platformStart(stage: StageAt | undefined, kind: StagePlatform, typeFrom: number, ownFrom = typeFrom): number {
  return typeStart(stage, kind, typeFrom, 'platforms', ownFrom);
}

// Whether a danger may target or reach a platform in this stage at all (not left out).
export function allowsDanger(stage: StageAt | undefined, kind: StageDanger): boolean {
  const named = stage?.allow?.dangers;
  return !named || named.includes(kind);
}

// Whether a stage has this kind of floor gap (owner, 2026-10-28; world.json stage `gaps`):
// without a list, normal, double jump and skill (the combinations are turned on by hand).
export function gapAllowed(stage: StageAt | undefined, gap: StageGap): boolean {
  return (stage?.allow?.gaps ?? DEFAULT_STAGE_GAPS).includes(gap);
}

// The stage of a platform number in a plan (past the plan: the endless stage).
export function stageAt(plan: readonly TierPlan[], tiers: readonly WorldTier[]): StageLookup {
  const end = planLength(plan);
  const endless = tiers[tiers.length - 1];
  return (floor) => {
    const n = Math.max(1, floor);
    const t = plan.find((p) => n >= p.from && n <= p.to);
    if (t) return { allow: tiers.find((w) => w.id === t.tier)?.allow, from: t.from, to: t.to, walls: t.walls };
    return { allow: endless?.allow, from: end + 1, to: Infinity };
  };
}
