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
    // The title is the supplied logo, drawn over the background, not text (owner,
    // 2026-10-22). Its image, measured visible box, and where it and the prompt sit
    // on the home image come from content/game.json (opening.home).
    logo: {
      // TEMPORARY: width as a share of the portrait-equivalent screen width.
      widthOfScreen: 0.66,
      // Drawn at this multiple of its on-screen width, for sharpness.
      oversample: 2,
    },
  },
  petSelect: {
    // Where START leads: world selection, always (owner, 2026-10-24; it was skipped
    // with one world). A ?room= URL flag opens that dev test room instead.
    destination: SCENE_KEYS.worldSelect as SceneKey,
    // TEMPORARY wording, look, and timing (Open).
    title: 'CHOOSE YOUR PET',
    startButton: 'START',
    fadeInMs: 300,
    // The pets are shown this much larger than in play.
    petScale: 1.5,
  },
  worldSelect: {
    // START opens the run in the selected world (Confirmed, owner, 2026-10-22).
    destination: SCENE_KEYS.climb as SceneKey,
    // TEMPORARY wording, look, and timing (Open).
    title: 'CHOOSE YOUR WORLD',
    // The menu (owner, 2026-11-03; ui/GameMenuPanel.ts). TEMPORARY wording.
    menu: {
      title: 'MENU',
      tips: 'Tips',
      about: 'About',
      back: '‹ Back',
      dex: 'View Adventure Dex',
      dexTitle: 'Adventure Dex',
      dexUrl: 'https://onemorestep-adventurereader.pages.dev/dex',
      aboutText: [
        'One More Step is a climbing game about going a little higher than last time.',
        'Choco was asleep at home when a strange light in the garden opened a way to the Lands Above. Now Choco and Boba, a rabbit with strong opinions about carrots, climb the giant tree of Alvatar in search of the Atlas.',
        'Atlas climbs have a top: find the book, then beat your time. Endless climbs have no top: go as high as you can and climb the ranks.',
        'Fall, tap, and try again. It only ever takes one more step.',
      ],
    },
    // The daily treat gift (owner's plan, 2026-11-03; GAME_DESIGN §13b). TEMPORARY wording and look.
    gift: { offer: 'Watch a video: +{n} treats', got: '+{n} treats!', roomPx: 72, width: 460, height: 56, fontSize: 28, treatSize: 40, gotMs: 1600 },
    startButton: 'START',
    // The world's two kinds of climb (owner, 2026-10-26), as two picture tiles
    // (owner, 2026-10-27: "not just dull buttons"; WorldSelectScene). {floors}, {best}
    // are filled in.
    atlasButton: 'ATLAS',
    atlasHint: 'Climb {floors} floors to find the book',
    atlasHintPlain: 'Find the book at the top',
    atlasFound: 'Beat your time and climb the ranks!',
    endlessButton: 'ENDLESS',
    endlessHint: 'Climb forever',
    endlessBest: 'BEST {best}',
    endlessLocked: 'Find the atlas first',
    // The tiles' size and motion (logical px, ms).
    modeTile: { width: 300, height: 330, gap: 28, radius: 26, bookHeight: 150, bobPx: 8, bobMs: 1600, sparkles: 7, sparkleMs: 2600 },
    // The guide to the tiles (owner, 2026-10-31): once a world is selected, a pulsing
    // gold glow on the tiles to pick (ATLAS alone until the atlas is found, then both)
    // and a tip-style bubble above them, every visit, until a tile is tapped.
    // Presentation only. Logical px, ms.
    guide: {
      delayMs: 500,
      color: 0xffe28a,
      rings: 3,
      ringWidth: 6,
      ringSpread: 9,
      pulseMs: 800,
      pulseScale: 0.03,
      minAlpha: 0.3,
      bubble: { fontSize: 30, padding: 16, arrow: 18, gap: 14, bobPx: 6, bobMs: 1100 },
      pick: 'Pick your climb!',
      atlasFirst: 'Start with the ATLAS!',
    },
    bestFloor: 'BEST FLOOR',
    noBest: 'No best yet',
    // A greyed card after the worlds: more are coming (owner, 2026-10-24).
    comingSoon: 'COMING SOON',
    comingSoonNote: 'A new world is on the way',
    // {platform} and {world} are filled in.
    locked: 'Reach platform {platform} in {world}',
    fadeInMs: 300,
  },
  // The loading screen every scene shows while its files load, the Trail Walk (owner,
  // 2026-11-03; loading.ts). TEMPORARY values and look. Sizes in 720-wide game pixels.
  loading: {
    finishing: 'Getting ready…',
    shade: 0x1d3a2b,
    artShadeAlpha: 0.12, // over the home tree; with no art yet, the shade alone
    logo: { width: 380, top: 40 },
    // The tips (RUN.copy.tipList) show in turn from a random one.
    tipMs: 2600,
    tip: { centerOfHeight: 0.5, fontSize: 30, maxWidth: 580, padding: 22, radius: 26, fill: 0xfff6e6, edge: 0x4f7d63, color: '#3b2a1e' },
    platform: { width: 640, topOfHeight: 0.72, bakeWidth: 960 },
    // How much of the trail the walker can cover in a second, however fast the files load.
    walkPerSecond: 1.2,
    rollPerSecond: 8, // radians, the treat that walks before pet selection
    treat: { width: 52, bakeWidth: 104, count: 5, firstAt: 0.2, lastAt: 0.95, above: 55, bobPx: 8, bobMs: 500, eatGrow: 1.6, eatMs: 180 },
    hop: { px: 90, ms: 220 },
    percent: { text: '{percent}%', fontSize: 46, gap: 14 },
    hint: { text: 'Tap to hop!', fontSize: 30, gap: 6 },
    // (Before the game's code runs, the page shows its own "Loading…": index.html.)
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
