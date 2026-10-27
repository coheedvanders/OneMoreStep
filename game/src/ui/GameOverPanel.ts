import Phaser from 'phaser';
import { OPENING } from '../config/openingConfig';
import { RUN } from '../config/runConfig';
import { getPetVisual, petAnimKey } from '../pets/petAtlas';
import type { PetId } from '../pets/petIds';
import { formatRunTime } from '../state/runRecordsStore';
import { colorOf, ensureHudFont, hudText } from './hudFont';
import type { ItemArt } from './itemArt';

// The game-over screen (owner, 2026-10-27, replacing the panel of stats and then a
// table of them: "it looks like entering an accounting system; make it satisfying").
// What it does, and why (research notes in GAME_DESIGN §2):
// - Only this run's floor and time (the owner's choice), the floor counting up from 0
//   like a score tally, so the result lands as a small reward rather than a report.
// - A friendly headline by how it went: NICE CLIMB!, or SO CLOSE! when it ended just
//   short of the best, and the line under the button says how many floors would have
//   beaten it. Near misses are the strongest pull to try again in the studies we found.
// - The call to play again is the game's own name, ONE MORE STEP!, on a big breathing
//   button; a tap anywhere still starts the next run at once (the run loop's rule).
// - A new best is a moment: the count turns gold as it passes the old best, a coral
//   ribbon stamps NEW BEST! onto the card with a jolt, pastel confetti bursts from it in
//   straight lines (a burst reads cleanly that way), treats (the game's own art) fly out
//   spinning, soft sun rays turn behind the card, and the pet stands on the card playing
//   its celebration. Then: "Can you climb even higher?"
// Everything is drawn from the game's art and the HUD font, in its pastel colours.
// Values: RUN.gameOver; words: RUN.copy.over.

const DEPTH = 300;

type Placed = Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Transform & Phaser.GameObjects.Components.AlphaSingle;

export interface GameOverInfo {
  platform: number;
  timeMs: number;
  // The best before this run (null: none, or a practice run that keeps none).
  previousBest: number | null;
  newBest: boolean;
  pet: PetId;
  treat: ItemArt['treat'];
}

interface Particle {
  o: Placed;
  vx: number;
  vy: number;
  spin: number;
  gravity: number;
  age: number;
  life: number;
}

export class GameOverPanel {
  private readonly root: Phaser.GameObjects.Container;
  private readonly particles: Particle[] = [];
  private readonly celebrate: boolean;
  private card!: Phaser.GameObjects.Container;
  private readonly onUpdate = (_t: number, delta: number) => this.step(delta);
  // When a tap may start the next run (a new best's stamp is seen first).
  readonly readyInMs: number;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly info: GameOverInfo,
  ) {
    const cfg = RUN.gameOver;
    const copy = RUN.copy.over;
    ensureHudFont(scene);
    // A real new best: there was one to beat (a first run gets its own headline).
    this.celebrate = info.newBest && info.previousBest !== null && info.previousBest > 0;
    const best = info.previousBest;
    const gap = best !== null && !info.newBest ? best - info.platform : null;
    const close = gap !== null && gap <= Math.max(cfg.nearMiss.floors, best! * cfg.nearMiss.share);
    const countMs = Math.min(cfg.countMs.max, cfg.countMs.min + cfg.countMs.perFloor * info.platform);
    this.readyInMs = this.celebrate ? countMs + 450 : RUN.retryGuardMs;

    const { width: w, height: h, radius: r } = cfg.card;
    const root = (this.root = scene.add.container(0, 0).setScrollFactor(0).setDepth(DEPTH));
    const shade = scene.add.rectangle(0, 0, 4000, 4000, 0x1d3a2b, 0.5).setAlpha(0);
    root.add(shade);
    scene.tweens.add({ targets: shade, alpha: 1, duration: 250 });

    // Sun rays behind the card (a new best only), turning slowly.
    let rays: Phaser.GameObjects.Graphics | null = null;
    if (this.celebrate) {
      rays = scene.add.graphics().setScale(0);
      const n = cfg.rays.count;
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2;
        const a1 = a0 + Math.PI / n;
        rays.fillStyle(cfg.colors.rays, cfg.rays.alpha).slice(0, 0, cfg.rays.radius, a0, a1, false).fillPath();
      }
      root.add(rays);
    }

    const card = (this.card = scene.add.container(0, 0));
    root.add(card);
    const box = scene.add.graphics();
    box.fillStyle(0xfff6e6, 0.97).fillRoundedRect(-w / 2, -h / 2, w, h, r);
    box.lineStyle(7, 0x3f7a5a, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, r);
    card.add(box);

    // The pet stands on the card's top edge: celebrating for a new best, idle otherwise.
    const visual = getPetVisual(scene, info.pet);
    const celebrateKey = petAnimKey(info.pet, 'celebrate');
    const useCelebrate = this.celebrate && !!visual.extra && scene.anims.exists(celebrateKey);
    const pv = useCelebrate ? visual.extra! : visual;
    const pet = scene.add
      .sprite(0, -h / 2 + 6, pv.textureKey)
      .setOrigin(pv.originX, pv.originY)
      .setScale(pv.spriteScale * cfg.petScale);
    if (useCelebrate) pet.play({ key: celebrateKey, repeat: -1, repeatDelay: 500 });
    else pet.play(petAnimKey(info.pet, 'idle'));
    card.add(pet);

    // Headline (a new best gets the ribbon instead, after the count).
    const headline = hudText(scene, info.newBest ? (this.celebrate ? '' : copy.first) : close ? copy.close : copy.nice, 60, close ? '#ffd34d' : '#fff6e6').setOrigin(0.5);
    headline.setPosition(0, -h / 2 + 78);
    card.add(headline);

    const floorLabel = hudText(scene, copy.floor, 30, '#c9b49a').setOrigin(0.5).setPosition(0, -110);
    const number = hudText(scene, '0', 150, '#fff6e6').setOrigin(0.5).setPosition(0, -30);
    const time = hudText(scene, `${copy.time}  ${formatRunTime(info.timeMs)}`, 40, '#bfe6ff').setOrigin(0.5).setPosition(0, 70).setAlpha(0);
    card.add([floorLabel, number, time]);

    // The button to play again (the whole screen takes the tap; this is where to look).
    const pill = scene.add.container(0, 168).setAlpha(0);
    const pillBg = scene.add.graphics();
    pillBg.fillStyle(cfg.colors.pill, 1).fillRoundedRect(-230, -52, 460, 104, 52);
    pillBg.lineStyle(6, 0xfff6e6, 1).strokeRoundedRect(-230, -52, 460, 104, 52);
    pill.add([pillBg, hudText(scene, copy.again, 52, '#ffffff').setOrigin(0.5)]);
    const under = gap !== null ? copy.toBeat(gap + 1, close) : this.celebrate ? copy.higher : copy.tap;
    const subline = scene.add
      .text(0, 246, under, { fontFamily: OPENING.text.fontFamily, fontStyle: 'bold', fontSize: '26px', color: close ? '#c98a00' : '#7a6a55', align: 'center', wordWrap: { width: w - 60 } })
      .setOrigin(0.5)
      .setAlpha(0);
    card.add([pill, subline]);

    // The card pops in.
    card.setScale(0.6).setAlpha(0);
    scene.tweens.add({ targets: card, scale: 1, alpha: 1, duration: 360, ease: 'Back.Out' });

    // The floor counts up; passing the old best on a new best turns it gold.
    const counter = { v: 0 };
    let gold = false;
    scene.tweens.add({
      targets: counter,
      v: info.platform,
      delay: 220,
      duration: countMs,
      ease: 'Cubic.Out',
      onUpdate: () => {
        const v = Math.round(counter.v);
        number.setText(String(v));
        if (this.celebrate && !gold && best !== null && v > best) {
          gold = true;
          number.setTint(colorOf('#ffd34d'));
          scene.tweens.add({ targets: number, scale: 1.12, duration: 90, yoyo: true });
        }
      },
      onComplete: () => {
        number.setText(String(info.platform));
        scene.tweens.add({ targets: number, scale: 1.18, duration: 110, yoyo: true, ease: 'Quad.Out' });
        scene.tweens.add({ targets: time, alpha: 1, y: { from: 92, to: 70 }, duration: 260, ease: 'Quad.Out' });
        scene.tweens.add({ targets: [pill, subline], alpha: 1, duration: 260, delay: 120 });
        scene.tweens.add({ targets: pill, scale: 1.06, duration: 620, delay: 400, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
        if (this.celebrate) this.celebrateBest(card, rays, headline);
      },
    });

    scene.events.on(Phaser.Scenes.Events.UPDATE, this.onUpdate);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
    this.layout(scene.scale.width, scene.scale.height);
  }

  // The new best's moment: the ribbon stamps on with a jolt, confetti and treats burst
  // from it, and the rays open behind the card.
  private celebrateBest(card: Phaser.GameObjects.Container, rays: Phaser.GameObjects.Graphics | null, headline: Phaser.GameObjects.BitmapText): void {
    const { scene } = this;
    const cfg = RUN.gameOver;
    const y = headline.y;
    const ribbon = scene.add.container(0, y);
    const g = scene.add.graphics();
    // Swallow tails behind, the band in front.
    g.fillStyle(cfg.colors.ribbonTail, 1);
    g.fillTriangle(-250, -30, -190, -30, -190, 30).fillTriangle(-250, 30, -190, 30, -220, 0);
    g.fillTriangle(250, -30, 190, -30, 190, 30).fillTriangle(250, 30, 190, 30, 220, 0);
    g.fillStyle(cfg.colors.ribbon, 1).fillRoundedRect(-200, -40, 400, 80, 22);
    g.lineStyle(5, 0xfff6e6, 1).strokeRoundedRect(-200, -40, 400, 80, 22);
    ribbon.add([g, hudText(scene, RUN.copy.newBest, 56, '#ffffff').setOrigin(0.5)]);
    ribbon.setScale(2.4).setAlpha(0).setAngle(-12);
    card.add(ribbon);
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
      },
    });
    if (rays) {
      scene.tweens.add({ targets: rays, scale: 1, duration: 600, ease: 'Back.Out' });
      scene.tweens.add({ targets: rays, angle: 360, duration: cfg.rays.turnMs, repeat: -1 });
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
    // cover NEW BEST!.
    const t = cfg.treats;
    const top = -cfg.card.height / 2 + 30;
    for (let i = 0; i < t.count; i++) {
      const art = this.info.treat;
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

  // The particles fly on (the run is over, so the scene's own update does nothing).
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

  layout(width: number, height: number): void {
    // Shrunk to fit a short or narrow screen, centred a little high (the pet stands on top).
    const s = Math.min(1, (width - 40) / RUN.gameOver.card.width, (height - 160) / (RUN.gameOver.card.height + 140));
    this.root.setScale(s).setPosition(width / 2, height * 0.5 + 30 * s);
  }

  destroy(): void {
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.onUpdate);
    this.particles.length = 0;
    if (this.root.active) this.root.destroy();
  }
}
