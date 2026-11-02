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
// once. The platform the pet stands on goes too (owner, 2026-10-24), after
// `standGraceMs` ([floor, ms]) from its landing; a store after `storeStayMs` of
// standing there (shopping pauses the run, so it doesn't count). TEMPORARY values.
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
  standGraceMs: [
    [300, 800],
    [2000, 300],
  ],
  storeStayMs: 6000,
  shakePx: 4,
  shakeHz: 24,
} as const;

// The storm cloud (owner, 2026-10-24; placed by platforms since 2026-10-28,
// levels/dangers.ts, levels/storm.ts): when its trigger fires it gathers over its
// platform, strikes after `warnMs`, and leaves a trap that lasts `trapMs`. Landing on it springs it once:
// Hold (`holdMs` with no moving, jumping or skill) or Lightning (`manaLoss` mana, never
// below 0, and a `freezeMs` freeze that keeps momentum and the combo); `kinds` weighs
// them. Both pause the combo's window. The look: the cloud `width` px wide, its centre
// `hoverPx` above the platform; the trap tints the platform and crackles in the kind's
// colour with a label (RUN.copy.storm); the pet is tinted while caught. TEMPORARY values.
export const STORM_CLOUD = {
  warnMs: 1500,
  trapMs: 5000,
  kinds: { hold: 1, lightning: 1 },
  holdMs: 1500,
  freezeMs: 1000,
  manaLoss: 20,
  width: 220,
  hoverPx: 115,
  fadeInMs: 300,
  fadeOutMs: 500,
  depth: 5.5, // in front of the pet, behind the HUD
  bakeHeight: 300,
  warnTint: 0x9aa1ba, // the marked platform, breathing toward this while warned
  // Rain from the cloud onto the platform it marks: streaks from `fromOfCloud` of the
  // cloud's height below its centre, falling at `speed` px/s.
  rain: { streaks: 6, length: 22, speed: 520, width: 3, color: 0xcfe3ff, alpha: 0.8, fromOfCloud: 0.25 },
  trapTint: 0x6f7690,
  crackle: { hold: 0x9fe8ff, lightning: 0xffe066 },
  crackleMs: 110,
  crackleBolts: 3,
  labelSize: 30,
  petTint: { hold: 0xa9bce0, lightning: 0xfff3a0 },
  flickerMs: 80,
} as const;

// Wall pushers (owner, 2026-10-24; from #1000, levels/pushers.ts; where they go:
// PLACEMENT.rules.pushers): the arm slides out over `outMs`, holds `holdMs`, slides
// back over `backMs`, then waits in the wall (each pusher its own 1.5–2.5 s). While the
// pet touches the arm's sweep it is pushed away from the wall at `pushSpeed`, its own
// steering held off for `lockMs` after each push. The arm is drawn as tall as its band
// (PLACEMENT.rules.pushers.halfBand × 2), in front of the platforms, behind the pet.
// Without base art the base is a stand-in drawn in code (`base`). TEMPORARY values.
export const PUSHER = {
  outMs: 500,
  holdMs: 1200,
  backMs: 500,
  pushSpeed: 380,
  lockMs: 160,
  depth: 4.6,
  bakeHeight: 170, // the arm baked at about twice its drawn height
  base: { width: 44, extraHeight: 34, radius: 12, fill: 0x8d8576, edge: 0x5b5246, socket: 0x3a332b },
} as const;

// The chaser bees (owner, 2026-10-26; placed by platforms since 2026-10-28,
// levels/dangers.ts, effects/ChaserBees.ts): when their trigger fires a bee leaves its
// spot by the platform and homes in on the pet, faster on higher floors; reaching it, it stings (a freeze that keeps
// momentum, and mana lost) and flies off. TEMPORARY values.
export const CHASER = {
  speed: { base: 150, perFloor: 0.12, max: 340 }, // px/s
  turnPerSecond: 2.4, // how fast a bee turns toward the pet (radians)
  lifeMs: 9000, // gives up after this and flies off
  stingMs: 1000,
  manaLoss: 15,
  hitRadius: 26, // px, around the bee's centre
  width: 70, // drawn width
  bakeHeight: 200,
  fleeSpeed: 420,
  depth: 5.4, // in front of the pet
  petTint: 0xffe08a,
  // A sting's hurt blink (owner, 2026-10-30): the pet fades to `alpha` and back `count`
  // times over the sting. TEMPORARY.
  blink: { count: 4, alpha: 0.25 },
  // Outrunning a bee (owner, 2026-10-30: a chasing bee no longer on screen): +2 mana and
  // +2 double-jump charges (the owner's values), within their caps.
  outrun: { mana: 2, charges: 2 },
} as const;

// The side anchor (owner, 2026-10-26; levels/sideAnchor.ts): what landing on a branch
// for the first time may shake loose, as chances (the rest is "nothing here"; ultimate
// 10%, the owner's), the ultimate charge it gives, and how its messages look.
// TEMPORARY values (but the 10% and +10).
export const SIDE_ANCHOR = {
  chances: { falling: 0.3, floating: 0.25, ultimate: 0.1 },
  ultimateCharge: 10,
  moteSidePx: 110, // a mote comes out this far beside the pet, toward the middle
  orbAbovePx: 150, // the orb starts this far above the platform (over the pet's head)
  // How far the branch's wood runs past what it grows from (owner, 2026-11-02): past the
  // world's edge to beyond any screen's side, or just behind a trunk's face.
  rootPastEdgePx: 1400,
  rootPastTrunkPx: 40,
  nothingMs: 2000, // "nothing here" shows this long below the platform, then fades
  nothingFadeMs: 400,
  orb: { radius: 26, riseMs: 450, risePx: 90, lifeMs: 5000, pickupRadius: 40, color: 0xffc93c },
} as const;
