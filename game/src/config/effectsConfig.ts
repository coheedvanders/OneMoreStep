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
  overPet: 6, // just in front of the pet (fast play's swirl and dizzy stars)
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
    // Gold-cream, mint, then sunny gold at max (round 3: the coral max read as danger, like
    // low health).
    colors: { none: '#ffe7a3', min: '#ffe7a3', mid: '#7ff0c8', max: '#ffc93c' },
    // Reaching a stage (once per combo): a stronger punch and a longer glow, and the label.
    milestone: {
      min: { scale: 1.45, glowMs: 360 },
      mid: { scale: 1.6, glowMs: 450 },
      max: { scale: 1.85, glowMs: 650 },
      labelMs: 900,
    },
    // On every combo landing a "+n" (floors just gained) floats up from the pet.
    floatSize: 40,
    // The number shakes sideways on every increase, harder on reaching a stage, and the
    // finish shakes as it pops (round 3: "add some shake to combo to make it satisfying").
    // Only the HUD text moves (the landing thump, LANDING_IMPACT, is the world's).
    shake: { px: 5, ms: 220, cycles: 3, stagePx: { none: 0, min: 8, mid: 10, max: 14 }, stageMs: 380, finishPx: 10, finishMs: 420 },
  },
  // More combo excitement (playtest feedback, 2026-10-23: "the combo is a bit dull"): a
  // big centre finish when a combo of `finish.from` floors or more ends. (The coloured
  // glow and flash on the screen's edges were removed on 2026-10-24: the owner found
  // them distracting.)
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
  // where the feet leave the ground on every jump (the landing sheet, smaller). The trail
  // in the air is the dust trail (JUMP_TRAIL).
  jump: { takeOffScale: 0.7, takeOffAlpha: 0.85 },
} as const;

// The jump dust trail (DustTrail; round 4, 2026-10-23: "keep the dust trail, don't use the
// floater"; it replaced round 3's pollen motes and round 2's coded stars): on a momentum jump
// or any jump during a combo, a dust puff (the walking puff, playing its own animation) every
// `spacingPx` of the feet's path, `behindPx` behind them (± `spreadPx`), drifting back and up a
// little, shrinking to `endScale` and fading over `lifeMs`. During a combo every `bigEvery`th
// puff (see the scene's trail looks) is the bigger landing puff, and the puffs take a gentle
// shade of the stage's colour (`tintStrength`). TEMPORARY.
export const JUMP_TRAIL = {
  spacingPx: 20,
  behindPx: 10,
  spreadPx: 8,
  size: 46, // px across, against the sheet's widest pose
  bigSize: 70,
  alpha: 0.85,
  endScale: 0.55,
  lifeMs: 520,
  driftPx: 40, // px/s, back along the path
  risePx: 15, // px/s upward on top
  maxLive: 30,
  tintStrength: 0.45, // how far a combo stage's colour shades the dust (0 none, 1 full)
  bigEvery: { momentum: 0, combo: 0, mid: 4, max: 2 }, // 0: never
} as const;

// Landing impacts during a combo (owner, 2026-10-24; effects/LandingImpact.ts): every
// combo landing bursts dust up along the platform it lands on, squashes the pet, shakes
// the world and, for a skip of 2+ floors, pops "+n FLOORS!" above the pet, all bigger
// for each floor the landing gained (tiers 1, 2, 3, 4+, and past 4 a little more per
// floor, up to `beyond.max` more). The aim is that every jump of a combo feels good, so
// players keep jumping: the action done most gets the most feedback, growing with the
// reward. The first version (a small fan of dust at the feet, a 1.5–5 px dip) wasn't
// felt at all (owner, the same day: "+7 and it doesn't feel satisfying").
// - Dust: `puffs` spread evenly along the platform's top, each shot up at `rise` px/s
//   (± `sideways`) under `gravity`, shrinking and fading over `lifeMs`, in a warm shade
//   growing with the tier; tiers 2+ add `sparkles` (the motes' burst).
// - Shake: the world bounces down `shakePx` (a dip, a smaller second dip, settling) over
//   `shakeMs`, vertically, never the HUD, never stacking.
// - Squash: `squash` of the pet's size, springing back over `squashMs`.
// - Prompt: `prompt` px tall (0: none), punching in, then rising and fading.
// Existing dust art and the HUD font only. TEMPORARY values.
export const LANDING_IMPACT = {
  tiers: [
    { puffs: 10, rise: [160, 300], size: 34, sparkles: 0, tint: '#ffffff', shakePx: 3, shakeMs: 180, squash: 0.08, prompt: 0 },
    { puffs: 14, rise: [260, 440], size: 38, sparkles: 1, tint: '#fff3d1', shakePx: 6, shakeMs: 230, squash: 0.12, prompt: 48 },
    { puffs: 18, rise: [360, 560], size: 42, sparkles: 2, tint: '#ffe8a8', shakePx: 9, shakeMs: 270, squash: 0.15, prompt: 58 },
    { puffs: 24, rise: [460, 700], size: 46, sparkles: 3, tint: '#ffd978', shakePx: 12, shakeMs: 310, squash: 0.18, prompt: 68 },
  ],
  // Each floor past 4 adds this much, for up to `max` floors more (+12 is the strongest).
  beyond: { max: 8, puffs: 2, risePx: 25, shakePx: 1, shakeMs: 10, prompt: 2 },
  sideways: 70, // px/s either way
  gravity: 1400,
  lifeMs: 650,
  endScale: 0.4,
  alpha: 1,
  maxLive: 80,
  sparkleSize: 70,
  squashMs: 180,
  promptColor: { small: '#fff1c9', big: '#ffd34d' }, // 2–3 floors, 4+
  promptAbovePx: 46, // above the pet's head
  promptPunch: 1.8, // starts this big, settles to 1
  promptHoldMs: 450,
  promptFadeMs: 600,
  promptRisePx: 60,
} as const;

// Skip trails and the lightning strike (owner, 2026-10-24; effects/SkipEffects.ts), part
// of a combo landing's impact: the path the pet just flew (recorded every `spacingPx` of
// travel, at most `maxPoints`) lights up from the take-off to the landing over
// `sweepMs`, then fades: dust for a landing that gained `dustFrom` floors, flames from
// `flameFrom`. From `lightningFrom` floors, lightning strikes the platform too. Flames
// and lightning are drawn in code (TEMPORARY until there is art): flames are the soft
// glow image, a big orange puff with a smaller yellow core at each point (normal
// blending: added, they washed out to white on the pale sky), rising, shrinking and
// turning red as they fade;
// the lightning is a few jagged bolts from above the screen onto the platform (a wide
// blue glow, a navy edge and a white core, so they read on the pale sky), re-jagged a
// few times, with a glow at the strike and the motes' sparkle burst. TEMPORARY values.
export const SKIP_FX = {
  dustFrom: 2,
  flameFrom: 3,
  lightningFrom: 5,
  spacingPx: 22,
  maxPoints: 60,
  sweepMs: 220,
  dust: { size: 46, lifeMs: 620, risePx: 30, alpha: 0.9, tint: '#fff3d1' },
  flame: { outer: 78, core: 40, sizeJitter: 0.25, lifeMs: 600, risePx: 80, jitterPx: 10, outerColors: [0xffa53a, 0xff6a2a, 0xd8361e, 0x8a2a18], coreColors: [0xfff1a0, 0xffc04a, 0xff7a2a, 0xd8361e], alpha: 0.85, coreAlpha: 0.95 },
  maxLive: 140,
  lightning: { bolts: 3, segments: 9, jagPx: 26, spreadPx: 70, width: 5, edgeWidth: 10, glowWidth: 22, color: 0xffffff, edge: 0x2d3f9e, glow: 0x7fb8ff, glowAlpha: 0.55, rejagMs: 70, showMs: 300, fadeMs: 220, strikeGlow: 200, strikeAlpha: 0.75, sparkles: 4 },
} as const;

// Choco's wind ultimate's look (pets/choco/windFx.ts; owner, 2026-10-24 as fast play's):
// drawn in code until there is art. Wind streaks along each dash (fading from the tail)
// with a soft puff at both ends; wind arcs circling him while it runs, when he is also
// see-through and pale blue. TEMPORARY values.
export const WIND_FX = {
  wind: { streaks: 5, spreadPx: 22, wavePx: 12, segments: 10, width: 7, colors: [0xffffff, 0xcff2ff, 0x8fd8ff], alpha: 0.9, lifeMs: 360, maxStreaks: 8, puffs: 8, puffMs: 380, puffSize: 170, puffAlpha: 0.7, puffTint: 0xdaf5ff },
  swirl: { arcs: 3, arcLength: 2.2, radiusX: 62, radiusY: 78, spinPerSecond: 2.2, width: 5, color: 0xffffff, alpha: 0.8 },
  pet: { alpha: 0.6, tint: 0xc8efff },
} as const;

// The dizzy stars after any pet's ultimate (effects/DizzyStars.ts). TEMPORARY look.
export const DIZZY_FX = { stars: 3, radiusX: 40, radiusY: 11, abovePx: 24, spinPerSecond: 1.4, starSize: 15, color: 0xffd34d, edge: 0x6a4a10, bar: { width: 76, height: 10, gapPx: 12, fill: 0xffd34d, back: 0x1d3a2b, backAlpha: 0.75 } } as const;

// Sleeping z's over an idle storm cloud or bee (owner, 2026-10-30: "when the punisher/
// chaser is inactive, add sleeping text like zZzzZz"; effects/SleepZs.ts): a z every
// `everyMs`, alternating small and big, rising `risePx` while drifting `driftPx` sideways
// and fading over `lifeMs`, from `abovePx` over the danger's spot. TEMPORARY look.
export const SLEEP_ZS = { everyMs: 520, lifeMs: 1700, risePx: 56, driftPx: 18, abovePx: 20, sizes: [18, 26], color: '#e8f1ff', alpha: 0.9 } as const;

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
