import Phaser from 'phaser';
import './styles/main.css';
import { DEV_FLAGS } from './game/config/devFlags';
import { BACKGROUND_COLOR, LOGICAL_HEIGHT, LOGICAL_WIDTH } from './game/config/gameConfig';
import { HomeScene } from './game/scenes/HomeScene';
import { PetSelectScene } from './game/scenes/PetSelectScene';
import { WorldSelectScene } from './game/scenes/WorldSelectScene';
import { ClimbScene } from './game/scenes/ClimbScene';
import { PlaygroundScene } from './game/scenes/PlaygroundScene';
import { SplashScene } from './game/scenes/SplashScene';

async function start(): Promise<void> {
  // The first scene listed starts automatically.
  let scenes: Phaser.Types.Scenes.SceneType[] = [SplashScene, HomeScene, PetSelectScene, WorldSelectScene, ClimbScene, PlaygroundScene];
  // ?editor on the dev server: the World Generator, with test-play in the climb scene.
  // Loaded only in development, so production builds don't contain it.
  if (import.meta.env.DEV && DEV_FLAGS.editor) {
    const { EditorScene } = await import('./game/editor/EditorScene');
    document.body.classList.add('editor-mode');
    scenes = [EditorScene, ClimbScene];
  }

  new Phaser.Game({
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
}

void start();
