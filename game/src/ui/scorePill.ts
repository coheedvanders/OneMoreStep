import Phaser from 'phaser';
import { RUN } from '../config/runConfig';
import { fitWidth, hudText } from './hudFont';

// The gold SHARE button under a finished climb's card, showing its score (owner, 2026-12-11).
export function scorePill(scene: Phaser.Scene, label: string, y: number, press: () => void): Phaser.GameObjects.Container {
  const { width: w, height: h, labelSize, padX, color } = RUN.scorePill;
  const g = scene.add.graphics();
  g.fillStyle(color, 1).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
  g.lineStyle(6, 0xfff6e6, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, h / 2);
  const zone = scene.add.zone(0, 0, w, h).setScrollFactor(0).setInteractive({ useHandCursor: true });
  zone.on(Phaser.Input.Events.POINTER_DOWN, press);
  return scene.add.container(0, y, [g, fitWidth(hudText(scene, label, labelSize, '#ffffff').setOrigin(0.5), w - padX * 2), zone]);
}
