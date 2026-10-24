import Phaser from 'phaser';
import { RUN } from '../config/runConfig';
import { ensureHudFont, hudText } from './hudFont';

// A warning by a counter (owner, 2026-10-24; state/hudWarnings.ts): a dark bubble with an
// amber outline and an arrow pointing at the mana or double-jump counter, so it reads
// differently from the cream tutorial tips. Its text is the HUD font, so showing it
// makes no texture (warnings come back during play, unlike the one-time tips). It pops
// in, stays a couple of seconds, and fades; one at a time, the next waiting. The game
// keeps running underneath. Look TEMPORARY (RUN.warnings).

const DEPTH = 141; // just above the tutorial tips

export class WarnBubble {
  private readonly container: Phaser.GameObjects.Container;
  private readonly box: Phaser.GameObjects.Graphics;
  private readonly text: Phaser.GameObjects.BitmapText;
  private readonly queue: { message: string; x: number; y: number }[] = [];
  private showing = false;
  private width = 720;

  constructor(private readonly scene: Phaser.Scene) {
    const w = RUN.warnings;
    ensureHudFont(scene);
    this.box = scene.add.graphics();
    this.text = hudText(scene, '', w.fontSize, w.textColor).setOrigin(0.5).setCenterAlign().setMaxWidth(w.maxWidth - w.padding * 2);
    this.container = scene.add.container(0, 0, [this.box, this.text]).setScrollFactor(0).setDepth(DEPTH).setVisible(false);
  }

  // The screen width, for keeping bubbles inside it.
  layout(width: number): void {
    this.width = width;
  }

  // Show `message` pointing down at (x, y) on the screen (the counters sit low, above
  // the buttons). One at a time: a warning given meanwhile waits its turn.
  show(message: string, x: number, y: number): void {
    if (this.showing) {
      if (this.queue.length < RUN.warnings.maxQueued) this.queue.push({ message, x, y });
      return;
    }
    this.showing = true;
    const cfg = RUN.warnings;
    this.text.setText(message);
    const w = Math.min(cfg.maxWidth, this.text.width + cfg.padding * 2);
    const h = this.text.height + cfg.padding * 2;
    const cx = Phaser.Math.Clamp(x, 16 + w / 2, this.width - 16 - w / 2);
    const boxTop = -cfg.arrow - h;
    // The arrow stays on its counter even when the box is pushed in from the edge.
    const ax = Phaser.Math.Clamp(x - cx, -w / 2 + 22, w / 2 - 22);
    const g = this.box.clear();
    g.fillStyle(cfg.fill, cfg.fillAlpha).lineStyle(4, cfg.edge, 1);
    g.fillRoundedRect(-w / 2, boxTop, w, h, 16).strokeRoundedRect(-w / 2, boxTop, w, h, 16);
    g.fillTriangle(ax - 14, -cfg.arrow, ax + 14, -cfg.arrow, ax, 0);
    g.lineStyle(4, cfg.edge, 1).lineBetween(ax - 14, -cfg.arrow, ax, 0).lineBetween(ax + 14, -cfg.arrow, ax, 0);
    this.text.setPosition(0, boxTop + h / 2);
    this.container.setPosition(cx, y - cfg.gap);
    const tweens = this.scene.tweens;
    tweens.killTweensOf(this.container);
    this.container.setVisible(true).setAlpha(0).setScale(0.85);
    tweens.add({ targets: this.container, alpha: 1, scale: 1, duration: 180, ease: 'Back.Out' });
    tweens.add({ targets: this.container, alpha: 0, delay: cfg.showMs, duration: cfg.fadeMs, onComplete: () => this.next() });
  }

  private next(): void {
    this.container.setVisible(false);
    this.showing = false;
    const waiting = this.queue.shift();
    if (waiting) this.scene.time.delayedCall(RUN.warnings.gapMs, () => this.show(waiting.message, waiting.x, waiting.y));
  }
}
