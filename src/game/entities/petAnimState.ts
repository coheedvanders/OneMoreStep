import { PET_ANIM_THRESHOLDS } from '../config/petConfig';

// 'grab' and 'wallJump' come from the wall-bounce state (Pet.setWallGrab /
// startWallJump), not from velocity.
export type PetAnimState = 'idle' | 'walk' | 'rise' | 'apex' | 'fall' | 'grab' | 'wallJump' | 'trick';

// Choose the animation purely from physics state: grounded flag and velocity
// (y is positive downward). Never from the current animation frame.
export function selectPetAnimState(grounded: boolean, vx: number, vy: number): PetAnimState {
  if (grounded) return Math.abs(vx) > PET_ANIM_THRESHOLDS.walkSpeed ? 'walk' : 'idle';
  if (vy < -PET_ANIM_THRESHOLDS.apexBand) return 'rise';
  if (vy > PET_ANIM_THRESHOLDS.apexBand) return 'fall';
  return 'apex';
}
