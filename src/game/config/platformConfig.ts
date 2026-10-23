import type Phaser from 'phaser';

// One-way, jump-through collision (Confirmed by the owner, 2026-10-21): jump up
// through from below, land on top, never blocked from the sides. Applies to every
// platform type. The bouncy mushroom was solid until 2026-10-22, when the owner made
// it jump-through too: a full test-play showed jumps stopping dead against the
// underside of a mushroom on a platform above. The wall-bounce surface stays solid
// (Confirmed): jump-through applies to platforms only.
export const ONE_WAY = {
  standard: true,
  moving: true,
  temporary: true,
  mushroom: true,
} as const;

// Keep only a body's top face, making it a one-way platform.
export function makeOneWay(body: Phaser.Physics.Arcade.Body | Phaser.Physics.Arcade.StaticBody): void {
  body.checkCollision.down = false;
  body.checkCollision.left = false;
  body.checkCollision.right = false;
}

// Special-platform behaviour (GAME_DESIGN.md §7). Built early as prototypes at the
// owner's request (2026-10-21). Bounce strength, leaf timings, collision-disable
// moment, and moving-platform paths are Open; every value here is TEMPORARY.

export const MUSHROOM = {
  // Upward launch on a valid top landing. Normal jump is 1040 px/s; this gives a
  // peak of about v² / 2g ≈ 433 px (≈ 2.3× a normal jump). No horizontal impulse:
  // the design says to leave it out unless approved.
  launchVelocity: 1500,
  frameRate: 24, // squash-and-rebound animation, frames 1 → 6 once
  cooldownMs: 200,
  // Mushrooms only appear on top of standard or moving platforms (Confirmed,
  // 2026-10-21) and are sized from their host: resting cap width as a fraction of
  // the host's walkable surface width.
  capOfHostSurface: 0.5,
} as const;

export const LEAF = {
  // Landing starts the timer; it then runs to the end even if the pet leaves.
  bendMs: 250, // frame 2
  shakeMs: 750, // frames 3 and 4 alternating (warning shake)
  shakeFrameMs: 110,
  collapseFrameMs: 150, // frame 5, then frame 6, then gone
  // Collision switches off when the collapse starts (frame 5).
} as const;

export const MOVER = {
  speed: 120, // px/s along the path
  pauseMs: 500, // at each end
} as const;

// The store platform's shop stall (TEMPORARY sizes): drawn across most of its
// platform, between a floor and a ceiling so it reads next to the pet, behind the pet
// and above the platform art.
export const STORE_STALL = {
  widthOfSurface: 0.85,
  minWidth: 150, // px
  maxWidth: 210, // px
  bakeHeight: 400, // px: about twice its tallest drawn height
  depth: 2,
} as const;
