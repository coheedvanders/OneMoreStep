import { InAppReview } from '@capacitor-community/in-app-review';
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import { RATING } from '../config/ratingConfig';
import { markReviewAsked, reviewAsked } from '../state/reviewStore';
import { TREATS } from '../config/treatConfig';
import { walletShare } from '../online/online';
import { markShareRewarded, shareRewardDue } from '../state/shareStore';
import { addTreats } from '../state/treatStore';
import { scoreMessage, shareMessage, type Score } from './shareMessage';

// Google Play's rating card and Android's share sheet (owner, 2026-11-12; GAME_DESIGN §2
// "Rating and sharing"). Only in the packaged app. Google decides whether the rating card
// really shows and gives no answer either way; a share the player cancels is fine too. So
// nothing here can throw into the game.

export const ratingEnabled = Capacitor.isNativePlatform();

// Asked once ever.
export function askForRatingOnce(): void {
  if (!ratingEnabled || reviewAsked()) return;
  markReviewAsked(Date.now());
  void InAppReview.requestReview().catch(() => undefined);
}

// Sharing: the packaged app's share sheet. The dev server offers it too, where the browser
// can share, so it can be checked there.
export const shareEnabled = ratingEnabled || import.meta.env.DEV;

// Opens the share sheet. Resolves with the treats the share earned: the daily reward (owner,
// 2026-12-11) when an app was picked and today's isn't taken, otherwise 0. Android only says
// which app was picked, not whether anything was posted. A closed sheet rejects: nothing.
async function share(text: string, dialogTitle: string): Promise<number> {
  if (!shareEnabled) return 0;
  try {
    const { activityType } = await Share.share({ text, dialogTitle });
    if (ratingEnabled && !activityType) return 0;
  } catch {
    return 0;
  }
  const now = new Date();
  if (!shareRewardDue(now)) return 0;
  markShareRewarded(now);
  addTreats(TREATS.shareReward);
  walletShare();
  return TREATS.shareReward;
}

export function shareGame(best: number | null): Promise<number> {
  const { share: copy, storeUrl } = RATING;
  return share(shareMessage(best, copy, storeUrl), copy.dialogTitle);
}

// A climb's link or its words (owner, 2026-12-11). No treats: only the game's own share and a
// treat request pay the daily reward. True when an app was picked.
export async function shareClimbText(text: string, dialogTitle: string): Promise<boolean> {
  if (!shareEnabled) return false;
  try {
    const { activityType } = await Share.share({ text, dialogTitle });
    return !ratingEnabled || !!activityType;
  } catch {
    return false;
  }
}

// A finished climb's score, with the climb's own link when it has one. No treats.
export function shareScore(score: Score, url: string = RATING.storeUrl): Promise<boolean> {
  return shareClimbText(scoreMessage(score, RATING.score, url), RATING.score.dialogTitle);
}

// A request for treats: the link to this player's page, which also invites others to the game.
export function shareTreatRequest(url: string, code: string): Promise<number> {
  const { text, dialogTitle } = TREATS.askShare;
  return share(text.replace('{url}', url).replace('{code}', code), dialogTitle);
}
