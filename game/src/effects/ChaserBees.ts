import Phaser from 'phaser';
import { CHASER } from '../config/platformConfig';
import { currentWorld, loadImage, textureKey } from '../content/content';
import { bakeFrames, type BakedFrames } from '../ui/bakeFrames';

// The chaser bees (owner, 2026-10-26; levels/chaser.ts decides when one comes): a bee
// flies in from the left or right side of the view at the pet's height and homes in on
// it, turning at CHASER.turnPerSecond at its floor's speed. Reaching the pet it stings
// once (the scene freezes the pet and takes mana) and flies off; it also gives up after
// a while. A chasing bee that leaves the screen is outrun (the scene rewards it). The art is the world's chaser sheet (world.json `chaser`), baked small once;
// it faces right, so it is mirrored when flying left. No physics body.

interface Bee {
  sprite: Phaser.GameObjects.Sprite;
  x: number;
  y: number;
  angle: number; // heading, radians
  speed: number;
  age: number;
  fleeing: boolean;
  seen: boolean; // has been on screen while chasing
}

function bakedKey(): string {
  return `chaser:${currentWorld().id}`;
}

// Queue the world's chaser sheet (call in preload). Nothing for a world without one.
export function loadChaserArt(scene: Phaser.Scene): void {
  const chaser = currentWorld().chaser;
  if (chaser && !scene.textures.exists(bakedKey())) loadImage(scene, chaser.image);
}

export class ChaserBees {
  private readonly bees: Bee[] = [];
  private readonly art: BakedFrames | null;
  private readonly anim: string;

  constructor(private readonly scene: Phaser.Scene) {
    const chaser = currentWorld().chaser;
    const key = bakedKey();
    this.anim = `${key}-fly`;
    this.art = null;
    if (!chaser || (!scene.textures.exists(key) && !scene.textures.exists(textureKey(chaser.image)))) return;
    this.art = bakeFrames(scene, textureKey(chaser.image), chaser.frames, key, CHASER.bakeHeight, true);
    if (!scene.anims.exists(this.anim)) scene.anims.create({ key: this.anim, frames: this.art.frames.map((frame) => ({ key, frame })), frameRate: chaser.fps, repeat: -1 });
  }

  get available(): boolean {
    return this.art !== null;
  }

  get live(): number {
    return this.bees.filter((b) => !b.fleeing).length;
  }

  // A new bee at a side of the view, level with the pet, flying at `speed`.
  spawn(view: Phaser.Geom.Rectangle, petX: number, petY: number, speed: number): void {
    if (!this.art) return;
    const fromLeft = petX > view.centerX;
    const x = fromLeft ? view.left - 40 : view.right + 40;
    const y = Phaser.Math.Clamp(petY + Phaser.Math.Between(-160, 80), view.top + 60, view.bottom - 60);
    const sprite = this.scene.add.sprite(x, y, this.art.key, this.art.frames[0]).setDepth(CHASER.depth).setScale(CHASER.width / this.art.width);
    sprite.play(this.anim);
    this.bees.push({ sprite, x, y, angle: fromLeft ? 0 : Math.PI, speed, age: 0, fleeing: false, seen: false });
  }

  // A bee waiting by its platform (a placed danger, owner 2026-10-28): it hovers there,
  // facing the middle of the world, until its trigger fires. Null without the art.
  idle(x: number, y: number): Phaser.GameObjects.Sprite | null {
    if (!this.art) return null;
    const sprite = this.scene.add.sprite(x, y, this.art.key, this.art.frames[0]).setDepth(CHASER.depth).setScale(CHASER.width / this.art.width).setFlipX(x > 360);
    sprite.play(this.anim);
    this.scene.tweens.add({ targets: sprite, y: y - 8, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    return sprite;
  }

  // A bee leaving where it waited and chasing the pet at `speed` (its trigger fired).
  spawnAt(x: number, y: number, petX: number, speed: number): void {
    if (!this.art) return;
    const sprite = this.scene.add.sprite(x, y, this.art.key, this.art.frames[0]).setDepth(CHASER.depth).setScale(CHASER.width / this.art.width);
    sprite.play(this.anim);
    this.bees.push({ sprite, x, y, angle: petX >= x ? 0 : Math.PI, speed, age: 0, fleeing: false, seen: false });
  }

  // Run time passing; returns how many bees reached the pet this frame (they sting) and
  // how many were outrun: still chasing, seen on screen, and now wholly off it (owner,
  // 2026-10-30: "when the chasers are no longer visible in the screen"); those go at once.
  update(dtMs: number, body: Phaser.Physics.Arcade.Body, view: Phaser.Geom.Rectangle, canSting: boolean): { stings: number; outrun: number } {
    const dt = dtMs / 1000;
    let stings = 0;
    let outrun = 0;
    const half = CHASER.width / 2;
    for (let i = this.bees.length - 1; i >= 0; i--) {
      const b = this.bees[i];
      b.age += dtMs;
      if (!b.fleeing) {
        // Turn toward the pet, a little at a time.
        const want = Math.atan2(body.center.y - b.y, body.center.x - b.x);
        let d = want - b.angle;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        b.angle += Phaser.Math.Clamp(d, -CHASER.turnPerSecond * dt, CHASER.turnPerSecond * dt);
        if (b.age > CHASER.lifeMs) b.fleeing = true;
      }
      const speed = b.fleeing ? CHASER.fleeSpeed : b.speed;
      b.x += Math.cos(b.angle) * speed * dt;
      b.y += Math.sin(b.angle) * speed * dt;
      b.sprite.setPosition(b.x, b.y).setFlipX(Math.cos(b.angle) < 0);
      if (!b.fleeing && canSting) {
        const nx = Phaser.Math.Clamp(b.x, body.left, body.right);
        const ny = Phaser.Math.Clamp(b.y, body.top, body.bottom);
        if (Math.hypot(b.x - nx, b.y - ny) <= CHASER.hitRadius) {
          stings++;
          b.fleeing = true;
          b.angle = -Math.PI / 2 + (b.x < body.center.x ? -0.6 : 0.6); // off and up
        }
      }
      const onScreen = b.x + half > view.left && b.x - half < view.right && b.y + half > view.top && b.y - half < view.bottom;
      if (!b.fleeing && onScreen) b.seen = true;
      if (!b.fleeing && b.seen && !onScreen) {
        outrun++;
        b.sprite.destroy();
        this.bees.splice(i, 1);
        continue;
      }
      const out = b.x < view.left - 200 || b.x > view.right + 200 || b.y < view.top - 300 || b.y > view.bottom + 300;
      if (b.fleeing && out) {
        b.sprite.destroy();
        this.bees.splice(i, 1);
      }
    }
    return { stings, outrun };
  }
}
