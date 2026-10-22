import Phaser from 'phaser';
import { TEXTURE_KEYS } from '../assets';
import { makeOneWay, MUSHROOM, ONE_WAY } from '../config/platformConfig';
import type { Pet } from '../entities/Pet';
import { restsOn } from './contact';

// Measured from platform-bouncy.png (ASSET_INVENTORY.md, Bouncy mushroom): six
// frames in one row, all standing on y 971. Frame 1 = rest, 4 = maximum squash,
// 6 ≈ rest. The cap is a dome (apex 559, rim 646 at rest); collision uses a flat
// top between the two, fixed while the art squashes, so landing stays predictable.
const ART = {
  frames: [
    [72, 557, 474, 971],
    [514, 600, 908, 971],
    [944, 666, 1368, 971],
    [1396, 762, 1804, 971],
    [1840, 567, 2240, 971],
    [2278, 556, 2681, 971],
  ],
  base: 971,
  collisionTop: 600,
  bodyWidthOfCap: 0.8,
} as const;
const ANIM_KEY = 'mushroom-bounce';

// For level tools: solid height and body width as fractions of the cap width.
export const MUSHROOM_SHAPE = {
  heightPerCap: (ART.base - ART.collisionTop) / (ART.frames[0][2] - ART.frames[0][0]),
  bodyOfCap: ART.bodyWidthOfCap,
} as const;

// Bouncy mushrooms only appear on top of standard or moving platforms (Confirmed,
// 2026-10-21); the room data names the host instead of a free position.
export interface MushroomPlacement {
  on: { kind: 'ledge' | 'mover'; index: number };
  // Position along the host's walkable surface: 0 = left end, 1 = right end.
  at?: number;
}

// Bouncy mushroom: a valid top landing launches the pet straight up, once per
// landing, and plays the squash-and-rebound frames. The animation never applies
// the impulse. Solid (not jump-through). Sized and placed by its host; setBase()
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

  constructor(scene: Phaser.Scene, centerX: number, baseY: number, capWidth: number) {
    const texture = scene.textures.get(TEXTURE_KEYS.platformBouncy);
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
  setBase(centerX: number, baseY: number): void {
    this.sprite.setPosition(centerX, baseY);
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

  destroy(): void {
    this.sprite.destroy();
    this.zone.destroy();
  }

  // Call after the physics step, before pet.move.
  update(pet: Pet, now: number): void {
    if (now < this.cooldownUntil) return;
    if (!pet.body.blocked.down || !restsOn(pet, this.left, this.right, this.top)) return;
    pet.bounceUp(MUSHROOM.launchVelocity);
    this.sprite.play(ANIM_KEY);
    this.cooldownUntil = now + MUSHROOM.cooldownMs;
  }
}
