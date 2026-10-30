// The pet a first-time player starts with is content/game.json defaultPet (Choco,
// Confirmed 2026-10-22; GAME_DESIGN.md §3).

// Pet sizing, physics, and animation thresholds. All values below are TEMPORARY
// tuning defaults until playtesting (GAME_DESIGN.md §5); none is a final design value.

export const PET_SIZE = {
  // Standing height as a fraction of the logical viewport height (1280). Using the
  // logical height, not the expanded screen height, keeps the pet the same size in
  // the world on every device. Tuning range 0.10–0.15; 0.105 since playtest feedback
  // (2026-10-23: "scale the pet a bit smaller"; was 0.12). Visual only: the body stays
  // PET_BODY, so every reach and climb measures the same.
  standingHeightOfViewport: 0.105,
  // Each pet's visual-only size multiplier is its pet.json sizeScale (Boba 1.1 and
  // Choco 0.9, so they read as comparable: 11.6% and 9.5%). Never physics.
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
// gravity 2000, jump 820). Still untuned. Mutable so the dev tuning panel can
// change values live; the game reads them every frame.
export interface MovementTuning {
  gravity: number; // px/s²
  runSpeed: number; // px/s
  airAcceleration: number; // px/s² toward the input direction while airborne
  // px/s² of slowing when no direction is held during a normal jump (0 = keep
  // momentum). Launches (wall bounce, mushroom) always keep their momentum.
  airBrake: number;
  jumpVelocity: number; // px/s upward; peak height ≈ v² / 2g
  maxFallSpeed: number; // px/s
}

export const MOVEMENT_DEFAULTS: Readonly<MovementTuning> = Object.freeze({
  gravity: 2600,
  runSpeed: 400,
  airAcceleration: 2600,
  airBrake: 2600,
  jumpVelocity: 1040, // peak ≈ 208 px in theory, ≈ 199 px measured
  maxFallSpeed: 1400,
});

export const MOVEMENT: MovementTuning = { ...MOVEMENT_DEFAULTS };

// Momentum jump (owner, 2026-10-22, inspired by Icy Tower; GAME_DESIGN.md §5).
// Confirmed behaviour: holding a direction on the ground ramps the pet from walking
// (MOVEMENT.runSpeed) to running; a faster run jumps higher; landing and jumping
// again quickly keeps the speed; near-full momentum jumps play the tricks flip.
// Chained momentum jumps (owner, 2026-10-22) raise the jump further, up to 2× its
// normal height, so a run of them can skip up to about two platforms.
// A jump with no momentum is unchanged, so every climb stays reachable. The numbers
// are TEMPORARY tuning values (live in the tuning panel).
//
// Jump height multiplier = min(maxJumpMultiplier, 1 + momentum × (jumpBoost +
// chainBoost × chain)), where chain counts the momentum jumps chained before this
// one. At full momentum: 1.5× alone, then 1.75×, then 2× (the cap).
export interface MomentumTuning {
  runSpeed: number; // px/s at full momentum
  rampMs: number; // holding one direction on the ground, walk → full run
  jumpBoost: number; // extra jump HEIGHT at full momentum (0.5 = +50%)
  chainBoost: number; // extra height added by each chained momentum jump
  maxJumpMultiplier: number; // cap on the jump height multiplier (2 = twice the normal jump)
  chainFrom: number; // momentum (0–1) a jump needs to count as a momentum jump
  chainWindowMs: number; // landing → next jump within this keeps the chain going
  keepMs: number; // after landing, momentum survives this long without input
  landingKeep: number; // share of the momentum a landing keeps (owner, 2026-10-27)
  tricksAt: number; // momentum (0–1) from which a jump plays the tricks flip
}

export const MOMENTUM_DEFAULTS: Readonly<MomentumTuning> = Object.freeze({
  runSpeed: 600,
  rampMs: 300, // was 800 ms: too slow for 110–190 px platforms that turn every 2–3 hops (full test, 2026-10-22)
  jumpBoost: 0.5,
  chainBoost: 0.25,
  maxJumpMultiplier: 2,
  chainFrom: 0.5,
  chainWindowMs: 300,
  keepMs: 200,
  // A landing cuts the momentum to this share (owner, 2026-10-27: a jump pressed right
  // after landing was a full momentum jump that skipped two floors). 0.4 is under
  // chainFrom, so an instant re-jump is a plain jump (1.2× height) and breaks the chain;
  // running on rebuilds it (0.4 → full in about 180 ms). TEMPORARY.
  landingKeep: 0.4,
  tricksAt: 0.8,
});

export const MOMENTUM: MomentumTuning = { ...MOMENTUM_DEFAULTS };

// Turning in mid-air during a floor combo (owner, 2026-10-23): steering toward the
// opposite direction is stronger, and the turn keeps the momentum (and its chain)
// instead of resetting it, now heading the new way. On the ground, and outside a
// combo, turning works as before. The boost grows with the combo (owner, 2026-10-23):
// from `startMultiplier` at the combo's start up to `maxMultiplier` at `maxAtFloors`
// floors, then stays there (comboTurnMultiplier in state/floorCombo.ts). TEMPORARY values.
export const COMBO_AIR_TURN = {
  startMultiplier: 1.5, // × MOVEMENT.airAcceleration while reversing, as a combo starts
  maxMultiplier: 3, // the most it reaches
  maxAtFloors: 50, // combo floors at which it reaches the max
};

// Jump assists (GAME_DESIGN.md §5).
// - Coyote time: a jump still works for a moment after walking off an edge.
//   ON: the owner asked for a small grace period (2026-10-21); duration is tuning.
// - Jump buffer: a jump pressed just before landing happens on landing.
//   OFF: evaluated and working, but not approved.
export const JUMP_ASSIST = {
  coyote: true,
  coyoteMs: 100,
  buffer: false,
  bufferMs: 120,
};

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
  // Grab the same wall again only after landing or touching another wall. Off since the
  // owner's 2026-10-30 request ("should be able to be grabbed multiple times while mid
  // air, so the pet may be able to come back"): the cooldown alone spaces the grabs.
  sameWallNeedsReset: false,
  // Resting on a wall (owner, 2026-10-30): holding or sliding on one this long gives back
  // the double jump already used in this air time ("Rested"), once per grab (owner,
  // 2026-10-31: 0.6 s, was 1 s).
  restMs: 600,
  // How close (px) the body must be to the face to count as touching it.
  contactTolerance: 3,
};

export const PET_ANIM_THRESHOLDS = {
  // |vx| above this while grounded counts as walking.
  walkSpeed: 10,
  // While airborne, |vy| below this counts as the apex of the jump.
  apexBand: 160,
} as const;
