import Phaser from 'phaser';
import { RUN } from '../config/runConfig';
import { fitWidth, hudText } from './hudFont';
import type { ItemArt } from './itemArt';

// The new best's moment (owner, 2026-10-27; ui/GameOverPanel.ts), shared with the atlas
// found card (owner, 2026-10-31: finding the atlas should feel "worth it, like the new
// best"; ui/AtlasBook.ts): soft sun rays turning behind a card, a coral ribbon stamping
// onto it with a jolt and then swaying, pastel confetti bursting from the ribbon in
// straight lines, and treats (the game's own art) flying up from behind the card. Drawn
// in a screen-fixed container (`root`) that holds the card; the particles fly on with
// the scene's update (the run is over or stopped meanwhile). Look and values:
// RUN.gameOver.

type Placed = Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Transform & Phaser.GameObjects.Components.AlphaSingle;

interface Particle {
  o: Placed;
  vx: number;
  vy: number;
  spin: number;
  gravity: number;
  age: number;
  life: number;
}

export class Celebration {
  private readonly particles: Particle[] = [];
  private readonly onUpdate = (_t: number, delta: number) => this.step(delta);
  private rays: Phaser.GameObjects.Graphics | null = null;

  // `cardTop`: the card's top edge (y in the card), where the treats pop out from.
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly root: Phaser.GameObjects.Container,
    private readonly card: Phaser.GameObjects.Container,
    private readonly treat: ItemArt['treat'],
    private readonly cardTop: number,
  ) {
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.onUpdate);
  }

  // The sun rays, closed until the ribbon lands; put behind the card.
  addRays(): void {
    const cfg = RUN.gameOver;
    const rays = (this.rays = this.scene.add.graphics().setScale(0));
    const n = cfg.rays.count;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2;
      const a1 = a0 + Math.PI / n;
      rays.fillStyle(cfg.colors.rays, cfg.rays.alpha).slice(0, 0, cfg.rays.radius, a0, a1, false).fillPath();
    }
    this.root.addAt(rays, this.root.getIndex(this.card));
  }

  // The ribbon with `text` stamps on at height `y` in the card with a jolt, confetti and
  // treats burst from it, and the rays open behind the card; `landed` once it has.
  // `still`: the ribbon is just there, swaying (a card shown again).
  stamp(y: number, text: string, landed?: () => void, still = false): void {
    const { scene, card } = this;
    const cfg = RUN.gameOver;
    const ribbon = scene.add.container(0, y);
    const g = scene.add.graphics();
    // Swallow tails behind, the band in front.
    g.fillStyle(cfg.colors.ribbonTail, 1);
    g.fillTriangle(-250, -30, -190, -30, -190, 30).fillTriangle(-250, 30, -190, 30, -220, 0);
    g.fillTriangle(250, -30, 190, -30, 190, 30).fillTriangle(250, 30, 190, 30, 220, 0);
    g.fillStyle(cfg.colors.ribbon, 1).fillRoundedRect(-200, -40, 400, 80, 22);
    g.lineStyle(5, 0xfff6e6, 1).strokeRoundedRect(-200, -40, 400, 80, 22);
    // The words always inside the band (owner, 2026-10-31), 24 px from its ends.
    ribbon.add([g, fitWidth(hudText(scene, text, 56, '#ffffff').setOrigin(0.5), 400 - 48)]);
    card.add(ribbon);
    if (still) {
      ribbon.setAngle(-4);
      scene.tweens.add({ targets: ribbon, angle: 2, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      return;
    }
    ribbon.setScale(2.4).setAlpha(0).setAngle(-12);
    scene.tweens.add({
      targets: ribbon,
      scale: 1,
      alpha: 1,
      angle: -4,
      duration: 340,
      ease: 'Back.Out',
      onComplete: () => {
        // The jolt as it lands, then a gentle sway.
        scene.tweens.add({ targets: card, x: { from: -10, to: 10 }, duration: 45, yoyo: true, repeat: 3, onComplete: () => card.setX(0) });
        scene.tweens.add({ targets: ribbon, angle: 2, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
        this.burst(y);
        landed?.();
      },
    });
    if (this.rays) {
      scene.tweens.add({ targets: this.rays, scale: 1, duration: 600, ease: 'Back.Out' });
      scene.tweens.add({ targets: this.rays, angle: 360, duration: cfg.rays.turnMs, repeat: -1 });
    }
  }

  // Pastel confetti straight out from the ribbon, and treats flying up in arcs.
  private burst(y: number): void {
    const { scene } = this;
    const cfg = RUN.gameOver;
    const rand = (a: number, b: number) => a + Math.random() * (b - a);
    const c = cfg.confetti;
    for (let i = 0; i < c.count; i++) {
      const color = cfg.colors.confetti[i % cfg.colors.confetti.length];
      const size = rand(c.size[0], c.size[1]);
      const piece = i % 3 === 0 ? scene.add.circle(0, y, size / 2, color) : scene.add.rectangle(0, y, size * 0.7, size * 1.3, color);
      const a = (i / c.count) * Math.PI * 2 + rand(-0.1, 0.1);
      const speed = rand(c.speed[0], c.speed[1]);
      this.add(piece, Math.cos(a) * speed, Math.sin(a) * speed - 200, rand(-8, 8), c.gravity, c.lifeMs);
    }
    // Treats pop out from behind the card's top edge, fanning up and out, so they never
    // cover the ribbon.
    const t = cfg.treats;
    const top = this.cardTop + 30;
    for (let i = 0; i < t.count; i++) {
      const art = this.treat;
      const sprite = scene.add.sprite(rand(-200, 200), top, art.key, art.frames[0]).setScale(t.size / art.width);
      sprite.play(art.anim);
      const a = -Math.PI / 2 + rand(-0.9, 0.9);
      const speed = rand(t.speed[0], t.speed[1]);
      this.add(sprite, Math.cos(a) * speed, Math.sin(a) * speed, rand(-3, 3), t.gravity, t.lifeMs, true);
    }
  }

  private add(o: Placed, vx: number, vy: number, spin: number, gravity: number, life: number, behindCard = false): void {
    if (behindCard) this.root.addAt(o, this.root.getIndex(this.card));
    else this.root.add(o);
    this.particles.push({ o, vx, vy, spin, gravity, age: 0, life });
  }

  private step(deltaMs: number): void {
    const dt = Math.min(0.05, deltaMs / 1000);
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += deltaMs;
      p.vy += p.gravity * dt;
      p.vx *= 0.985;
      p.o.x += p.vx * dt;
      p.o.y += p.vy * dt;
      p.o.rotation += p.spin * dt;
      const fade = p.life * 0.65;
      if (p.age > fade) p.o.setAlpha(Math.max(0, 1 - (p.age - fade) / (p.life - fade)));
      if (p.age >= p.life) {
        p.o.destroy();
        this.particles.splice(i, 1);
      }
    }
  }

  // Stops the particles (the root, destroyed by its owner, takes everything with it).
  destroy(): void {
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.onUpdate);
    this.particles.length = 0;
  }
}
