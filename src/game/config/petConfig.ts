import type { PetId } from '../pets/petIds';

// Pet sizing, physics, and animation thresholds. All values are TEMPORARY tuning
// defaults until playtesting (GAME_DESIGN.md §5); none is a final design value.

export const PET_SIZE = {
  // Standing height as a fraction of the logical viewport height (1280). Using the
  // logical height, not the expanded screen height, keeps the pet the same size in
  // the world on every device. Tuning range 0.10–0.15.
  standingHeightOfViewport: 0.12,
  // Visual-only multiplier per pet, for making the two read as comparable sizes.
  // Never affects the physics body. At equal standing height Choco (long body)
  // looked much bigger than Boba (height mostly ears), so: Boba 13.2%, Choco 10.8%.
  perPet: { boba: 1.1, choco: 0.9 } satisfies Record<PetId, number>,
  // The atlas is drawn at this multiple of on-screen size, for sharpness on
  // high-density screens, capped at maxAtlasSize per side.
  atlasOversample: 2,
  maxAtlasSize: 2048,
} as const;

// One collision body shared by both pets (same physics; GAME_DESIGN.md §3).
// Deliberately not derived from sprite or image dimensions.
export const PET_BODY = {
  width: 72,
  height: 116,
} as const;

export const MOVEMENT = {
  gravity: 2000, // px/s²
  runSpeed: 260, // px/s
  airAcceleration: 1800, // px/s² toward the input direction while airborne
  jumpVelocity: 820, // px/s upward; peak height ≈ v² / 2g ≈ 168 px
  maxFallSpeed: 1200, // px/s
} as const;

export const PET_ANIM_THRESHOLDS = {
  // |vx| above this while grounded counts as walking.
  walkSpeed: 10,
  // While airborne, |vy| below this counts as the apex of the jump.
  apexBand: 160,
} as const;
