import { DEV_FLAGS } from '../config/devFlags';
import { isPetId, type PetId } from '../pets/petIds';

// Single source of truth for the selected pet. Every scene reads it from here.
// Local persistence and the player-facing selection UI arrive in Milestone 10.

// TEMPORARY development default. The initial default pet for first-time players is
// an Open decision (GAME_DESIGN.md §3); this is not that decision.
const DEV_DEFAULT_PET: PetId = 'boba';

let selected: PetId = isPetId(DEV_FLAGS.petOverride) ? DEV_FLAGS.petOverride : DEV_DEFAULT_PET;

export function getSelectedPet(): PetId {
  return selected;
}

export function setSelectedPet(pet: PetId): void {
  selected = pet;
}
