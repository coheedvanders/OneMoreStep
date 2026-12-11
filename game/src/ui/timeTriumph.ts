import Phaser from 'phaser';
import { RUN } from '../config/runConfig';
import { playSound } from '../audio/gameAudio';
import { setting } from '../state/settingsStore';
import { Celebration } from './celebration';
import { ensureHudFont, hudText } from './hudFont';
import type { ItemArt } from './itemArt';

// Beating your own time (owner, 2026-12-11: a different celebration from reaching the top): a
// cool blue night with speed streaks, a stopwatch whose hand races round, the old time crossed
// out and dropped, the new one slamming in with how much faster, then the banner. A tap after
// that goes on. Wording and timings TEMPORARY.

export interface TimeTriumphInfo {
  treat: ItemArt['treat'];
  before: string;
  time: string;
  faster: string;
  title: string;
}

export class TimeTriumph {
  private readonly root: Phaser.GameObjects.Container;
  private readonly fx: Celebration;
  private canLeave = false;
  private left = false;

  constructor(
    scene: Phaser.Scene,
    info: TimeTriumphInfo,
    private readonly done: () => void,
  ) {
    const cfg = RUN.atlas.timeTriumph;
    ensureHudFont(scene);
    const root = (this.root = scene.add.container(0, 0).setScrollFactor(0).setDepth(RUN.atlas.triumph.depth));
    this.layout(scene.scale.width, scene.scale.height);
    const shade = scene.add.rectangle(0, 0, 4000, 4000, 0x0b1f3a).setScrollFactor(0).setAlpha(0).setInteractive();
    shade.on(Phaser.Input.Events.POINTER_DOWN, () => this.leave());
    const streaks = scene.add.container(0, 0);
    const card = scene.add.container(0, 0);
    root.add([shade, streaks, card]);
    this.fx = new Celebration(scene, root, card, info.treat, -80);
    scene.tweens.add({ targets: shade, alpha: 0.9, duration: 250 });

    // Speed streaks rushing up.
    for (let i = 0; i < cfg.streaks; i++) {
      const line = scene.add.rectangle(Phaser.Math.Between(-340, 340), 700, Phaser.Math.Between(4, 9), Phaser.Math.Between(90, 240), 0x8fe3ff, 0.5);
      streaks.add(line);
      scene.tweens.add({ targets: line, y: -800, duration: Phaser.Math.Between(420, 760), delay: Phaser.Math.Between(0, 700), repeat: -1 });
    }

    // The stopwatch, its hand racing round and landing at the top.
    const watch = scene.add.container(0, cfg.watchY);
    const face = scene.add.graphics();
    face.fillStyle(0x8fe3ff, 1).fillRoundedRect(-26, -168, 52, 40, 10);
    face.fillStyle(0xfff6e6, 1).fillCircle(0, 0, 130);
    face.lineStyle(18, 0x2fa8e0, 1).strokeCircle(0, 0, 130);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      face.lineStyle(7, 0x0b1f3a, 0.8).lineBetween(Math.sin(a) * 92, -Math.cos(a) * 92, Math.sin(a) * 110, -Math.cos(a) * 110);
    }
    const hand = scene.add.rectangle(0, 0, 11, 96, 0xe0452f).setOrigin(0.5, 1);
    watch.add([face, hand, scene.add.circle(0, 0, 14, 0x0b1f3a)]);
    card.add(watch);
    watch.setScale(0);
    scene.tweens.add({ targets: watch, scale: 1, duration: 320, ease: 'Back.Out' });
    scene.tweens.add({ targets: hand, angle: { from: 0, to: 1080 }, duration: cfg.spinMs, ease: 'Cubic.Out' });
    let tick = -1;
    scene.tweens.addCounter({
      from: 0,
      to: cfg.ticks,
      duration: cfg.spinMs,
      ease: 'Cubic.Out',
      onUpdate: (counter) => {
        const now = Math.floor(counter.getValue() ?? 0);
        if (now > tick) {
          tick = now;
          playSound(scene, 'comboTick', 1 + now / cfg.ticks);
        }
      },
    });

    // The old time, crossed out and dropped; the new one slams in.
    const old = scene.add.container(0, cfg.timeY, [hudText(scene, info.before, 54, '#9db4c9').setOrigin(0.5)]);
    const strike = scene.add.rectangle(-110, 0, 220, 9, 0xe0452f).setOrigin(0, 0.5).setScale(0, 1);
    old.add(strike);
    const fresh = hudText(scene, info.time, 92, '#ffd35c').setOrigin(0.5).setPosition(0, cfg.timeY).setAlpha(0);
    const faster = hudText(scene, info.faster, 40, '#8dffb0').setOrigin(0.5).setPosition(0, cfg.fasterY).setAlpha(0);
    card.add([old, fresh, faster]);
    scene.tweens.add({ targets: strike, scaleX: 1, delay: cfg.spinMs * 0.55, duration: 200 });
    scene.tweens.add({ targets: old, y: cfg.timeY + 420, angle: 25, alpha: 0, delay: cfg.spinMs, duration: 420, ease: 'Quad.In' });
    scene.tweens.add({
      targets: fresh,
      alpha: 1,
      scale: { from: 3, to: 1 },
      delay: cfg.spinMs + 200,
      duration: 260,
      ease: 'Quad.In',
      onComplete: () => {
        if (!root.active) return;
        playSound(scene, 'skipFloors');
        if (setting('shake')) scene.cameras.main.shake(280, 0.016);
        scene.tweens.add({ targets: faster, alpha: 1, y: { from: cfg.fasterY + 40, to: cfg.fasterY }, duration: 260 });
        this.fx.stamp(cfg.titleY, info.title, () => {
          scene.time.delayedCall(RUN.atlas.triumph.tapAfterMs, () => (this.canLeave = true));
          scene.time.delayedCall(RUN.atlas.triumph.holdMs, () => {
            this.canLeave = true;
            this.leave();
          });
        });
      },
    });
  }

  private leave(): void {
    if (!this.canLeave || this.left || !this.root.active) return;
    this.left = true;
    this.done();
  }

  layout(width: number, height: number): void {
    this.root.setScale(Math.min(width / 720, height / 1100)).setPosition(width / 2, height / 2);
  }

  destroy(): void {
    this.fx.destroy();
    if (this.root.active) this.root.destroy();
  }
}
