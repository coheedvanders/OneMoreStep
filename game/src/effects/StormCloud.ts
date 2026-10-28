import Phaser from 'phaser';
import { STORM_CLOUD } from '../config/platformConfig';
import { RUN } from '../config/runConfig';
import { currentWorld, loadImage, textureKey } from '../content/content';
import type { TrapKind } from '../../../shared/src/levels/storm';
import { bakeFrames, type BakedFrames } from '../ui/bakeFrames';
import { ensureHudFont, hudText } from '../ui/hudFont';

// The storm cloud and its trap, drawn (owner, 2026-10-24; high-floor progression, phase
// C). Visual only: when it comes, what it targets and what a trap does are the
// scene's and levels/storm.ts's. The cloud's poses come from the world's storm sheet
// (world.json `storm`), baked small once per world: `charge` loops while it warns over
// its platform, with rain falling from it onto the platform it marks; `strike` plays
// once, then it fades. The trap crackles on the platform
// in its kind's colour, with a label (HUD font, so no texture uploads while it shows).

export interface StormCloudArt extends BakedFrames {
  chargeAnim: string;
  strikeAnim: string;
}

function bakedKey(): string {
  return `storm-cloud:${currentWorld().id}`;
}

// Queue the storm sheet (call in preload). Nothing for a world without a storm.
export function loadStormCloud(scene: Phaser.Scene): void {
  const storm = currentWorld().storm;
  if (storm && !scene.textures.exists(bakedKey())) loadImage(scene, storm.image);
}

// Bake the cloud's poses and register its animations (once per world). Null for a world
// without a storm, or if its sheet failed to load: the run then has no storm cloud.
export function prepareStormCloud(scene: Phaser.Scene): StormCloudArt | null {
  const storm = currentWorld().storm;
  if (!storm) return null;
  const key = bakedKey();
  if (!scene.textures.exists(key) && !scene.textures.exists(textureKey(storm.image))) return null;
  const baked = bakeFrames(scene, textureKey(storm.image), storm.frames, key, STORM_CLOUD.bakeHeight, true);
  const chargeAnim = `${key}:charge`;
  const strikeAnim = `${key}:strike`;
  const frames = (list: number[]) => list.map((n) => ({ key, frame: baked.frames[n - 1] }));
  if (!scene.anims.exists(chargeAnim)) scene.anims.create({ key: chargeAnim, frames: frames(storm.charge), frameRate: storm.fps, repeat: -1 });
  if (!scene.anims.exists(strikeAnim)) scene.anims.create({ key: strikeAnim, frames: frames(storm.strike), frameRate: storm.fps, repeat: 0 });
  return { ...baked, chargeAnim, strikeAnim };
}

interface Fade {
  from: number;
  to: number;
  t: number;
  ms: number;
}

export class StormCloud {
  private readonly cloud: Phaser.GameObjects.Sprite;
  private readonly crackle: Phaser.GameObjects.Graphics;
  private readonly rain: Phaser.GameObjects.Graphics;
  // The platform marked while the cloud gathers (rain falls onto it), and the rain's clock.
  private marked: { left: number; right: number; top: number } | null = null;
  private rainMs = 0;
  private readonly label: Phaser.GameObjects.BitmapText;
  private readonly art: StormCloudArt;
  private fade: Fade | null = null;
  private trap: { kind: TrapKind; left: number; right: number; top: number } | null = null;
  private crackleLeft = 0;

  constructor(scene: Phaser.Scene, art: StormCloudArt) {
    const C = STORM_CLOUD;
    this.art = art;
    this.cloud = scene.add.sprite(0, 0, art.key, art.frames[0]).setScale(C.width / art.width).setDepth(C.depth).setAlpha(0).setVisible(false);
    // After the strike the cloud drifts away.
    this.cloud.on(Phaser.Animations.Events.ANIMATION_COMPLETE_KEY + art.strikeAnim, () => this.fadeTo(0, C.fadeOutMs));
    // On the platform: above its art, behind the pet.
    this.crackle = scene.add.graphics().setDepth(2.5);
    this.rain = scene.add.graphics().setDepth(2.6);
    ensureHudFont(scene);
    this.label = hudText(scene, '', C.labelSize).setOrigin(0.5, 1).setDepth(C.depth).setVisible(false);
  }

  // A small cloud waiting by its platform (a placed danger, owner 2026-10-28) until its
  // trigger fires; then the big one gathers over the platform (warn).
  idle(x: number, y: number, width: number): Phaser.GameObjects.Sprite {
    const sprite = this.cloud.scene.add.sprite(x, y, this.art.key, this.art.frames[0]).setScale(width / this.art.width).setDepth(STORM_CLOUD.depth).setAlpha(0.92);
    this.cloud.scene.tweens.add({ targets: sprite, y: y - 6, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    return sprite;
  }

  // The cloud appears over a platform (its centre x and top, world coordinates).
  warn(surface: { left: number; right: number; top: number }): void {
    this.marked = surface;
    this.rainMs = 0;
    this.cloud.setPosition((surface.left + surface.right) / 2, surface.top - STORM_CLOUD.hoverPx).setVisible(true).setAlpha(0).play(this.art.chargeAnim);
    this.fadeTo(1, STORM_CLOUD.fadeInMs);
  }

  // It strikes: the trap is set on the platform under it.
  strike(kind: TrapKind, surface: { left: number; right: number; top: number }): void {
    this.marked = null;
    this.rain.clear();
    this.cloud.play(this.art.strikeAnim);
    this.trap = { kind, ...surface };
    this.crackleLeft = 0;
    this.label
      .setText(RUN.copy.storm[kind])
      .setTint(STORM_CLOUD.crackle[kind])
      .setPosition((surface.left + surface.right) / 2, surface.top - 18)
      .setVisible(true);
  }

  // The trap wore off or was sprung.
  clearTrap(): void {
    this.trap = null;
    this.crackle.clear();
    this.label.setVisible(false);
  }

  // Everything away at once (the target went, or the run was rebuilt).
  clear(): void {
    this.marked = null;
    this.rain.clear();
    this.clearTrap();
    this.fade = null;
    this.cloud.stop().setAlpha(0).setVisible(false);
  }

  update(dtMs: number): void {
    const f = this.fade;
    if (f) {
      f.t = Math.min(f.ms, f.t + dtMs);
      this.cloud.setAlpha(f.from + (f.to - f.from) * (f.ms > 0 ? f.t / f.ms : 1));
      if (f.t >= f.ms) {
        this.fade = null;
        if (f.to <= 0) this.cloud.stop().setVisible(false);
      }
    }
    if (this.marked) {
      this.rainMs += dtMs;
      this.drawRain(this.marked);
    }
    if (this.trap) {
      this.crackleLeft -= dtMs;
      if (this.crackleLeft <= 0) {
        this.crackleLeft = STORM_CLOUD.crackleMs;
        this.drawCrackle();
      }
    }
  }

  private fadeTo(to: number, ms: number): void {
    this.fade = { from: this.cloud.alpha, to, t: 0, ms };
  }

  // Rain streaks falling from the cloud's underside onto the marked platform, so it is
  // plain which platform the cloud is over.
  private drawRain(surface: { left: number; right: number; top: number }): void {
    const g = this.rain;
    const R = STORM_CLOUD.rain;
    const from = this.cloud.y + this.cloud.displayHeight * R.fromOfCloud;
    const span = Math.max(1, surface.top - from);
    g.clear();
    g.lineStyle(R.width, R.color, R.alpha * this.cloud.alpha);
    for (let i = 0; i < R.streaks; i++) {
      const x = surface.left + ((i + 0.5) / R.streaks) * (surface.right - surface.left);
      const y = from + ((this.rainMs * R.speed) / 1000 + (i * 0.37 % 1) * span) % span;
      g.lineBetween(x - 3, y, x, Math.min(surface.top, y + R.length));
    }
  }

  // A few short zigzag sparks dancing along the platform's top, redrawn now and then.
  private drawCrackle(): void {
    const trap = this.trap!;
    const g = this.crackle;
    const color = STORM_CLOUD.crackle[trap.kind];
    g.clear();
    for (let i = 0; i < STORM_CLOUD.crackleBolts; i++) {
      const len = 40 + Math.random() * 40;
      const x0 = trap.left + Math.random() * Math.max(1, trap.right - trap.left - len);
      const points: [number, number][] = [];
      for (let k = 0; k <= 5; k++) points.push([x0 + (len * k) / 5, trap.top - 4 - Math.random() * 16]);
      for (const [width, alpha] of [[10, 0.3], [4, 0.95]] as const) {
        g.lineStyle(width, color, alpha);
        g.beginPath();
        g.moveTo(points[0][0], points[0][1]);
        for (const [x, y] of points.slice(1)) g.lineTo(x, y);
        g.strokePath();
      }
    }
  }
}
