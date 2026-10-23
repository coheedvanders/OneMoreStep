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

// Falling platforms (owner, 2026-10-24; from #100, how often: placementConfig.ts): after
// the pet lands, the platform shakes for `warnMs` (shorter the higher it is: [floor, ms]
// points, linear between), then drops away, drawn for `dropMs` while it falls and
// fades; collision is off from the moment it drops. Until there is art it is the
// standard platform with a dusty tint and drawn cracks, so it reads differently before
// you land. TEMPORARY values.
export const FALLING_PLATFORM = {
  warnMs: [
    [100, 1200],
    [1000, 600],
  ],
  dropMs: 600,
  dropGravity: 2400, // px/s², how fast the art falls
  shakePx: 4, // sideways shake while warning
  shakeHz: 22,
  dustTint: 0xc9b49c, // multiplied with the sub-stage tint
  crackColor: 0x4a2c18,
  crackWidth: 6, // px (the game draws at about half size on a phone)
  crackEveryPx: 45, // one crack per this much platform width
} as const;

// Fading platforms (owner, 2026-10-24; from #500, how often: placementConfig.ts): each
// cycle fades in, stays fully there for `visibleMs` (the last `warnMs` flickering), fades
// out and stays gone (a faint ghost) for the rest of `goneMs`. Solid only while fully
// there; it fades even while stood on. Neighbours start at different points of the
// cycle (levels/hazards.ts). TEMPORARY values.
export const FADING_PLATFORM = {
  visibleMs: 2400,
  goneMs: 1200,
  fadeMs: 250,
  warnMs: 500,
  flickerMs: 90,
  ghostAlpha: 0.18,
  flickerAlpha: 0.5,
} as const;

// The collapse wave (owner, 2026-10-24; from #300, levels/collapse.ts): the platforms
// behind the pet collapse like dominoes, each a quick shake (`shakePx` at `shakeHz`,
// `shakeMs` long: [floor, ms]), then a drop that starts slow (`dropStartSpeed`) and
// speeds up (`dropGravity`: [floor, px/s²]), at full colour until it leaves the
// screen, where it is destroyed. Forgiving at #300 (owner, 2026-10-24: a long shake,
// a gentle drop), faster with every floor. The next starts `nextAfterMs` ([floor, ms])
// after the one before began, while that one is still falling, so several fall at
// once. TEMPORARY values.
export const COLLAPSE_WAVE = {
  from: 300,
  shakeMs: [
    [300, 600],
    [1000, 300],
    [2000, 200],
  ],
  dropStartSpeed: 15, // px/s
  dropGravity: [
    [300, 60],
    [1000, 350],
    [2000, 900],
  ],
  nextAfterMs: [
    [300, 700],
    [1000, 300],
    [2000, 150],
  ],
  shakePx: 4,
  shakeHz: 24,
} as const;
