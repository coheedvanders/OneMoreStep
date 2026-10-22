// Ambient objects and gameplay effects (owner, 2026-10-22; GAME_DESIGN.md §8,
// "Ambient objects and effects").
// Every number here is a TEMPORARY tuning value, to be judged by eye and playtests.

// Each effect's look (on-screen size, frame rate, fade, alpha) is part of its sheet
// in the world's world.json (effects), next to its frames.

// Render order (pet sprite is depth 5, platforms 1–2, backgrounds negative).
export const EFFECT_DEPTH = {
  ambient: 3, // in front of platforms, behind the pet
  dust: 4, // in front of the platform it sits on, behind the pet
  collide: 4, // behind the pet, so the reaction never hides its silhouette
} as const;

// The atlas is drawn at this multiple of on-screen size (like the pet atlas), capped
// at maxAtlasSize per side.
export const EFFECT_ATLAS = {
  oversample: 2,
  maxAtlasSize: 2048,
} as const;

// Movement and landing dust (PetEffects).
export const PET_DUST = {
  // Distance travelled on the ground between two puffs.
  walkIntervalPx: 90,
  runIntervalPx: 70,
  // The first puff after starting to move comes this soon, so a short step shows too.
  firstPuffPx: 30,
  // The pet must have been airborne this long for a landing to raise dust, so
  // stepping across a seam or a mover's turnaround doesn't.
  minAirMs: 120,
  // Walking puffs appear this far behind the feet centre.
  walkBehindPx: 16,
  // Dust sits this far below the feet line, overlapping the platform's top edge.
  sinkPx: 4,
  // Most dust sprites alive at once.
  maxLive: 10,
} as const;

// Ambient objects (AmbientLife): decorative only, no physics, no gameplay effect.
export interface AmbientKindConfig {
  intervalMs: readonly [number, number]; // random gap between spawns
  speed: readonly [number, number]; // px/s along the travel direction
  swayPx: number; // sideways drift amplitude
  swayPeriodS: readonly [number, number];
  maxLive: number;
}

// First tried 3 of each with spawns every 2.5–6.5 s: six objects were on screen at
// once while the pet stood still, too busy. Now at most two of each, spaced out.
export const AMBIENT = {
  falling: { intervalMs: [4000, 8000], speed: [90, 140], swayPx: 26, swayPeriodS: [1.8, 3], maxLive: 2 } as AmbientKindConfig,
  floating: { intervalMs: [5000, 9000], speed: [60, 100], swayPx: 14, swayPeriodS: [2, 3.5], maxLive: 2 } as AmbientKindConfig,
  // No spawning for this long after a run starts.
  firstDelayMs: 1500,
  // Spawn at least this far (horizontally) from the pet, so objects don't appear
  // on top of it.
  clearOfPetPx: 140,
  // Keep spawns inside the world's width by this margin.
  sideMarginPx: 40,
  // Spawned this far outside the view, removed this far past the opposite edge.
  offscreenPx: 60,
  // An object touches the pet when this circle (a share of its on-screen size)
  // overlaps the pet's body.
  hitRadiusOfSize: 0.35,
  // Safety net: remove anything still alive after this long.
  maxLifeMs: 15000,
  // When the pet touches one, it is thrown (owner, 2026-10-22): pushed away from the
  // pet's centre at `speed`, plus `carry` × the pet's own velocity, then it flies
  // under `gravity` (negative = buoyant) and air `drag` (per second), turning by
  // `spinPerPx` degrees per px/s of sideways speed. A leaf tumbles on until it leaves
  // the view; a mote bursts along its path and fades.
  throw: {
    falling: { speed: 420, carry: 0.5, gravity: 520, drag: 2.2, spinPerPx: 0.9 },
    floating: { speed: 340, carry: 0.5, gravity: -60, drag: 1.6, spinPerPx: 0 },
    maxSpeed: 900,
    // A thrown leaf coming down straightens out at this rate (share of its tilt per second).
    straightenPerS: 1.2,
    // A thrown object is removed once this far outside the view (sides included).
    offscreenPx: 120,
  },
} as const;
