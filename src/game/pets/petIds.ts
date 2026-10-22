import { isPetId as isKnownPet, petContent, petIds as knownPetIds } from '../content/content';

// Pets are content (owner, 2026-10-22): each is content/pets/<id>/pet.json, and its
// id is the folder name. Adding a pet needs no code.
export type PetId = string;

export const isPetId: (value: unknown) => value is PetId = isKnownPet;

// Every pet, in selection order.
export function petIds(): PetId[] {
  return knownPetIds();
}

export function petName(pet: PetId): string {
  return petContent(pet).name;
}
