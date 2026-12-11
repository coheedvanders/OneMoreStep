import Phaser from 'phaser';
import { HOME } from '../config/homeConfig';

// The home screen arriving (owner, 2026-12-11): everything pops in from the top down, each a
// little after the last with a small overshoot, PLAY last; the pet drops in and squashes as it
// lands. Under a second in all. A redraw of the screen simply shows everything in place.

type Part = Phaser.GameObjects.Container | Phaser.GameObjects.Sprite | Phaser.GameObjects.Text;

export function playEntrance(scene: Phaser.Scene, root: Phaser.GameObjects.Container, pet: Phaser.GameObjects.Sprite | null, onLand: () => void): void {
  const e = HOME.entrance;
  const parts = (root.list as Part[]).filter((part) => part !== pet).sort((a, b) => a.y - b.y || a.x - b.x);
  parts.forEach((part, i) => {
    const { scaleX, scaleY, y } = part;
    part.setScale(scaleX * e.fromScale, scaleY * e.fromScale).setAlpha(0).setY(y + e.risePx);
    scene.tweens.add({ targets: part, scaleX, scaleY, y, alpha: 1, duration: e.popMs, delay: i * e.stepMs, ease: 'Back.Out' });
  });
  if (!pet) return;
  const { scaleX, scaleY, y } = pet;
  pet.setY(y - e.petDropPx).setAlpha(0);
  scene.tweens.add({
    targets: pet,
    y,
    alpha: 1,
    duration: e.petMs,
    delay: e.petDelayMs,
    ease: 'Quad.In',
    onComplete: () => {
      onLand();
      scene.tweens.add({ targets: pet, scaleX: scaleX * 1.18, scaleY: scaleY * 0.82, duration: 90, yoyo: true, ease: 'Quad.Out' });
    },
  });
}
