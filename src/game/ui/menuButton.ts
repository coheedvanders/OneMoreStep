import Phaser from 'phaser';
import { OPENING } from '../config/openingConfig';

// The rounded START button of the selection screens (TEMPORARY look).
export function createMenuButton(scene: Phaser.Scene, label: string, onPress: () => void): Phaser.GameObjects.Container {
  const { text } = OPENING;
  const w = 320;
  const h = 110;
  const bg = scene.add.graphics();
  bg.fillStyle(0x3f7a5a, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 40);
  bg.lineStyle(6, 0xfff6e6, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 40);
  const caption = scene.add
    .text(0, 0, label, {
      fontFamily: text.fontFamily,
      fontStyle: 'bold',
      fontSize: '52px',
      color: '#ffffff',
      stroke: text.promptStroke,
      strokeThickness: 6,
    })
    .setOrigin(0.5);
  const button = scene.add.container(0, 0, [bg, caption]);
  button.setSize(w, h).setInteractive({ useHandCursor: true });
  button.on(Phaser.Input.Events.POINTER_DOWN, onPress);
  return button;
}
