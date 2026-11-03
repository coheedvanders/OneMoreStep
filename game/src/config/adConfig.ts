// The ads (owner's plan, 2026-11-03; GAME_DESIGN §13b).
// TEMPORARY: Google's public test IDs, so only test ads show and nothing is earned. Real IDs
// need the owner's AdMob account (with the app ID in game/android's strings.xml) and the Open
// checks in §13b. Every other value here is a starting guess, to be tested.
export const ADS = {
  testing: true,
  ids: {
    banner: 'ca-app-pub-3940256099942544/6300978111',
    video: 'ca-app-pub-3940256099942544/8691691433',
    dailyGift: 'ca-app-pub-3940256099942544/5224354917',
  },
  // The occasional video before a retry or after picking a climb type.
  video: { minGapMs: 5 * 60 * 1000, minRuns: 3, minPicks: 3, newPlayerMs: 30 * 60 * 1000, maxPerDay: 4 },
  dailyGift: { treats: 10 },
  // A video that never reports its end: a tap goes on, but only after this long (not the tap that started it).
  videoFallbackTapMs: 2000,
  // The game-over banner waits this long, past the first quick taps of a retry.
  gameOverBannerDelayMs: 1000,
  // Room kept clear for the 50 px banner: under world selection and the leaderboard (CSS px), and how far the pause
  // menu moves up (game px), so the banner isn't right beside its switches.
  bannerRoomPx: 58,
  pauseMenuLiftPx: 40,
} as const;
