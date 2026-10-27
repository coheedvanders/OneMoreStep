import Phaser from 'phaser';
import { makeOneWay, MUSHROOM, ONE_WAY } from '../config/platformConfig';
import { currentWorld, textureKey } from '../content/content';
import type { Pet } from '../entities/Pet';
import { restsOn } from './contact';

// The world's mushroom art (world.json platforms.bouncy; measured, see
// ASSET_INVENTORY.md). For The Sprout Trail: six frames in one row, all standing on
// y 971; frame 1 = rest, 4 = maximum squash, 6 ≈ rest. The cap is a dome (apex 559,
// rim 646 at rest); collision uses a flat top between the two (collisionTop), fixed
// while the art squashes, so landing stays predictable.
const art = () => currentWorld().platforms.bouncy;

// For level tools: solid height and body width as fractions of the cap width.
export function mushroomShape(): { heightPerCap: number; bodyOfCap: number } {
  const ART = art();
  return { heightPerCap: (ART.base - ART.collisionTop) / (ART.frames[0][2] - ART.frames[0][0]), bodyOfCap: ART.bodyWidthOfCap };
}

// Bouncy mushrooms only appear on top of standard or moving platforms (Confirmed,
// 2026-10-21); the room data names the host instead of a free position.
export interface MushroomPlacement {
  on: { kind: 'ledge' | 'mover'; index: number };
  // Position along the host's walkable surface: 0 = left end, 1 = right end.
  at?: number;
}

// Bouncy mushroom: a valid top landing launches the pet straight up, once per
// landing, and plays the squash-and-rebound frames. The animation never applies
// the impulse. Jump-through since 2026-10-22 (only its top collides). Sized and
// placed by its host; setBase()
// moves it along with a moving host.
export class BouncyMushroom {
  readonly zone: Phaser.GameObjects.Zone;
  private readonly sprite: Phaser.GameObjects.Sprite;
  private readonly body: Phaser.Physics.Arcade.StaticBody;
  private readonly height: number; // base to collision top
  private readonly halfWidth: number;
  private top = 0;
  private left = 0;
  private right = 0;
  private cooldownUntil = 0;
  private readonly animKey: string;

  constructor(scene: Phaser.Scene, centerX: number, baseY: number, capWidth: number) {
    const ART = art();
    const texture = scene.textures.get(textureKey(ART.image));
    const ANIM_KEY = (this.animKey = `${texture.key}:bounce`);
    ART.frames.forEach(([x0, y0, x1, y1], i) => {
      if (!texture.has(`mushroom-${i + 1}`)) texture.add(`mushroom-${i + 1}`, 0, x0, y0, x1 - x0, y1 - y0);
    });
    if (!scene.anims.exists(ANIM_KEY)) {
      scene.anims.create({
        key: ANIM_KEY,
        frames: ART.frames.map((_, i) => ({ key: texture.key, frame: `mushroom-${i + 1}` })),
        frameRate: MUSHROOM.frameRate,
        repeat: 0,
      });
    }

    const [x0, , x1] = ART.frames[0];
    const scale = capWidth / (x1 - x0);
    // Every frame stands on the same line, so a bottom-centre origin keeps the stem still.
    this.sprite = scene.add.sprite(centerX, baseY, texture.key, 'mushroom-1').setOrigin(0.5, 1).setScale(scale).setDepth(2);

    this.height = (ART.base - ART.collisionTop) * scale;
    this.halfWidth = (capWidth * ART.bodyWidthOfCap) / 2;
    this.zone = scene.add.zone(centerX, baseY - this.height / 2, this.halfWidth * 2, this.height);
    scene.physics.add.existing(this.zone, true);
    this.body = this.zone.body as Phaser.Physics.Arcade.StaticBody;
    if (ONE_WAY.mushroom) makeOneWay(this.body);
    this.setBase(centerX, baseY);
  }

  // Stand the mushroom at (centerX, baseY); called every frame on a moving host.
  // `withSprite` false moves only its body (the collapse wave moves the art itself).
  setBase(centerX: number, baseY: number, withSprite = true): void {
    if (withSprite) this.sprite.setPosition(centerX, baseY);
    this.top = baseY - this.height;
    this.left = centerX - this.halfWidth;
    this.right = centerX + this.halfWidth;
    this.zone.setPosition(centerX, baseY - this.height / 2);
    this.body.updateFromGameObject();
  }

  // The top the pet lands on before launching.
  get surface(): { left: number; right: number; top: number } {
    return { left: this.left, right: this.right, top: this.top };
  }

  // What a collapse moves (the collapse wave, ClimbStream).
  get visuals(): Phaser.GameObjects.Sprite[] {
    return [this.sprite];
  }

  destroy(): void {
    this.sprite.destroy();
    this.zone.destroy();
  }

  // Call after the physics step, before pet.move.
  update(pet: Pet, now: number): void {
    if (now < this.cooldownUntil) return;
    if (!pet.body.blocked.down || !restsOn(pet, this.left, this.right, this.top)) return;
    pet.bounceUp(MUSHROOM.launchVelocity);
    this.sprite.play(this.animKey);
    this.cooldownUntil = now + MUSHROOM.cooldownMs;
  }
}
