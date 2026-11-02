import Phaser from 'phaser';
import '../../game/src/styles/main.css';
import { BACKGROUND_COLOR, LOGICAL_HEIGHT, LOGICAL_WIDTH } from '../../game/src/config/gameConfig';
import { ClimbScene } from '../../game/src/scenes/ClimbScene';
import { BuilderScene } from './editor/BuilderScene';
import { loadTextFonts } from '../../game/src/ui/textFonts';

// The climbs' text fonts (owner, 2026-10-26) start loading at once, so texts draw in them.
void loadTextFonts();

// The World Builder (owner, 2026-10-25: its own app, so it never ships inside the game):
// the start screen (worlds and climbs, and the world editor) and the live builder, which
// test-plays a climb in the game's own climb scene with the toolbox (since 2026-10-26 the
// only editing view). Its output is the game's content (climbs saved into game/content).
document.body.classList.add('editor-mode');

const game = new Phaser.Game({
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
  // Test-plays are silent (owner, 2026-11-03).
  audio: { noAudio: true },
  // The first scene listed starts automatically.
  scene: [BuilderScene, ClimbScene],
});
// The page's own "Loading…" (index.html) gives way to the World Builder.
game.events.once(Phaser.Core.Events.READY, () => document.getElementById('boot-loading')?.remove());
