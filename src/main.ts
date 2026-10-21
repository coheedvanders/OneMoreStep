import Phaser from 'phaser';
import './styles/main.css';
import { BACKGROUND_COLOR, LOGICAL_HEIGHT, LOGICAL_WIDTH } from './game/config/gameConfig';
import { HomeScene } from './game/scenes/HomeScene';
import { PetSelectScene } from './game/scenes/PetSelectScene';
import { PlaygroundScene } from './game/scenes/PlaygroundScene';
import { SplashScene } from './game/scenes/SplashScene';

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
  // Touch: move and jump at once, plus one spare.
  input: { activePointers: 3 },
  // The first scene listed starts automatically.
  scene: [SplashScene, HomeScene, PetSelectScene, PlaygroundScene],
});
