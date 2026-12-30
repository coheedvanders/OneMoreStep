// The home screen (owner, 2026-12-11; GAME_DESIGN.md §10.3), approved from the mockup in
// docs/poc/home-navigation.html: sizes in logical px on a 720-wide column, so the same on
// every phone (about 10 px per mm on a 71 mm one). `tall` and `short` are by the screen's
// height. Wording and look TEMPORARY.

export const HOME = {
  // Held this long, a button marked with an hourglass opens, so a young child doesn't open it by accident.
  holdMs: 1000,
  holdHint: 'Hold 1 second',
  tallFrom: 1380,
  shade: 0.12,
  margin: 26,
  // The top row: treats on the left; share, gift and menu on the right.
  top: { size: 128, gap: 16, chipWidth: 230, chipHeight: 120 },
  // The player's picture and name, and the switch-pet button under them, on one left edge.
  who: { tall: 132, short: 112, gap: 34, nameGap: 22, fontSize: 40, bakePx: 144 },
  // With less room than `comfort` for the pet, the buttons below it take their short sizes.
  pet: { max: 340, min: 150, comfort: 240 },
  worldChip: { height: 76, fontSize: 34, padding: 44, gap: 22 },
  // A small label in its own row under ENDLESS and CHALLENGE: `gap` from the climbs, `below` to PLAY.
  unlock: { text: 'Complete the ATLAS to unlock', height: 52, fontSize: 24, padding: 22, gap: 10, below: 18 },
  tiles: { width: 214, gap: 20, tall: 220, short: 184, radius: 26, labelSize: 34, bestSize: 26, bookHeight: 86, bobPx: 6, bobMs: 1600, sparkles: 5, sparkleMs: 2600 },
  play: { width: 504, tall: 188, short: 166, fontSize: 72, pulseScale: 0.035, pulseMs: 800 },
  // The same room above PLAY as between it and the banner.
  gap: { tall: 74, short: 46 },
  share: { reward: '+{n}', got: '+{n} treats!', pulseScale: 0.025, pulseMs: 1500 },
  gift: { reward: 'AD ▶ +{n}', got: '+{n}!', gotMs: 1600 },
  toast: { ms: 1700, fontSize: 30 },
  // Rate the game (owner, 2026-12-11): now and then a star right of the pet, on this share of
  // the visits to the screen, until it has been used once.
  rate: { chance: 0.25, label: 'RATE' },
  // The screen arriving: each thing pops in a step after the one above it.
  entrance: { popMs: 300, stepMs: 45, fromScale: 0.6, risePx: 40, petDropPx: 260, petMs: 340, petDelayMs: 160 },
  // The warp after PLAY, before the climb loads. Each palette: two colours as numbers.
  warp: {
    ms: 1450,
    chargeMs: 620,
    fadeMs: 300,
    sparks: 28,
    rings: 3,
    streaks: 34,
    treats: 9,
    night: 0x14233f,
    light: 0xfff6e6,
    palettes: [[0xffd35c, 0xfff6c9], [0x6fe3a1, 0xd8ffe8], [0x6fc8ff, 0xe3f5ff], [0xff9a7a, 0xffe3c9], [0xc9a2ff, 0xf1e6ff]],
  },
  // The wisp's tour for a new player, in order.
  guide: {
    steps: [
      { spot: 'pet', text: 'Hi! Follow me!' },
      { spot: 'tiles', text: 'Pick a climb here' },
      { spot: 'treats', text: 'Your treats live here' },
      { spot: 'swap', text: 'Tap to change your pet' },
      { spot: 'menu', text: 'More things are in here' },
      { spot: 'play', text: 'Now tap PLAY!' },
    ],
    next: 'tap ▸',
    skip: 'SKIP',
    dim: 0.68,
    pad: 14,
    fontSize: 38,
    wrap: 480,
    flyMs: 420,
    startDelayMs: 900,
  },
  copy: {
    play: 'PLAY',
    // PLAY's words while CHALLENGE is picked: it goes on to the list (owner, 2026-12-11).
    go: 'GO',
    atlas: 'ATLAS',
    endless: 'ENDLESS',
    custom: 'CHALLENGE',
    best: 'BEST {best}',
    offline: 'Needs the internet',
    worlds: 'WORLDS',
  },
} as const;
