import type { TreatPlacement } from '../../../shared/src/levels/treats';

// Treats, pet skills, and double-jump charges (owner, 2026-10-22/23; GAME_DESIGN.md
// §2, §3, §5). Every value here is TEMPORARY tuning, to be set through playtesting.

// Double jump: earned, never free. Landing higher earns charges; every
// `chargesPerJump` charges make one double jump, used with JUMP in midair
// (state/doubleJumpCharges.ts for the rules). One cap for the whole run (owner,
// 2026-10-23), the same in every tier.
export const DOUBLE_JUMP = {
  startCharges: 0, // no pet starts with a double jump
  chargesPerJump: 5, // owner, 2026-10-23
  capacity: 25, // most double jumps a player can hold during a run (owner, 2026-10-23)
  reward: 1, // charges a qualifying landing earns
  // A landing counts as higher when the feet end at least this far above where the
  // jump left the ground (and on a different platform).
  minRise: 8, // px
  // Upward speed of a double jump: the normal jump (199 px), whatever the fall speed.
  jumpVelocity: 1040,
};

// Signature skills (pet.json `skill`) are active: the skill button in midair, once
// per air time, paid for with mana.

// Mana (owner, 2026-10-23): one pool for the skills, per run. No regeneration over
// time; the store refills it, and so does touching a falling leaf (+3) or a floating
// mote (+2).
export const MANA = {
  max: 100,
  start: 100, // a run starts with this much
  costs: { carrot: 5, pawquake: 5 } as Record<string, number>,
  // Per ambient object the pet touches (owner, 2026-10-23): a falling leaf, a floating mote.
  ambientRestore: { falling: 3, floating: 2 } as Record<string, number>,
};

// Rewards for a combo landing that skips floors (owner, 2026-10-24; state/skipRewards.ts):
// from +4 floors gained, 1 treat; from +5, also 3 mana and 1 more per floor past 5 (+7:
// 5 mana and a treat). Mana stops at its max. TEMPORARY values (the owner's).
export const SKIP_REWARDS = { treatFrom: 4, treats: 1, manaFrom: 5, manaBase: 3, manaPerExtra: 1 };

// The ultimate (owner, 2026-10-25; it was fast play, state/ultimate.ts): one meter for
// every pet, 0 to 75. Each combo landing adds 2; a landing that skips +5 floors or more
// adds 10 instead; the store sells 25. Full, the ultimate button starts it: 5 s of the
// pet's own ultimate (every tap is a dash or a boost), then 3 s exhausted with jumps and
// movement 25% weaker. A dash or a boost aims 1 floor up, or by a random chance 2, 3 or 4
// (owner, 2026-10-24: 4 at most): `skipWeights` are the odds of +1 … +4. TEMPORARY values
// (the owner's: max, charges, durations; the odds 55 / 25 / 13 / 7 %).
// Charging (owner, 2026-10-27: "+2 floor skips to charge +1"; until then every combo
// landing added 2): a +1 combo landing adds nothing, a skip of +2 to +4 adds 1, and a skip
// of +5 or more still adds 10 (TEMPORARY: kept until the owner says otherwise).
export const ULTIMATE = { max: 75, perComboLanding: 0, skipFrom: 2, perSkip: 1, bigSkipFrom: 5, perBigSkip: 10, activeMs: 5000, exhaustedMs: 3000, exhaustedMove: 0.75, exhaustedJump: 0.75, skipWeights: [55, 25, 13, 7] };

// Choco's wind (owner, 2026-10-27: his ultimate reached 40+ floors against Boba's 20–30,
// because a dash is instant and taps could come as fast as a thumb can go): dashes at
// most every minIntervalMs; a tap before that is kept and fires as soon as it may. At
// 300 ms, 5 s give 17 dashes, about 29 floors with the 1–4 skip odds (mean 1.72), in
// line with Boba's rocket. TEMPORARY.
export const WIND = { minIntervalMs: 300 };

// With the ultimate running, no tap for this long brings up TAP TAP! (owner, 2026-11-03). TEMPORARY.
export const ULTIMATE_TAP_PROMPT = { idleMs: 500 };

// Boba's carrot (owner, 2026-10-25; pets/boba/skills.ts): in midair, a carrot appears
// under her feet that she can stand on for 2 s, then it shakes and drops away. Not a
// floor: landing on it neither extends nor ends the combo (its window waits while she
// stands there), earns no double-jump charge, and doesn't make the skill ready again
// (only a real platform does). TEMPORARY sizes and timings; the art and its measured top
// are in Boba's pet.json `skillArt`.
export const CARROT = {
  surfaceWidth: 120, // px of walkable top on screen
  lifeMs: 2000, // standable this long
  warnMs: 450, // the last part of it, shaking
  shakePx: 3,
  dropMs: 450, // then it drops and fades (not solid)
  dropPx: 70,
  popMs: 160, // it pops in from 60% size
};

// Boba's rocket (owner, 2026-10-25; pets/boba/ultimate.ts): during the ultimate she rides
// a carrot rocket; each tap boosts her up towards a platform 1–4 floors above
// (ULTIMATE.skipWeights) and she steers to land on it, so a boost can miss. TEMPORARY.
export const ROCKET = {
  clearPx: 40, // the boost tops out this far above the aimed platform's top
  minSpeed: 700, // px/s up at least, even for a platform just above
  // The art, behind her back: the rocket's body (top to nozzle) this tall on screen.
  bodyHeight: 110,
  backPx: 30, // its centre this far behind the pet's centre, so it shows beside her
  feetPx: 4, // its nozzle this far above her feet
  tiltPerSpeed: 0.025, // degrees of tilt per px/s sideways
  maxTilt: 18,
  // Frames (0-based: 0 = no flame … 5 = the biggest): each boost plays 1 → 5 quickly, holds,
  // then eases back to 1, the boost weakening (owner: 2–6, then gradually down to 2).
  upMs: 40, // per frame going up
  holdMs: 120,
  downMs: 170, // per frame coming down
  idleFrame: 1, // between boosts in the air (a small flame); 0 on the ground
};

// Choco's Pawquake (owner, 2026-10-23): a stomp that propels him straight up. No
// sideways push: his horizontal speed is left as it is.
export const PAWQUAKE = {
  upSpeed: 1150, // px/s, set (not added): about 230 px of extra rise
  // TEMPORARY drawn burst (no art for it exists): a paw print and a ring that grow and
  // fade, with sparks flying out, at the pet's feet.
  burst: {
    durationMs: 420,
    pawSize: 90, // px, at its largest
    ringSize: 180, // px across, at its largest
    sparks: 8,
    sparkDistance: 85, // px
    colors: [0x9be3c4, 0xfff3d6, 0xf6c453], // mint, cream, warm gold
  },
  // TEMPORARY drawn crack (owner, 2026-10-25: "a quake impact mid air, like cracking"):
  // jagged cracks shoot out from the stomp point across the air, branching, with a flash
  // and shards flying off; they grow over growMs, hold, then fade.
  crack: {
    cracks: 7,
    lengthPx: [70, 130], // each main crack
    segments: 5,
    jagPx: 14, // sideways zigzag of each segment
    branchChance: 0.6,
    growMs: 110,
    holdMs: 140,
    fadeMs: 320,
    width: 5, // the white core; the dark edge is 2.2× and the glow 5×
    core: 0xffffff,
    edge: 0x3b2a5c,
    glow: 0xb8a4ff,
    flashSize: 150,
    shards: 10,
    shardDistance: 110,
    shardSize: 9,
    shardColors: [0xfff3d6, 0xd9cdfa, 0x9be3c4],
  },
};

// Treats: the collectible currency.
export const TREATS = {
  size: 40, // drawn width, px
  hitRadius: 24, // pickup reach from the treat's centre to the pet's body, px
  bobPx: 5, // idle float, px (visual only)
  bobPeriodMs: 1600,
  placement: {
    route: 0.15, // chance per platform of a treat just above it
    bonus: 0.04, // chance per platform of a treat high above it
    aboveSurface: 48,
    bonusFeetRise: 1.4, // a bonus treat needs the feet to rise 1.4 normal jumps
    hitRadius: 24,
  } as TreatPlacement,
};
