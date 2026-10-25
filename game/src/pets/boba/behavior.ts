import type { PetBehavior } from '../index';
import { carrot } from './skills';
import { rocket } from './ultimate';

// Boba's own behaviour: what makes Boba Boba in code. Every pet shares the physics,
// movement, collision and double-jump rules (CLAUDE.md); a pet differs in its art
// (game/content/pets/boba/pet.json) and here: its signature skill (the carrot) and its
// ultimate (the rocket).
export const bobaBehavior: PetBehavior = {
  id: 'boba',
  skill: carrot,
  ultimate: rocket,
};
