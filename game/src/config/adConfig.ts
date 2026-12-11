// The ads (owner's plan, 2026-11-03; GAME_DESIGN §13b).
// TEMPORARY: `testing` true, so only Google's test ads show and nothing is earned. Never tap the
// owner's real ads: Google can suspend the account. Going live means the Open checks in §13b,
// then `testing` false and the owner's app ID in game/android's strings.xml, together.
const TEST_IDS = {
  banner: 'ca-app-pub-3940256099942544/6300978111',
  video: 'ca-app-pub-3940256099942544/8691691433',
  dailyGift: 'ca-app-pub-3940256099942544/5224354917',
};
// The owner's AdMob ad units (app ID ca-app-pub-4416480215780062~5778093719).
const OWNER_IDS = {
  banner: 'ca-app-pub-4416480215780062/2592480990',
  video: 'ca-app-pub-4416480215780062/5376050290',
  dailyGift: 'ca-app-pub-4416480215780062/5671563764',
};
const testing = true;
// A phone check of the owner's ad units while testing (owner, 2026-12-11): a debug build made with
// VITE_AD_TEST_DEVICE set to that phone's test device ID (docs/RELEASE_GUIDE.md). The ad library
// uses the owner's units only on that device and Google's test ads on any other. Never in a release.
const testDevice = import.meta.env.MODE === 'release' ? '' : ((import.meta.env.VITE_AD_TEST_DEVICE as string | undefined) ?? '');

// Every other value here is a starting guess, to be tested.
export const ADS = {
  testing,
  testDevices: testDevice ? [testDevice] : [],
  // Ad requests are child-directed: the audience is all ages, including under 13 (owner, 2026-11-04).
  childDirected: true,
  ids: testing && !testDevice ? TEST_IDS : OWNER_IDS,
  // The occasional video before a retry or after picking a climb type.
  video: { minGapMs: 5 * 60 * 1000, minRuns: 3, minPicks: 3, newPlayerMs: 30 * 60 * 1000, maxPerDay: 4 },
  dailyGift: { treats: 10 },
  // A video that never reports its end: a tap goes on, but only after this long (not the tap that started it).
  videoFallbackTapMs: 2000,
  // The wait between the tap and a video, so a quick second tap can't land on the ad (Google's
  // guidance for screens with repeated tapping; owner, 2026-11-04). The banner goes at the tap.
  videoTapPauseMs: 1000,
  // The game-over banner waits this long, past the first quick taps of a retry.
  gameOverBannerDelayMs: 1000,
  // Room kept clear for the 50 px banner, under world selection and the leaderboard (CSS px).
  bannerRoomPx: 58,
  // Extra space between the story reader and the banner (owner, 2026-12-11), so turning pages
  // doesn't land on the ad.
  storyGapPx: 24,
  // The pause menu's banner is at the screen's top (owner, 2026-11-04), so the menu moves down (game px).
  pauseMenuDropPx: 40,
} as const;
