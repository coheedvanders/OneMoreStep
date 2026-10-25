import Phaser from 'phaser';
import { DIZZY_FX, EFFECT_DEPTH } from '../config/effectsConfig';

// The exhaustion after an ultimate (every pet; owner, 2026-10-24): dizzy stars circle
// above the pet's head under a bar draining for the 3 s. Drawn in code (TEMPORARY), one
// Graphics redrawn each frame. Visual only.
export class DizzyStars {
  private readonly front: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.front = scene.add.graphics().setDepth(EFFECT_DEPTH.overPet);
  }

  // Each frame: the pet's centre x and body top, whether it is exhausted, and the time
  // left as a share.
  update(now: number, x: number, top: number, on: boolean, fraction: number): void {
    this.front.clear();
    if (on) this.drawDizzy(now, x, top, fraction);
  }

  // Dizzy stars circling over the head, and above them the bar of exhaustion left.
  private drawDizzy(now: number, x: number, top: number, fraction: number): void {
    const d = DIZZY_FX;
    const cy = top - d.abovePx;
    const spin = (now / 1000) * d.spinPerSecond * Math.PI * 2;
    for (let i = 0; i < d.stars; i++) {
      const a = spin + (i * Math.PI * 2) / d.stars;
      // Stars on the far side of the circle look smaller.
      this.star(x + Math.cos(a) * d.radiusX, cy + Math.sin(a) * d.radiusY, d.starSize * (0.8 + 0.2 * Math.sin(a)), a * 0.5);
    }
    const b = d.bar;
    const bx = x - b.width / 2;
    const by = cy - d.radiusY - b.gapPx - b.height;
    this.front.fillStyle(b.back, b.backAlpha).fillRoundedRect(bx - 3, by - 3, b.width + 6, b.height + 6, (b.height + 6) / 2);
    if (fraction > 0) this.front.fillStyle(b.fill, 1).fillRoundedRect(bx, by, Math.max(b.height, b.width * fraction), b.height, b.height / 2);
  }

  private star(x: number, y: number, r: number, turn: number): void {
    const d = DIZZY_FX;
    const points: Phaser.Geom.Point[] = [];
    for (let i = 0; i < 10; i++) {
      const a = turn - Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.45 : r;
      points.push(new Phaser.Geom.Point(x + Math.cos(a) * rr, y + Math.sin(a) * rr));
    }
    this.front.fillStyle(d.color, 1).fillPoints(points, true);
    this.front.lineStyle(2, d.edge, 0.9).strokePoints(points, true);
  }
}
