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
  costs: { nitroPounce: 5, pawquake: 5 } as Record<string, number>,
  // Per ambient object the pet touches (owner, 2026-10-23): a falling leaf, a floating mote.
  ambientRestore: { falling: 3, floating: 2 } as Record<string, number>,
};

// Rewards for a combo landing that skips floors (owner, 2026-10-24; state/skipRewards.ts):
// from +4 floors gained, 1 treat; from +5, also 3 mana and 1 more per floor past 5 (+7:
// 5 mana and a treat). Mana stops at its max. TEMPORARY values (the owner's).
export const SKIP_REWARDS = { treatFrom: 4, treats: 1, manaFrom: 5, manaBase: 3, manaPerExtra: 1 };

// Fast play (owner, 2026-10-24; state/fastPlay.ts): combo landings of +5 floors or more
// charge it, 3 charges make it ready; it lasts 5 s (every tap carries the pet onto the
// next platform), then the pet is exhausted for 3 s with jumps and movement 25% weaker
// (jump height and run speed). TEMPORARY values (the owner's). Each dash goes up 1 floor,
// or by a random chance 2, 3 or 4 (owner, 2026-10-24: 4 at most): `dashSkipWeights` are
// the odds of +1, +2, +3, +4 (TEMPORARY: 55 / 25 / 13 / 7 %).
export const FAST_PLAY = { chargeFrom: 5, chargesToFill: 3, activeMs: 5000, exhaustedMs: 3000, exhaustedMove: 0.75, exhaustedJump: 0.75, dashSkipWeights: [55, 25, 13, 7] };

// Boba's Nitro Pounce: a directional burst, lift plus a sideways push.
export const NITRO_POUNCE = {
  upSpeed: 900, // px/s, set (not added): about 150 px of extra rise
  sideSpeed: 520, // px/s at least, toward the held direction (or the current motion)
  lockMs: 150, // the sideways push carries this long before steering resumes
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
