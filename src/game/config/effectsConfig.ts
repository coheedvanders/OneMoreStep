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

// Combo feedback (owner, 2026-10-23; presentation only, never physics or rewards): the
// aura around the pet (ComboAura, art in content/game.json `aura`) and the combo
// counter's punch, glow and stage labels (RunHud). TEMPORARY values.
export const COMBO_FEEDBACK = {
  // Combo floors where each stage starts: min early; mid at 25, where the combo turn
  // boost is halfway to its cap; max at 50, where it peaks and the first combo treat comes.
  stageFrom: { min: 5, mid: 25, max: 50 },
  aura: {
    // Behind the platforms (depth 1–2), so their edges always stay crisp: the aura glows in
    // the gaps around the pet (max's flames reach ~280 px above and below it).
    depth: 0.5,
    holeOfBody: 1, // the ring's hole, as a share of the pet body's height (both pets share the body)
    stages: {
      min: { scale: 1, alpha: 0.6 },
      mid: { scale: 1.08, alpha: 0.72 },
      max: { scale: 1.12, alpha: 0.75 },
    },
    pulse: { amount: 0.03, maxAmount: 0.05, periodMs: 900 }, // idle breathing; stronger at max
    transitionMs: 260, // crossfade between stages; the new one grows from enterScale
    enterScale: 0.8,
    fadeOutMs: 320, // when the combo ends
    maxBurst: { scale: 1.2, ms: 380 }, // reaching max: a brief swell
    bakeOversample: 1.5, // frames baked at this multiple of their steady on-screen size (never above the source's)
    edgeFade: 0.14, // share of each frame's width faded at its sides (aura-max's poses overlap)
  },
  counter: {
    punch: { scale: 1.25, ms: 160 }, // every increase
    glow: { alpha: 0.75, ms: 220 },
    colors: { none: '#ffd34d', min: '#ffd34d', mid: '#7ff0c8', max: '#ff9a52' },
    // Reaching a stage (once per combo): a stronger punch and a longer glow, and the label.
    milestone: {
      min: { scale: 1.45, glowMs: 360 },
      mid: { scale: 1.6, glowMs: 450 },
      max: { scale: 1.85, glowMs: 650 },
      labelMs: 900,
    },
    // On every combo landing a "+n" (floors just gained) floats up from the pet.
    floatSize: 40,
  },
  // More combo excitement (playtest feedback, 2026-10-23: "the combo is a bit dull"):
  // a glow on the screen's left, right and top edges in the stage's colour (mid and
  // max), a small camera shake on reaching each stage, and a big centre finish when a
  // combo of `finish.from` floors or more ends.
  edge: { widthPx: 130, alpha: { none: 0, min: 0, mid: 0.55, max: 0.8 }, pulseMs: 700, pulse: 0.25, fadeMs: 400 },
  shake: { ms: 150, intensity: { none: 0, min: 0.002, mid: 0.0035, max: 0.006 } },
  finish: { from: 10, size: 72, popMs: 220, holdMs: 700, fadeMs: 400 },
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
  // Jump dust (playtest feedback, 2026-10-23: "add dust trail from the jump"): a puff
  // where the feet leave the ground on every jump (the landing sheet, smaller), and on
  // a momentum jump a short trail of shrinking walking puffs along the start of the rise.
  jump: { takeOffScale: 0.7, takeOffAlpha: 0.85, trailPuffs: 4, trailSpacingPx: 34, trailScale: 0.85, trailShrink: 0.14, trailAlpha: 0.75, trailBehindPx: 10 },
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
