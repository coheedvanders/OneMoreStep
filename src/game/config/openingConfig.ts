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
    // Confirmed: tap anywhere. Pet selection is its own screen between the home
    // screen and the run (Confirmed, owner, 2026-10-22; GAME_DESIGN.md §10.3).
    startDestination: SCENE_KEYS.petSelect as SceneKey,
    // Where text sits, as fractions of welcome-home.jpg (see ASSET_INVENTORY.md,
    // "Empty interface space"). Title: top cloud band (Confirmed). Prompt: foreground
    // grass (TEMPORARY).
    titleAnchor: { x: 0.5, y: 0.035 },
    promptAnchor: { x: 0.5, y: 0.93 },
  },
  petSelect: {
    // Where START leads. TEMPORARY (owner, 2026-10-22): the playground room the run
    // is in, 1-based (room 9, the sample route) until the Sprout Trail level exists.
    // A ?room= URL flag still overrides it for testing.
    destination: SCENE_KEYS.playground as SceneKey,
    startRoom: 9,
    // TEMPORARY wording, look, and timing (Open).
    title: 'CHOOSE YOUR PET',
    startButton: 'START',
    fadeInMs: 300,
    // The pets are shown this much larger than in play.
    petScale: 1.5,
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
