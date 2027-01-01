import { InAppReview } from '@capacitor-community/in-app-review';
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import { RATING } from '../config/ratingConfig';
import { markReviewAsked, reviewAsked } from '../state/reviewStore';
import { TREATS } from '../config/treatConfig';
import { walletShare } from '../online/online';
import { markShareRewarded, shareRewardDue } from '../state/shareStore';
import { addTreats } from '../state/treatStore';
import { worldContent } from '../content/content';
import { getSelectedWorld } from '../state/worldSelectionStore';
import { shareCardFile } from '../ui/shareImage';
import { gameCard, scoreCard, treatCard, type ShareCard } from './shareCard';
import { scoreMessage, shareMessage, type Score } from './shareMessage';
import { sendShare, type SharePayload } from './shareSheet';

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

// Drawing the picture takes a moment; a second share meanwhile does nothing.
let sharing = false;

// Nothing on the screen takes a tap until the sheet is asked for, so it can't open over a
// screen the player has since left for another (a new run after game over). Returns the release.
function holdTaps(): () => void {
  const cover = document.createElement('div');
  cover.style.cssText = 'position:fixed;inset:0;z-index:2147483647;touch-action:none;';
  document.body.append(cover);
  return () => cover.remove();
}

// The share sheet with the words and the card's picture. True when an app was picked; a
// closed sheet, or one that can't open, is false.
async function openSheet(text: string, dialogTitle: string, card: ShareCard): Promise<boolean> {
  if (!shareEnabled || sharing) return false;
  sharing = true;
  const release = holdTaps();
  const send = (payload: SharePayload) => {
    release();
    return Share.share(payload);
  };
  try {
    const { activityType } = await sendShare(send, text, dialogTitle, () => shareCardFile(card));
    return !ratingEnabled || !!activityType;
  } catch {
    return false;
  } finally {
    release();
    sharing = false;
  }
}

// Opens the share sheet. Resolves with the treats the share earned: the daily reward (owner,
// 2026-12-11) when an app was picked and today's isn't taken, otherwise 0. Android only says
// which app was picked, not whether anything was posted. A closed sheet: nothing.
async function share(text: string, dialogTitle: string, card: ShareCard): Promise<number> {
  if (!(await openSheet(text, dialogTitle, card))) return 0;
  const now = new Date();
  if (!shareRewardDue(now)) return 0;
  markShareRewarded(now);
  addTreats(TREATS.shareReward);
  walletShare();
  return TREATS.shareReward;
}

export function shareGame(best: number | null): Promise<number> {
  const { share: copy, storeUrl } = RATING;
  const card = gameCard(RATING.card.copy, best, worldContent(getSelectedWorld()).name);
  return share(shareMessage(best, copy, storeUrl), copy.dialogTitle, card);
}

// A climb's link or its words (owner, 2026-12-11). No treats: only the game's own share and a
// treat request pay the daily reward. True when an app was picked.
export function shareClimbText(text: string, dialogTitle: string, card: ShareCard): Promise<boolean> {
  return openSheet(text, dialogTitle, card);
}

// A finished climb's score, with the climb's own link when it has one. No treats.
export function shareScore(score: Score, url: string = RATING.storeUrl): Promise<boolean> {
  return shareClimbText(scoreMessage(score, RATING.score, url), RATING.score.dialogTitle, scoreCard(RATING.card.copy, score));
}

// A request for treats: the link to this player's page, which also invites others to the game.
export function shareTreatRequest(url: string, code: string): Promise<number> {
  const { text, dialogTitle } = TREATS.askShare;
  return share(text.replace('{url}', url).replace('{code}', code), dialogTitle, treatCard(RATING.card.copy));
}
