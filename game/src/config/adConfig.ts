import { Capacitor } from '@capacitor/core';
// The ads (owner's plan, 2026-11-03; GAME_DESIGN §13b).
// TEMPORARY: `testing` true, so only Google's test ads show and nothing is earned. Never tap the
// owner's real ads: Google can suspend the account. Going live means the Open checks in §13b,
// then `testing` false and the owner's app ID in game/android's strings.xml, together.
const TEST_IDS = {
  banner: 'ca-app-pub-3940256099942544/6300978111',
  // The plain interstitial unit, not the video one: Play's Families rules want an ad closable within 5 s.
  video: 'ca-app-pub-3940256099942544/1033173712',
  dailyGift: 'ca-app-pub-3940256099942544/5224354917',
};
// The owner's AdMob ad units (app ID ca-app-pub-4416480215780062~5778093719).
const OWNER_IDS = {
  banner: 'ca-app-pub-4416480215780062/2592480990',
  video: 'ca-app-pub-4416480215780062/5376050290',
  dailyGift: 'ca-app-pub-4416480215780062/5671563764',
};
// iOS has its own AdMob app and ad units (owner, 2026-12-12: ads on): Google's public iOS test units
// while `testing`. Info.plist's GADApplicationIdentifier now holds the owner's iOS app ID; going live on
// iOS is TESTING.ios false (the §13b checks first).
const IOS_TEST_IDS = {
  banner: 'ca-app-pub-3940256099942544/2934735716',
  video: 'ca-app-pub-3940256099942544/4411468910',
  dailyGift: 'ca-app-pub-3940256099942544/1712485313',
};
const IOS_OWNER_IDS = {
  banner: 'ca-app-pub-4416480215780062/2257030926',
  video: 'ca-app-pub-4416480215780062/9943949255',
  dailyGift: 'ca-app-pub-4416480215780062/8713086075',
};
const ios = Capacitor.getPlatform() === 'ios';
// One switch per platform (2026-12-12), so iOS can go live without Android. Android stays true (test ads only); iOS is live (owner, 2026-12-22).
const TESTING = { android: true, ios: false };
const testing = ios ? TESTING.ios : TESTING.android;
// A phone check of the owner's ad units while testing (owner, 2026-12-11): a debug build made with
// VITE_AD_TEST_DEVICE set to that phone's test device ID (docs/RELEASE_GUIDE.md). The ad library
// uses the owner's units only on that device and Google's test ads on any other. Never in a release.
const testDevice = import.meta.env.MODE === 'release' ? '' : ((import.meta.env.VITE_AD_TEST_DEVICE as string | undefined) ?? '');

// A check of the consent form in a debug build (docs/RELEASE_GUIDE.md): VITE_CONSENT_DEBUG=EEA makes
// this phone count as in the EEA, for the device named in VITE_AD_TEST_DEVICE. Never in a release.
const consentDebug = import.meta.env.MODE === 'release' ? '' : ((import.meta.env.VITE_CONSENT_DEBUG as string | undefined) ?? '').toUpperCase();

// Every other value here is a starting guess, to be tested.
export const ADS = {
  testing,
  testDevices: testDevice ? [testDevice] : [],
  // Ad requests are child-directed: the audience is all ages, including under 13 (owner, 2026-11-04).
  childDirected: true,
  ids: ios ? (testing ? IOS_TEST_IDS : IOS_OWNER_IDS) : testing && !testDevice ? TEST_IDS : OWNER_IDS,
  // The occasional video as a run ends.
  video: { minGapMs: 5 * 60 * 1000, minRuns: 3, newPlayerMs: 30 * 60 * 1000, maxPerDay: 4 },
  dailyGift: { treats: 10 },
  // Google's consent step (owner, 2026-12-12): how long a start waits for the SDK's answer before
  // playing with the last one (temporary), and the debug region (debug builds only).
  consent: { waitMs: 6000, debugGeography: consentDebug },
  // A video that never reports its end: a tap goes on, but only after this long (not a tap still coming from play).
  videoFallbackTapMs: 2000,
  // The wait before a video, so a tap still coming from play can't land on the ad (Google's
  // guidance for screens with repeated tapping; owner, 2026-11-04).
  videoTapPauseMs: 1000,
  // Room kept clear for the 50 px banner, under world selection and the leaderboard (CSS px).
  bannerRoomPx: 58,
  // Extra space between the story reader and the banner (owner, 2026-12-11), so turning pages
  // doesn't land on the ad.
  storyGapPx: 24,
  // The pause menu's banner is at the screen's top (owner, 2026-11-04), so the menu moves down (game px).
  pauseMenuDropPx: 40,
} as const;
