import { DEV_FLAGS } from '../config/devFlags';
import { GAME } from '../content/content';
import { isPetId, petIds, type PetId } from '../pets/petIds';
import { loadSelectedPet, saveSelectedPet } from './petSelectionStorage';

// Single source of truth for the selected pet. Every scene reads it from here.
// The choice is remembered locally (petSelectionStorage.ts) and restored on the
// next visit; a first-time player gets content/game.json defaultPet (Confirmed:
// Choco). A saved pet that no longer exists in content/pets is ignored.

// The player's choice: the ?pet= dev flag (this session only, not saved), else the
// saved choice. Null means a first-time player who hasn't chosen yet.
let chosen: PetId | null = isPetId(DEV_FLAGS.petOverride) ? DEV_FLAGS.petOverride : loadSelectedPet(petIds());

// The pet to play and to pre-select: the player's choice, else the default.
export function getSelectedPet(): PetId {
  return chosen ?? GAME.defaultPet;
}

// Select a pet and remember it. If storage is unavailable, the choice still holds
// for this session.
export function setSelectedPet(pet: PetId): void {
  chosen = pet;
  saveSelectedPet(pet);
}
