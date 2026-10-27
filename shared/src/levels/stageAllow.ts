import type { StageAllow, StageDanger, StagePlatform, WorldTier } from '../content/schema.ts';
import { tierOf, type TierPlan } from './climb.ts';

// What a stage lets the generator place and the run bring (owner, 2026-10-27: each
// stage lists the platforms and dangers that can be generated there; world.json stage
// `platforms` and `dangers`). A stage without a list allows everything, as before. A
// list only takes away: a type it names still starts at its own floor by the placement
// rules (TEMPORARY reading of the request; GAME_DESIGN §14).

// The allowance at a floor (the generator's numbering), or undefined for "everything".
export type AllowAt = (floor: number) => StageAllow | undefined;

export function allowsPlatform(allow: StageAllow | undefined, kind: StagePlatform): boolean {
  return !allow?.platforms || allow.platforms.includes(kind);
}

export function allowsDanger(allow: StageAllow | undefined, kind: StageDanger): boolean {
  return !allow?.dangers || allow.dangers.includes(kind);
}

// The allowance of the stage a platform number falls in (past the plan: the endless stage).
export function allowAt(plan: readonly TierPlan[], tiers: readonly WorldTier[]): AllowAt {
  return (floor) => tiers.find((t) => t.id === tierOf(plan, Math.max(1, floor), tiers))?.allow;
}
