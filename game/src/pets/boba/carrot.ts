import Phaser from 'phaser';
import type { CarrotArt } from '../../../../shared/src/content/schema';
import { CARROT } from '../../config/abilityConfig';
import { LOGICAL_WIDTH } from '../../config/gameConfig';
import { loadImage, textureKey } from '../../content/content';
import { makeOneWay } from '../../config/platformConfig';
import { restsOnBody } from '../../platforms/contact';
import { bakeFrames } from '../../ui/bakeFrames';
import type { Perch } from '../skills';

// Boba's carrot (owner, 2026-10-25; CARROT): a carrot that appears under her feet in
// midair, a one-way surface she can stand on for 2 s. It pops in, shakes for the last
// moment, then drops away and fades (not solid any more) and is destroyed. The art is
// her pet.json `skillArt`, baked small once; the collision is a flat top at its measured
// walkable line, made here in game logic. Its clock is run time, so it pauses with the
// run.

const BAKED = 'skill:carrot';
const DEPTH = 4.8; // behind the pet (5), in front of its dust

// On-screen scale of the source art: its walkable stretch is CARROT.surfaceWidth wide.
function scaleOf(art: CarrotArt): number {
  return CARROT.surfaceWidth / (art.surfaceX[1] - art.surfaceX[0]);
}

// Queue the carrot image unless it is baked already (call in preload).
export function loadCarrotArt(scene: Phaser.Scene, art: CarrotArt): void {
  if (!scene.textures.exists(BAKED)) loadImage(scene, art.image);
}

// Bake it at twice its on-screen size and free the 2048 × 2048 source. False if the
// image didn't load (the carrot then can't be placed).
export function prepareCarrotArt(scene: Phaser.Scene, art: CarrotArt): boolean {
  if (scene.textures.exists(BAKED)) return true;
  if (!scene.textures.exists(textureKey(art.image))) return false;
  bakeFrames(scene, textureKey(art.image), [art.box], BAKED, (art.box[3] - art.box[1]) * scaleOf(art) * 2, true);
  return true;
}

export class CarrotPerch implements Perch {
  private readonly sprite: Phaser.GameObjects.Image;
  private readonly zone: Phaser.GameObjects.Zone;
  private readonly collider: Phaser.Physics.Arcade.Collider;
  private readonly left: number;
  private readonly right: number;
  private readonly top: number;
  private readonly baseX: number;
  private readonly baseY: number;
  private readonly scale: number; // the sprite's full size
  private age = 0;

  // Under feet at (x, feetY), its tip the way she faces (the art's tip points right).
  constructor(scene: Phaser.Scene, art: CarrotArt, petCollider: Phaser.GameObjects.Zone, x: number, feetY: number, facing: 1 | -1) {
    const scale = scaleOf(art);
    const half = CARROT.surfaceWidth / 2;
    const cx = Phaser.Math.Clamp(x, half, LOGICAL_WIDTH - half);
    this.left = cx - half;
    this.right = cx + half;
    this.top = feetY;
    // Where the art sits: its walkable stretch centred under her, its walkable line on the top.
    const surfaceMid = (art.surfaceX[0] + art.surfaceX[1]) / 2;
    const boxMid = (art.box[0] + art.box[2]) / 2;
    this.baseX = cx + (boxMid - surfaceMid) * scale * facing;
    this.baseY = feetY + ((art.box[1] + art.box[3]) / 2 - art.walkableTop) * scale;
    this.scale = 0.5; // the art is baked at twice its on-screen size
    this.sprite = scene.add.image(this.baseX, this.baseY, BAKED, '0').setDepth(DEPTH).setFlipX(facing < 0).setScale(this.scale * 0.6);
    this.zone = scene.add.zone(cx, feetY + 6, CARROT.surfaceWidth, 12);
    scene.physics.add.existing(this.zone, true);
    makeOneWay(this.zone.body as Phaser.Physics.Arcade.StaticBody);
    this.collider = scene.physics.add.collider(petCollider, this.zone);
  }

  holds(body: Phaser.Physics.Arcade.Body): boolean {
    return this.solid && restsOnBody(body, this.left, this.right, this.top);
  }

  private get solid(): boolean {
    return this.age < CARROT.lifeMs;
  }

  update(dtMs: number): boolean {
    const wasSolid = this.solid;
    this.age += dtMs;
    const c = CARROT;
    if (wasSolid && !this.solid) {
      // Its time is up: no longer solid; it drops away.
      this.collider.destroy();
      this.zone.destroy();
    }
    if (this.age < c.lifeMs) {
      const pop = Math.min(1, this.age / c.popMs);
      this.sprite.setScale(this.scale * (0.6 + 0.4 * Phaser.Math.Easing.Back.Out(pop)));
      const warn = this.age > c.lifeMs - c.warnMs;
      this.sprite.setPosition(this.baseX + (warn ? Math.sin(this.age * 0.15) * c.shakePx : 0), this.baseY);
      return true;
    }
    const t = (this.age - c.lifeMs) / c.dropMs;
    if (t >= 1) {
      this.sprite.destroy();
      return false;
    }
    this.sprite.setPosition(this.baseX, this.baseY + c.dropPx * t * t).setAlpha(1 - t).setAngle(8 * t * (this.sprite.flipX ? -1 : 1));
    return true;
  }
}
