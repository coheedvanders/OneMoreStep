// Floor-skip chain rewards (owner, 2026-10-31; GAME_DESIGN.md §2, "Skip chains"): a short
// celebration at the top centre when combo landings skip the same number of floors in a
// row, or jump from an established +2 chain to a bigger skip. Detection is
// state/skipChain.ts (it also resolves this config, safely); the look is
// effects/SkipChainBanner.ts. Every value here is TEMPORARY tuning (the owner's wording
// and thresholds; the timings are the spec's starting values).

// What makes a reward fire, on one combo landing that skipped `n` floors:
// - chain: the last `count` combo landings (this one included) each skipped exactly `skip`.
// - transition: the landings before this one were a chain of at least `afterCount` × exactly
//   `afterSkip`, and this one skips `min` floors or more (and at most `max`; none: no top).
export type SkipChainTrigger =
  | { type: 'chain'; skip: number; count: number }
  | { type: 'transition'; afterSkip: number; afterCount: number; min: number; max?: number };

export interface SkipChainReward {
  id: string;
  enabled: boolean;
  text: string;
  color: string; // the text's tint
  trigger: SkipChainTrigger;
  intensity: number; // 1 … SKIP_CHAIN.levels.length
  // Optional overrides of the global defaults below.
  durationMs?: number;
  holdMs?: number;
  particles?: boolean;
  sound?: boolean;
}

// How strong each intensity looks (owner, 2026-11-03: "more impactful and encouraging").
// Same font and place for every reward; they differ in size, the entrance, the shake, the
// sparkles, an upward burst, the rays, a flash and the encouraging line under the words.
export interface SkipChainLevel {
  size: number; // the words' font size, px
  flash: number; // the screen's white flash at the impact (alpha, 0: none)
  cheer: string; // the line under the words

  peak: number; // the pop's overshoot scale (from popFrom, settling at 1)
  shakePx: number;
  glowPx: number; // how far the glow reaches past the ribbon
  glowAlpha: number;
  particles: number; // sparkles (the world's own sparkle effect)
  risePx: number; // the text bursts up from this far below its place
  rays: boolean; // sun rays turning behind the text (like the new-best moment's)
}

export type ReducedMotion = 'system' | 'always' | 'never';

export const SKIP_CHAIN = {
  enabled: true,
  speed: 1, // every duration is divided by this (2: twice as fast)
  // Phase durations (180 + 400 + 950 + 350 ≈ 1.9 s; was 1.2 s until 2026-11-03). A reward's durationMs
  // (total) or holdMs overrides; the pop, shake and fade keep these proportions.
  timing: { popMs: 180, shakeMs: 400, holdMs: 950, fadeMs: 350 },
  particles: true,
  // Audio keys per intensity (index 0 = level 1), played when a reward and the menu's
  // sound switch allow it. The game has no audio yet (GAME_DESIGN §14), so none: silent.
  sound: true,
  soundKeys: [] as string[],
  intensityMultiplier: 1, // scales the overshoot, shake, sparkles and burst
  // 'system': follow the device's "reduce motion"; 'always' / 'never' override it. Reduced:
  // a plain fade in, hold and fade out (no scale, shake, sparkles, burst or rays).
  reducedMotion: 'system' as ReducedMotion,
  popFrom: 0.7,
  floatPx: 26, // the float up while fading
  shakeCycles: 4,
  shakeUpShare: 0.6, // the up and down shake, as a share of the sideways one
  shakeTiltPerPx: 0.003, // radians of tilt per px of shake
  // The glow behind the ribbon (owner, 2026-11-03): in the reward's colour, breathing.
  glow: { pulse: 0.08, pulseMs: 700 },
  // A chain's count makes the shake and glow bigger, from streakFrom on: this much per landing, up to max.
  streakBoost: { perLanding: 0.15, max: 1.6 },
  // Where: centred, this far below the safe area's top row (under the floor counter and
  // the timer), never wider than `maxWidthShare` of the screen.
  place: { belowTopPx: 150, size: 64, cheerSize: 30, maxWidthShare: 0.9 },
  // A dark ribbon behind the words, so they read over any background.
  ribbon: { color: 0x2b1d14, alpha: 0.78, radiusPx: 22, borderPx: 4, padX: 28, padY: 12 },
  flashMs: 220,
  // A chain's count joins the words from this many landings on (DOUBLE SKIP! x3).
  streakFrom: 3,
  particleSpreadPx: [70, 150] as [number, number], // how far sparkles fly from the text's centre
  rays: { count: 12, radiusPx: 240, color: 0xffe08a, alpha: 0.45, turn: 0.35 },
  levels: [
    { size: 64, flash: 0, cheer: 'Keep going!', peak: 1.3, shakePx: 10, glowPx: 70, glowAlpha: 0.5, particles: 6, risePx: 0, rays: true },
    { size: 72, flash: 0, cheer: "You're flying!", peak: 1.36, shakePx: 14, glowPx: 95, glowAlpha: 0.58, particles: 8, risePx: 0, rays: true },
    { size: 80, flash: 0.18, cheer: 'Unstoppable!', peak: 1.42, shakePx: 20, glowPx: 120, glowAlpha: 0.66, particles: 10, risePx: 20, rays: true },
    { size: 80, flash: 0.22, cheer: 'Unstoppable!', peak: 1.46, shakePx: 26, glowPx: 150, glowAlpha: 0.74, particles: 12, risePx: 40, rays: true },
    { size: 80, flash: 0.3, cheer: 'Unstoppable!', peak: 1.52, shakePx: 34, glowPx: 185, glowAlpha: 0.85, particles: 16, risePx: 56, rays: true },
  ] as SkipChainLevel[],
  // In priority order: on one landing the first that fires wins (transitions before
  // chains; MOMENTUM BURST before POWER SURGE). A chain is "established" at 2 landings
  // (owner, 2026-10-31), and a chain reward shows on every landing from the 2nd on.
  rewards: [
    { id: 'momentum-burst', enabled: true, text: 'MOMENTUM BURST!', color: '#ffc93c', trigger: { type: 'transition', afterSkip: 2, afterCount: 2, min: 5 }, intensity: 5 },
    { id: 'power-surge', enabled: true, text: 'POWER SURGE!', color: '#ffc93c', trigger: { type: 'transition', afterSkip: 2, afterCount: 2, min: 3, max: 4 }, intensity: 4 },
    { id: 'super-skip', enabled: true, text: 'SUPER SKIP!', color: '#7ff0c8', trigger: { type: 'chain', skip: 4, count: 2 }, intensity: 3 },
    { id: 'triple-skip', enabled: true, text: 'TRIPLE SKIP!', color: '#7ff0c8', trigger: { type: 'chain', skip: 3, count: 2 }, intensity: 2 },
    { id: 'double-skip', enabled: true, text: 'DOUBLE SKIP!', color: '#ffe7a3', trigger: { type: 'chain', skip: 2, count: 2 }, intensity: 1 },
  ] as SkipChainReward[],
};

export type SkipChainConfig = typeof SKIP_CHAIN;
