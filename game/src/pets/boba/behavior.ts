import type { PetBehavior } from '../index';
import { nitroPounce } from './skills';

// Boba's own behaviour: what makes Boba Boba in code. Every pet shares the physics,
// movement, collision and double-jump rules (CLAUDE.md); a pet differs in its art
// (game/content/pets/boba/pet.json) and here: its signature skill, and any behaviour of its
// own added later.
export const bobaBehavior: PetBehavior = {
  id: 'boba',
  skill: nitroPounce,
};
