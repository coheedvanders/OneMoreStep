import type { PetSkill } from '../../../shared/src/content/schema';
import { bobaBehavior } from './boba/behavior';
import { nitroPounce } from './boba/skills';
import { chocoBehavior } from './choco/behavior';
import { pawquake } from './choco/skills';
import type { SignatureSkill } from './skills';

// The pets' own code (owner, 2026-10-25: one folder per pet, pets/<id>/behavior.ts and
// skills.ts, so a pet's code never tangles with the shared rules). A pet that is only
// content (a pet.json and its art, no code folder) still plays: it gets the shared
// behaviour with the skill its pet.json names.

export interface PetBehavior {
  id: string;
  skill: SignatureSkill | null;
}

const BEHAVIORS: Record<string, PetBehavior> = { boba: bobaBehavior, choco: chocoBehavior };
const SKILLS: Record<PetSkill, SignatureSkill> = { nitroPounce, pawquake };

// A pet's behaviour. pet.json's `skill` is the source of truth for which skill a pet
// has; a behaviour module naming another one is reported and the pet.json one used.
export function petBehavior(id: string, contentSkill: PetSkill | null | undefined): PetBehavior {
  const own = BEHAVIORS[id];
  const skill = contentSkill ? SKILLS[contentSkill] : null;
  if (!own) return { id, skill };
  if ((own.skill?.id ?? null) !== (contentSkill ?? null)) {
    console.warn(`pets/${id}/behavior.ts has the skill "${own.skill?.id ?? 'none'}" but its pet.json says "${contentSkill ?? 'none'}"; using pet.json's`);
    return { ...own, skill };
  }
  return own;
}
