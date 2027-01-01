import { Capacitor } from '@capacitor/core';
// Rating and sharing the game (owner, 2026-11-12; GAME_DESIGN §2 "Rating and sharing"): the
// menu's Rate and Share buttons and Google Play's rating card, asked once after the first
// ATLAS FOUND!. All only in the app.
const playUrl = 'https://play.google.com/store/apps/details?id=com.onemorestepatlas.game';
// TEMPORARY: the App Store ID (digits) from App Store Connect once the app record exists. Until then
// the iOS app links to the Dex site, never to Google Play.
const APP_STORE_ID = '6846210267';
const iosUrl = APP_STORE_ID ? `https://apps.apple.com/app/id${APP_STORE_ID}` : 'https://onemorestep-adventurereader.pages.dev/';
const storeUrl = Capacitor.getPlatform() === 'ios' ? iosUrl : playUrl;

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
  // A finished climb's score (owner, 2026-12-11): the button shows it, the message leads with it.
  score: {
    button: (floors: number, time: string) => `SHARE ${floors} FLOORS IN ${time}`,
    top: '🏆 {floors} FLOORS in ⏱ {time}! I reached the top of {where} in ONE MORE STEP. Can you beat it? {url}',
    endless: '🧗 FLOOR {floors} in ⏱ {time}! That’s my climb on {where} in ONE MORE STEP. Can you go higher? {url}',
    dialogTitle: 'Share your score',
  },
  // The picture that goes with a message (ui/shareImage.ts). TEMPORARY wording and layout.
  card: {
    copy: {
      top: 'I REACHED THE TOP!',
      endless: 'MY CLIMB',
      best: 'MY BEST CLIMB',
      challenge: 'CAN YOU CLIMB IT?',
      help: 'HELP ME CLIMB!',
      treat: 'SEND ME A TREAT!',
      floor: 'FLOOR',
      floors: 'FLOORS',
    },
    fileName: 'one-more-step.jpg',
    quality: 0.9,
    width: 1080,
    height: 1350,
    logo: { width: 500, y: 30 },
    panel: { y: 730, width: 940, height: 580, radius: 48, pad: 30, border: 12, fill: '#fff6e6', stroke: '#3f7a5a' },
    // The pet's largest size; `overlap` is how far its feet sit below the card's top edge.
    pet: { width: 420, height: 250, overlap: 14 },
    lines: {
      title: { size: 72, color: '#3f7a5a' },
      floors: { size: 190, color: '#d9920f' },
      word: { size: 48, color: '#7a6a55' },
      time: { size: 56, color: '#3f7a5a' },
      where: { size: 52, color: '#7a6a55' },
    },
  },
};
