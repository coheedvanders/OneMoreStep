import { InAppReview } from '@capacitor-community/in-app-review';
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import { RATING } from '../config/ratingConfig';
import { markReviewAsked, reviewAsked } from '../state/reviewStore';
import { shareMessage } from './shareMessage';

// Google Play's rating card and Android's share sheet (owner, 2026-11-12; GAME_DESIGN §2
// "Rating and sharing"). Only in the packaged app. Google decides whether the rating card
// really shows and gives no answer either way; a share the player cancels is fine too. So
// nothing here waits on them or can throw into the game.

export const ratingEnabled = Capacitor.isNativePlatform();

// Asked once ever.
export function askForRatingOnce(): void {
  if (!ratingEnabled || reviewAsked()) return;
  markReviewAsked(Date.now());
  void InAppReview.requestReview().catch(() => undefined);
}

// The player picks the app; nothing is saved or sent by the game.
export function shareGame(best: number | null): void {
  if (!ratingEnabled) return;
  const { share, storeUrl } = RATING;
  void Share.share({ text: shareMessage(best, share, storeUrl), dialogTitle: share.dialogTitle }).catch(() => undefined);
}
