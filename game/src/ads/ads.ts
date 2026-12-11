import { AdMob, BannerAdPosition, BannerAdSize, InterstitialAdPluginEvents, MaxAdContentRating, RewardAdPluginEvents } from '@capacitor-community/admob';
import { Capacitor } from '@capacitor/core';
import type Phaser from 'phaser';
import { ADS } from '../config/adConfig';
import { ADS_KEY, climbPickVideoDue, dayOf, giftAvailable, NO_ADS_YET, parseAdRecord, retryVideoDue, serializeAdRecord, type AdRecord } from '../state/adRules';
import { addTreats } from '../state/treatStore';
import { treatStats } from '../state/treatStats';
import { walletGift } from '../online/online';

// Every ad the game shows (rules: state/adRules.ts). Only in the packaged app: a browser and the
// World Builder show none. Ads never hold up play: a video that isn't loaded yet is simply
// skipped, and nothing here can throw into the game.

export const adsEnabled = Capacitor.isNativePlatform();

let record: AdRecord = NO_ADS_YET;
let started = false;
let videoLoaded = false;
let giftLoaded = false;
let giftLoading = false;
let onGiftReady: (() => void) | null = null;
export type BannerPlace = 'top' | 'bottom';
let bannerWanted: BannerPlace | null = null;
let bannerShown: BannerPlace | null = null;
// A run holds the banner at the top: while it is held, no screen's call can move it to the bottom,
// where the controls are (a screen being left may still ask as the run starts).
let bannerHeld: BannerPlace | null = null;
const bannerTarget = () => bannerHeld ?? bannerWanted;
// What ends the full-screen ad on show, and whether it paid out the gift.
let endFullScreen: (() => void) | null = null;
let giftEarned = false;

function loadRecord(): AdRecord {
  try {
    return parseAdRecord(window.localStorage.getItem(ADS_KEY)) ?? NO_ADS_YET;
  } catch {
    return NO_ADS_YET;
  }
}

function save(change: Partial<AdRecord>): void {
  record = { ...record, ...change };
  try {
    window.localStorage.setItem(ADS_KEY, serializeAdRecord(record));
  } catch {
    // Blocked storage: the record holds for this session.
  }
}

// In the background at the game's start; play never waits on it.
export function startAds(): void {
  if (!adsEnabled) return;
  record = loadRecord();
  save({ sessions: record.sessions + 1, firstSeenAt: record.firstSeenAt ?? Date.now() });
  void (async () => {
    try {
      await AdMob.initialize({ initializeForTesting: ADS.testing, testingDevices: ADS.testDevices, tagForChildDirectedTreatment: ADS.childDirected, maxAdContentRating: MaxAdContentRating.General });
      const end = () => endFullScreen?.();
      await AdMob.addListener(InterstitialAdPluginEvents.Dismissed, end);
      await AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, end);
      await AdMob.addListener(RewardAdPluginEvents.Dismissed, end);
      await AdMob.addListener(RewardAdPluginEvents.FailedToShow, end);
      await AdMob.addListener(RewardAdPluginEvents.Rewarded, () => {
        giftEarned = true;
      });
      started = true;
      loadVideo();
      loadGift();
      syncBanner();
    } catch {
      // No ads this session.
    }
  })();
}

function loadVideo(): void {
  if (!started || videoLoaded || record.sessions <= 1) return;
  AdMob.prepareInterstitial({ adId: ADS.ids.video, isTesting: ADS.testing })
    .then(() => {
      videoLoaded = true;
    })
    .catch(() => undefined);
}

function loadGift(): void {
  if (!started || giftLoaded || giftLoading || !giftAvailable(record, dayOf(new Date()))) return;
  giftLoading = true;
  AdMob.prepareRewardVideoAd({ adId: ADS.ids.dailyGift, isTesting: ADS.testing })
    .then(() => {
      giftLoaded = true;
      onGiftReady?.();
    })
    .catch(() => undefined)
    .finally(() => {
      giftLoading = false;
    });
}

// A full-screen ad, with the game's sound held; ends however the ad ends.
function fullScreen(game: Phaser.Game, show: () => Promise<unknown>): Promise<void> {
  game.sound.pauseAll();
  return new Promise<void>((done) => {
    const finish = () => {
      endFullScreen = null;
      game.sound.resumeAll();
      done();
    };
    endFullScreen = finish;
    show().catch(finish);
  });
}

// A run ended (not a test-play).
export function noteRunEnded(): void {
  if (adsEnabled) save({ runsSinceAd: record.runsSinceAd + 1 });
}

export function retryVideoReady(newBest: boolean): boolean {
  return videoLoaded && retryVideoDue(record, Date.now(), dayOf(new Date()), ADS.video, newBest);
}

// ATLAS or ENDLESS was picked: counts the pick, and says whether a video should play first.
export function noteClimbPicked(): boolean {
  if (!adsEnabled) return false;
  save({ picksSinceAd: record.picksSinceAd + 1 });
  return videoLoaded && climbPickVideoDue(record, Date.now(), dayOf(new Date()), ADS.video);
}

// The occasional video. Resolves when it is over.
export async function showVideo(game: Phaser.Game): Promise<void> {
  videoLoaded = false;
  hideBanner();
  await new Promise((done) => window.setTimeout(done, ADS.videoTapPauseMs));
  const today = dayOf(new Date());
  save({ lastAdAt: Date.now(), runsSinceAd: 0, picksSinceAd: 0, videoDay: today, videosOnDay: record.videoDay === today ? record.videosOnDay + 1 : 1 });
  await fullScreen(game, () => AdMob.showInterstitial());
  loadVideo();
}

// Whether the gift can be offered right now; `onReady` is called if its video loads later.
export function dailyGiftReady(onReady: (() => void) | null): boolean {
  onGiftReady = onReady;
  loadGift();
  return giftLoaded && giftAvailable(record, dayOf(new Date()));
}

// Resolves with the treats given: none if the video wasn't watched to its end.
export async function showDailyGift(game: Phaser.Game): Promise<number> {
  giftLoaded = false;
  giftEarned = false;
  await fullScreen(game, () => AdMob.showRewardVideoAd());
  if (!giftEarned) {
    loadGift();
    return 0;
  }
  save({ giftDay: dayOf(new Date()) });
  addTreats(ADS.dailyGift.treats);
  treatStats.gift(ADS.dailyGift.treats);
  walletGift();
  return ADS.dailyGift.treats;
}

// The banner at the screen's bottom: on world selection, Profile, game over and the atlas; at
// the top while climbing (owner, 2026-12-11) and on the pause menu (owner, 2026-11-04). Screens hand over within one tick (hide, then show), which leaves it up; what's
// wanted is also checked again when each call comes back.
export function showBanner(place: BannerPlace = 'bottom'): void {
  if (!adsEnabled) return;
  bannerWanted = place;
  syncBanner();
}

export function holdBanner(place: BannerPlace | null): void {
  if (!adsEnabled) return;
  bannerHeld = place;
  syncBanner();
}

export function hideBanner(): void {
  if (!adsEnabled) return;
  bannerWanted = null;
  syncBanner();
}

let bannerBusy = false;
let bannerCheck: ReturnType<typeof setTimeout> | null = null;
function syncBanner(): void {
  bannerCheck ??= setTimeout(() => {
    bannerCheck = null;
    applyBanner();
  }, 0);
}

// One step at a time: a banner in the wrong place goes first, then the next check shows the new one.
function applyBanner(): void {
  if (!started || bannerBusy || bannerTarget() === bannerShown) return;
  bannerBusy = true;
  const wanted = bannerTarget();
  const next = bannerShown !== null ? null : wanted;
  const position = wanted === 'top' ? BannerAdPosition.TOP_CENTER : BannerAdPosition.BOTTOM_CENTER;
  const call = next !== null ? AdMob.showBanner({ adId: ADS.ids.banner, adSize: BannerAdSize.BANNER, position, isTesting: ADS.testing }) : AdMob.removeBanner();
  let worked = false;
  call
    .then(() => {
      bannerShown = next;
      worked = true;
    })
    .catch(() => undefined)
    .finally(() => {
      bannerBusy = false;
      if (bannerTarget() !== wanted || (worked && bannerTarget() !== bannerShown)) syncBanner();
    });
}
