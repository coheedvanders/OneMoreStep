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
