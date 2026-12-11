import Phaser from 'phaser';
import { RUN } from '../config/runConfig';
import { playSound } from '../audio/gameAudio';
import { setting } from '../state/settingsStore';
import { Celebration } from './celebration';
import { ensureHudFont, hudText } from './hudFont';
import type { BakedFrames } from './bakeFrames';
import type { ItemArt } from './itemArt';

// Reaching the top (owner, 2026-12-11: it should feel like an achievement after a struggle):
// a flash, the screen darkens, the book rises out of the pet and grows in a golden light, the
// climb is counted back floor by floor with a rising tick and its time, then the banner stamps
// down with confetti and treats. A tap after that goes on. Wording and timings TEMPORARY.

export interface TriumphInfo {
  // Where the book comes from, in screen px (the pet).
  from: { x: number; y: number };
  // The atlas book; null (a custom climb has none): a gold star.
  book: { art: BakedFrames; frame: number } | null;
  treat: ItemArt['treat'];
  floors: number;
  time: string;
  title: string;
}

export class AtlasTriumph {
  private readonly root: Phaser.GameObjects.Container;
  private readonly fx: Celebration;
  private canLeave = false;
  private left = false;

  constructor(
    scene: Phaser.Scene,
    info: TriumphInfo,
    private readonly done: () => void,
  ) {
    const cfg = RUN.atlas.triumph;
    ensureHudFont(scene);
    const root = (this.root = scene.add.container(0, 0).setScrollFactor(0).setDepth(cfg.depth));
    this.layout(scene.scale.width, scene.scale.height);
    const shade = scene.add.rectangle(0, 0, 4000, 4000, 0x10261b).setScrollFactor(0).setAlpha(0).setInteractive();
    shade.on(Phaser.Input.Events.POINTER_DOWN, () => this.leave());
    const card = scene.add.container(0, 0);
    root.add([shade, card]);
    this.fx = new Celebration(scene, root, card, info.treat, -80);
    this.fx.addRays();

    const flash = scene.add.rectangle(0, 0, 4000, 4000, 0xfff6e6);
    root.add(flash);
    scene.tweens.add({ targets: flash, alpha: 0, duration: 380 });
    scene.tweens.add({ targets: shade, alpha: 0.86, duration: 500 });
    if (setting('shake')) scene.cameras.main.shake(220, 0.01);

    // The prize rises out of the pet.
    const glow = scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    for (let i = 5; i >= 1; i--) glow.fillStyle(RUN.gameOver.colors.rays, 0.09).fillCircle(0, 0, 60 * i);
    const prize = info.book
      ? scene.add.image(0, 0, info.book.art.key, info.book.art.frames[info.book.frame]).setScale(cfg.bookHeight / info.book.art.height)
      : scene.add.star(0, 0, 5, cfg.bookHeight * 0.22, cfg.bookHeight * 0.5, 0xffd35c).setStrokeStyle(10, 0xfff6e6);
    const holder = scene.add.container((info.from.x - root.x) / root.scaleX, (info.from.y - root.y) / root.scaleY, [glow, prize]);
    card.add(holder);
    holder.setScale(0.15).setAngle(-200);
    scene.tweens.add({ targets: holder, x: 0, y: cfg.bookY, scale: 1, angle: 0, duration: cfg.riseMs, ease: 'Back.Out' });
    scene.tweens.add({ targets: glow, scale: 1.18, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.InOut' });

    // The climb counted back.
    const floors = hudText(scene, '', 76, '#ffd35c').setOrigin(0.5).setPosition(0, cfg.floorsY).setAlpha(0);
    const time = hudText(scene, info.time, 44, '#bfe6ff').setOrigin(0.5).setPosition(0, cfg.timeY).setAlpha(0);
    card.add([floors, time]);
    let ticks = -1;
    scene.tweens.addCounter({
      from: 0,
      to: 1,
      delay: cfg.riseMs,
      duration: cfg.countMs,
      ease: 'Sine.In',
      onStart: () => floors.setAlpha(1),
      onUpdate: (counter) => {
        const t = counter.getValue() ?? 0;
        floors.setText(RUN.copy.atlas.floors(Math.round(info.floors * t)));
        const tick = Math.floor(t * cfg.ticks);
        if (tick > ticks) {
          ticks = tick;
          playSound(scene, 'comboTick', 0.8 + t * 0.9);
        }
      },
      onComplete: () => {
        floors.setText(RUN.copy.atlas.floors(info.floors));
        scene.tweens.add({ targets: floors, scale: 1.25, duration: 130, yoyo: true });
        scene.tweens.add({ targets: time, alpha: 1, y: { from: cfg.timeY + 30, to: cfg.timeY }, duration: 260 });
      },
    });

    // The banner, held back a breath.
    scene.time.delayedCall(cfg.riseMs + cfg.countMs + cfg.breathMs, () => {
      if (!root.active) return;
      this.fx.stamp(cfg.titleY, info.title, () => {
        playSound(scene, 'skipFloors');
        if (setting('shake')) scene.cameras.main.shake(300, 0.014);
        scene.tweens.add({ targets: holder, scale: 1.2, duration: 180, yoyo: true });
        scene.time.delayedCall(cfg.tapAfterMs, () => (this.canLeave = true));
        scene.time.delayedCall(cfg.holdMs, () => {
          this.canLeave = true;
          this.leave();
        });
      });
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
