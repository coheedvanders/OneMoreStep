// Rating and sharing the game (owner, 2026-11-12; GAME_DESIGN §2 "Rating and sharing"): the
// menu's Rate and Share buttons and Google Play's rating card, asked once after the first
// ATLAS FOUND!. All only in the app.
const storeUrl = 'https://play.google.com/store/apps/details?id=com.onemorestepatlas.game';

export const RATING = {
  // The game's Play Store page (the app id in capacitor.config.json).
  storeUrl,
  // TEMPORARY: how long after world selection has faded in the card is asked for, so the
  // screen is settled first.
  askDelayMs: 800,
  // The share sheet's message (rating/shareMessage.ts). {best} and {url} are filled in; the
  // link goes in the text, as some apps drop a separate link. TEMPORARY wording.
  share: {
    withBest: 'I reached floor {best} in ONE MORE STEP! Can you climb higher? {url}',
    noBest: 'Climb a giant tree with Choco and Boba in ONE MORE STEP! {url}',
    dialogTitle: 'Share ONE MORE STEP',
  },
};
