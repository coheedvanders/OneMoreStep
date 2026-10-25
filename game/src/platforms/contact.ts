import type { Pet } from '../entities/Pet';

const TOP_TOLERANCE = 4; // px

// Is the pet's body resting on a surface whose walkable top is `top` and which
// spans `left`..`right`? Geometry only; callers add any velocity conditions.
export function restsOn(pet: Pet, left: number, right: number, top: number): boolean {
  const b = pet.body;
  return Math.abs(b.bottom - top) <= TOP_TOLERANCE && b.right > left && b.left < right;
}
