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

// Raised 2026-10-21 after owner feedback that movement felt slow (was run 260,
// gravity 2000, jump 820). Still untuned.
export const MOVEMENT = {
  gravity: 2600, // px/s²
  runSpeed: 400, // px/s
  airAcceleration: 2600, // px/s² toward the input direction while airborne
  jumpVelocity: 1040, // px/s upward; peak height ≈ v² / 2g ≈ 208 px
  maxFallSpeed: 1400, // px/s
} as const;

// Wall bounce (GAME_DESIGN.md §7.5). Confirmed behaviour: on contact the airborne
// pet holds onto the wall, then slides down gradually; pressing JUMP bounces it off.
// Every number here is a TEMPORARY tuning value.
export const WALL_BOUNCE = {
  holdMs: 250, // time the pet hangs still after grabbing the wall
  slideAcceleration: 600, // px/s² while sliding (normal gravity is MOVEMENT.gravity)
  maxSlideSpeed: 220, // px/s
  awaySpeed: 420, // px/s pushed away from the wall
  upSpeed: 980, // px/s upward; extra rise ≈ v² / 2g ≈ 185 px
  // Horizontal input is ignored this long after a bounce, so holding toward the
  // wall doesn't cancel the push-off straight away.
  controlLockMs: 180,
  cooldownMs: 250,
  // Grab the same wall again only after landing or touching another wall.
  sameWallNeedsReset: true,
  // How close (px) the body must be to the face to count as touching it.
  contactTolerance: 3,
};

export const PET_ANIM_THRESHOLDS = {
  // |vx| above this while grounded counts as walking.
  walkSpeed: 10,
  // While airborne, |vy| below this counts as the apex of the jump.
  apexBand: 160,
} as const;
