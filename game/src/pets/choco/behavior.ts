import type { PetBehavior } from '../index';
import { pawquake } from './skills';
import { windDash } from './ultimate';

// Choco's own behaviour: what makes Choco Choco in code. Every pet shares the physics,
// movement, collision and double-jump rules (CLAUDE.md); a pet differs in its art
// (game/content/pets/choco/pet.json) and here: its signature skill (Pawquake) and its
// ultimate (the wind).
export const chocoBehavior: PetBehavior = {
  id: 'choco',
  skill: pawquake,
  ultimate: windDash,
};
