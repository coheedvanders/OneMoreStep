import type Phaser from 'phaser';
import type { PetSkill, PetUltimate } from '../../../shared/src/content/schema';
import { petContent } from '../content/content';
import { bobaBehavior } from './boba/behavior';
import { carrot } from './boba/skills';
import { rocket } from './boba/ultimate';
import { chocoBehavior } from './choco/behavior';
import { pawquake } from './choco/skills';
import { windDash } from './choco/ultimate';
import type { SignatureSkill } from './skills';
import type { PetUltimateDef } from './ultimate';

// The pets' own code (owner, 2026-10-25: one folder per pet, pets/<id>/behavior.ts,
// skills.ts and ultimate.ts, so a pet's code never tangles with the shared rules). A pet
// that is only content (a pet.json and its art, no code folder) still plays: it gets the
// shared behaviour with the skill and ultimate its pet.json names.

export interface PetBehavior {
  id: string;
  skill: SignatureSkill | null;
  ultimate: PetUltimateDef | null;
}

const BEHAVIORS: Record<string, PetBehavior> = { boba: bobaBehavior, choco: chocoBehavior };
const SKILLS: Record<PetSkill, SignatureSkill> = { carrot, pawquake };
const ULTIMATES: Record<PetUltimate, PetUltimateDef> = { wind: windDash, rocket };

// A pet's behaviour. pet.json's `skill` and `ultimate` are the source of truth; a
// behaviour module naming another one is reported and the pet.json one used.
export function petBehavior(id: string, contentSkill: PetSkill | null | undefined, contentUltimate?: PetUltimate | null): PetBehavior {
  const own = BEHAVIORS[id];
  const skill = contentSkill ? SKILLS[contentSkill] : null;
  const ultimate = contentUltimate ? ULTIMATES[contentUltimate] : null;
  if (!own) return { id, skill, ultimate };
  for (const [what, mine, theirs] of [
    ['skill', own.skill?.id ?? null, contentSkill ?? null],
    ['ultimate', own.ultimate?.id ?? null, contentUltimate ?? null],
  ] as const) {
    if (mine !== theirs) console.warn(`pets/${id}/behavior.ts has the ${what} "${mine ?? 'none'}" but its pet.json says "${theirs ?? 'none'}"; using pet.json's`);
  }
  return { ...own, skill, ultimate };
}

// Queue the art a pet's skill and ultimate need (call in the run's preload).
export function loadPetAbilityArt(scene: Phaser.Scene, id: string): void {
  const content = petContent(id);
  const b = petBehavior(id, content.skill, content.ultimate);
  b.skill?.load?.(scene, content);
  b.ultimate?.load?.(scene, content);
}
