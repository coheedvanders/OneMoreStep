import Phaser from 'phaser';
import './styles/main.css';
import { BACKGROUND_COLOR, LOGICAL_HEIGHT, LOGICAL_WIDTH } from './config/gameConfig';
import { HomeScene } from './scenes/HomeScene';
import { PetSelectScene } from './scenes/PetSelectScene';
import { WorldSelectScene } from './scenes/WorldSelectScene';
import { CustomClimbsScene } from './scenes/CustomClimbsScene';
import { ClimbScene } from './scenes/ClimbScene';
import { PlaygroundScene } from './scenes/PlaygroundScene';
import { SplashScene } from './scenes/SplashScene';
import { drawPetParts } from './pets/petParts';
import { loadTextFonts } from './ui/textFonts';
import { startOnline } from './online/online';
import { startTreatLinks } from './online/treatInbox';
import { prepareSaves } from './state/nativeSaves';
import { setupAudio } from './audio/gameAudio';
import { startPlayMode } from './ads/consent';
import { askAgeOnce } from './ui/ageScreen';

// The climbs' text fonts (owner, 2026-10-26) start loading at once, so texts draw in them.
void loadTextFonts();

// The game. The World Generator is its own app (world-builder/), so none of it is here.
function start(): void {
  // The first scene listed starts automatically.
  const scenes: Phaser.Types.Scenes.SceneType[] = [SplashScene, HomeScene, PetSelectScene, WorldSelectScene, CustomClimbsScene, ClimbScene, PlaygroundScene];

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: LOGICAL_WIDTH,
    height: LOGICAL_HEIGHT,
    backgroundColor: BACKGROUND_COLOR,
    scale: {
      // TEMPORARY (scaling strategy is Open): EXPAND keeps the whole 720×1280 area
      // visible and grows the canvas to fill the rest of the screen, so full-screen
      // art covers tall phones without bands. Scenes lay out from this.scale.width/height.
      mode: Phaser.Scale.EXPAND,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    // Touch: a direction, JUMP, the skill and SHOP at once, plus one spare.
    input: { activePointers: 5 },
    scene: scenes,
  });
  setupAudio(game);
  drawPetParts(game);
  // The page's own "Loading…" (index.html) gives way to the game's screens.
  game.events.once(Phaser.Core.Events.READY, () => document.getElementById('boot-loading')?.remove());
  // Dev-server-only hook for automated checks in the browser (never in builds).
  if (import.meta.env.DEV) (window as unknown as { __game?: Phaser.Game }).__game = game;
}

// The packaged app's saves come back first: the guest and every store read them.
void prepareSaves().then(async () => {
  // The age screen first, once (owner, 2027-01-01): no ad is asked for before it is answered.
  await askAgeOnce();
  // Google's consent step first (owner, 2026-12-12): where it is needed, the first start shows its
  // form, and the answer decides the full game with ads or the limited offline atlas mode. It
  // starts the ads and, in the full game, the online sync; the SDK's request is time-limited.
  await startPlayMode();
  // The guest and the unsent runs, in the background: play never waits on them. In the limited
  // mode only the on-device queues are made: nothing is sent (online/online.ts).
  startOnline();
  startTreatLinks();
  start();
});
