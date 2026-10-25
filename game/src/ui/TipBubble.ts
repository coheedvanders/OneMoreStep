import Phaser from 'phaser';
import { OPENING } from '../config/openingConfig';
import { RUN } from '../config/runConfig';

// A tutorial tip (playtest feedback, 2026-10-23): a small bubble on the screen with an
// arrow pointing at the button or counter it explains. It pops in, stays a few
// seconds (or until tapped), and fades; the game keeps running underneath. One at a
// time: a tip offered while another shows waits for it. Look TEMPORARY (RUN.tips).

const DEPTH = 140;

export class TipBubble {
  private readonly container: Phaser.GameObjects.Container;
  private readonly box: Phaser.GameObjects.Graphics;
  private readonly text: Phaser.GameObjects.Text;
  private readonly queue: { message: string; x: number; y: number }[] = [];
  private showing = false;
  private hideTimer?: Phaser.Time.TimerEvent;
  private width = 720;
  // Where the box is on the screen, for a tap to dismiss it.
  private readonly bounds = new Phaser.Geom.Rectangle();

  constructor(private readonly scene: Phaser.Scene) {
    const t = RUN.tips;
    this.box = scene.add.graphics();
    this.text = scene.add
      .text(0, 0, '', {
        fontFamily: OPENING.text.fontFamily,
        fontStyle: 'bold',
        fontSize: `${t.fontSize}px`,
        color: '#3f2a1a',
        align: 'center',
        wordWrap: { width: t.maxWidth - t.padding * 2, useAdvancedWrap: true },
      })
      .setOrigin(0.5);
    this.container = scene.add.container(0, 0, [this.box, this.text]).setScrollFactor(0).setDepth(DEPTH).setVisible(false);
    const onDown = (pointer: Phaser.Input.Pointer) => {
      if (this.showing && this.bounds.contains(pointer.x, pointer.y)) this.hide();
    };
    scene.input.on(Phaser.Input.Events.POINTER_DOWN, onDown);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.input.off(Phaser.Input.Events.POINTER_DOWN, onDown));
  }

  // The screen width, for keeping bubbles inside it.
  layout(width: number): void {
    this.width = width;
  }

  // Show `message` pointing at (x, y) on the screen: above the point when it is in
  // the lower half, below it otherwise.
  show(message: string, x: number, y: number): void {
    if (this.showing) {
      if (this.queue.length < RUN.tips.maxQueued) this.queue.push({ message, x, y });
      return;
    }
    this.showing = true;
    const t = RUN.tips;
    const above = y > this.scene.scale.height * 0.45;
    this.text.setText(message);
    const w = Math.min(t.maxWidth, this.text.width + t.padding * 2);
    const h = this.text.height + t.padding * 2;
    const cx = Phaser.Math.Clamp(x, 16 + w / 2, this.width - 16 - w / 2);
    const boxTop = above ? -t.arrow - h : t.arrow;
    // The arrow stays on the target even when the box is pushed in from the edge.
    const ax = Phaser.Math.Clamp(x - cx, -w / 2 + 24, w / 2 - 24);
    const g = this.box.clear();
    g.fillStyle(0xfff6e6, 0.97).lineStyle(4, 0x3f7a5a, 1);
    g.fillRoundedRect(-w / 2, boxTop, w, h, 18).strokeRoundedRect(-w / 2, boxTop, w, h, 18);
    const tipY = 0;
    const baseY = above ? -t.arrow : t.arrow;
    g.fillTriangle(ax - 16, baseY, ax + 16, baseY, ax, tipY);
    g.lineStyle(4, 0x3f7a5a, 1).lineBetween(ax - 16, baseY, ax, tipY).lineBetween(ax + 16, baseY, ax, tipY);
    this.text.setPosition(0, boxTop + h / 2);
    const py = y + (above ? -t.gap : t.gap);
    this.container.setPosition(cx, py);
    this.bounds.setTo(cx - w / 2, py + boxTop, w, h);
    this.scene.tweens.killTweensOf(this.container);
    this.container.setVisible(true).setAlpha(0).setScale(0.85);
    this.scene.tweens.add({ targets: this.container, alpha: 1, scale: 1, duration: 180, ease: 'Back.Out' });
    this.hideTimer?.remove();
    this.hideTimer = this.scene.time.delayedCall(t.showMs, () => this.hide());
  }

  private hide(): void {
    if (!this.showing) return;
    this.hideTimer?.remove();
    this.hideTimer = undefined;
    this.scene.tweens.killTweensOf(this.container);
    this.scene.tweens.add({
      targets: this.container,
      alpha: 0,
      duration: RUN.tips.fadeMs,
      onComplete: () => {
        this.container.setVisible(false);
        this.showing = false;
        const next = this.queue.shift();
        if (next) this.scene.time.delayedCall(RUN.tips.gapMs, () => this.show(next.message, next.x, next.y));
      },
    });
  }
}
