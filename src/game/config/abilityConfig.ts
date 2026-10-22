import type { TreatPlacement } from '../levels/treats';

// Treats, pet skills, and Nitro charges (owner, 2026-10-22; GAME_DESIGN.md §2, §3,
// §5). Every value here is TEMPORARY tuning, to be set through playtesting.

// Nitro charges: the shared, consumable midair jump (state/nitroCharges.ts for the
// rules). A world's tiers may override capacity and reward (world.json tier `nitro`).
export const NITRO = {
  start: 2, // charges at the start of every run
  capacity: 5, // most a player can hold, unless the tier says otherwise
  reward: 1, // charges a qualifying momentum chain earns, unless the tier says otherwise
  // Upward speed of a Nitro jump: the normal jump (199 px), whatever the fall speed.
  jumpVelocity: 1040,
};

// Boba's Nitro Pounce (active): JUMP in midair, once per air time.
export const NITRO_POUNCE = {
  upSpeed: 900, // px/s, set (not added): about 150 px of extra rise
  sideSpeed: 520, // px/s at least, toward the held direction (or the current motion)
  lockMs: 150, // the sideways push carries this long before steering resumes
};

// Choco's Paw Bounce (passive): landing from a momentum jump rebounds him.
export const PAW_BOUNCE = {
  heightOfJump: 0.6, // rebound height as a fraction of a normal jump (about 120 px)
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
