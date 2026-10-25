import Phaser from 'phaser';
import '../../game/src/styles/main.css';
import { BACKGROUND_COLOR, LOGICAL_HEIGHT, LOGICAL_WIDTH } from '../../game/src/config/gameConfig';
import { ClimbScene } from '../../game/src/scenes/ClimbScene';
import { EditorScene } from './editor/EditorScene';

// The World Builder (owner, 2026-10-25: its own app, so it never ships inside the game):
// the World Generator, and the live builder, which test-plays a climb in the game's own
// climb scene. Its output is the game's content (climbs saved into game/content).
document.body.classList.add('editor-mode');

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: LOGICAL_WIDTH,
  height: LOGICAL_HEIGHT,
  backgroundColor: BACKGROUND_COLOR,
  scale: {
    // As in the game (game/src/main.ts).
    mode: Phaser.Scale.EXPAND,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  input: { activePointers: 5 },
  // The first scene listed starts automatically.
  scene: [EditorScene, ClimbScene],
});
