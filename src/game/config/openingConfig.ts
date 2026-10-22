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
    startPrompt: 'TAP TO START',
    fadeInMs: 400, // TEMPORARY tuning value
    // Confirmed: tap anywhere. Pet selection is its own screen between the home
    // screen and the run (Confirmed, owner, 2026-10-22; GAME_DESIGN.md §10.3).
    startDestination: SCENE_KEYS.petSelect as SceneKey,
    // The title is the supplied logo (assets/logo.png, owner, 2026-10-22), drawn
    // over the background, not text. Its art fills only part of its transparent
    // canvas, so it is placed by this measured visible box (ASSET_INVENTORY.md, "Logo").
    logo: {
      visibleBox: [743, 196, 2036, 1344] as const,
      // TEMPORARY: width as a share of the portrait-equivalent screen width, and its
      // top as a fraction of welcome-home.jpg (top cloud band, overlapping the
      // tree's crown below it).
      widthOfScreen: 0.66,
      topAnchor: { x: 0.5, y: 0.02 },
      // Drawn at this multiple of its on-screen width, for sharpness.
      oversample: 2,
    },
    // Where the prompt sits, as a fraction of welcome-home.jpg (see ASSET_INVENTORY.md,
    // "Empty interface space"): foreground grass (TEMPORARY).
    promptAnchor: { x: 0.5, y: 0.93 },
  },
  petSelect: {
    // Where START leads: the run, on a random saved climb (Confirmed, 2026-10-22).
    // A ?room= URL flag opens that dev test room instead.
    destination: SCENE_KEYS.climb as SceneKey,
    // TEMPORARY wording, look, and timing (Open).
    title: 'CHOOSE YOUR PET',
    startButton: 'START',
    fadeInMs: 300,
    // The pets are shown this much larger than in play.
    petScale: 1.5,
  },
  // TEMPORARY typography; font, sizes, and colours are Open. (The title colours are
  // still used by the pet-selection heading and the run's banners and panel.)
  text: {
    fontFamily: '"Arial Rounded MT Bold", "Nunito", "Trebuchet MS", "Segoe UI", system-ui, sans-serif',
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
