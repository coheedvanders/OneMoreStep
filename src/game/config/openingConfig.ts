import { SCENE_KEYS, type SceneKey } from './sceneKeys';

// Opening experience settings (GAME_DESIGN.md §10). Values marked TEMPORARY are
// development defaults for decisions that are still Open; the rest are Confirmed.
export const OPENING = {
  splash: {
    // Confirmed: ~2.5 s or until a tap, then fade to the home screen.
    durationMs: 2500,
    skipOnTap: true,
    fadeOutMs: 400, // TEMPORARY tuning value
  },
  home: {
    title: 'ONE MORE STEP',
    startPrompt: 'TAP TO START',
    fadeInMs: 400, // TEMPORARY tuning value
    // Confirmed: tap anywhere. TEMPORARY destination (the development playground)
    // until the Sprout Trail level exists; the final destination depends on the
    // Open pet-selection placement (§10.3).
    startDestination: SCENE_KEYS.playground as SceneKey,
    // TEMPORARY (owner, 2026-10-22): the playground room the start opens, 1-based.
    // Room 9 is the run (GAME_DESIGN.md §2 Core loop) on the sample route. A
    // ?room= URL flag still overrides it for testing.
    startRoom: 9,
    // Where text sits, as fractions of welcome-home.jpg (see ASSET_INVENTORY.md,
    // "Empty interface space"). Title: top cloud band (Confirmed). Prompt: foreground
    // grass (TEMPORARY).
    titleAnchor: { x: 0.5, y: 0.035 },
    promptAnchor: { x: 0.5, y: 0.93 },
  },
  // TEMPORARY typography; font, sizes, and colours are Open.
  text: {
    fontFamily: '"Arial Rounded MT Bold", "Nunito", "Trebuchet MS", "Segoe UI", system-ui, sans-serif',
    titleSizeOfWidth: 0.1,
    promptSizeOfWidth: 0.055,
    maxWidthOfScreen: 0.9,
    titleColor: '#fff6e6',
    titleStroke: '#3f7a5a',
    promptColor: '#ffffff',
    promptStroke: '#6b4429',
    // Minimum gap from the screen edge or device safe area, in game pixels.
    edgeMargin: 24,
  },
} as const;
