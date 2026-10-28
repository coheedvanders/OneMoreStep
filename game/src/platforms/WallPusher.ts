import Phaser from 'phaser';
import { PLACEMENT } from '../../../shared/src/config/placementConfig';
import { PUSHER } from '../config/platformConfig';
import { currentWorld, loadImage, textureKey } from '../content/content';
import type { Pet } from '../entities/Pet';
import { WORLD_WIDTH, type ClimbPusher } from '../../../shared/src/levels/climb';
import { pusherExtension, pusherZone } from '../../../shared/src/levels/pushers';
import { bakeFrames, type BakedFrames } from '../ui/bakeFrames';

// A wall pusher in the run (owner, 2026-10-24; high-floor progression, phase D): the
// arm slides out of its base at the screen's edge across a platform and back
// (levels/pushers.ts gives how far out it is), and while the pet touches its sweep it
// is pushed away from the wall. It has no physics body, so it can't be stood on. The
// arm is the world's pusher art (world.json `pusher.arm`, facing right, mirrored from
// the right wall), baked small once per world; the base is the world's art if it has
// some (`pusher.base`), otherwise a stand-in drawn in code (ASSET_INVENTORY 19).

export interface PusherArt {
  arm: BakedFrames;
  base: BakedFrames | null;
}

function bakedKey(part: string): string {
  return `pusher-${part}:${currentWorld().id}`;
}

// Queue the pusher art (call in preload). Nothing for a world without pushers.
export function loadPusherArt(scene: Phaser.Scene): void {
  const art = currentWorld().pusher;
  if (!art) return;
  if (!scene.textures.exists(bakedKey('arm'))) loadImage(scene, art.arm.image);
  if (art.base && !scene.textures.exists(bakedKey('base'))) loadImage(scene, art.base.image);
}

// Bake the arm (and base) once per world. Null for a world without pushers, or if the
// arm failed to load: the run then has no pushers.
export function preparePusherArt(scene: Phaser.Scene): PusherArt | null {
  const art = currentWorld().pusher;
  if (!art) return null;
  const ready = (image: string, key: string) => scene.textures.exists(key) || scene.textures.exists(textureKey(image));
  if (!ready(art.arm.image, bakedKey('arm'))) return null;
  const arm = bakeFrames(scene, textureKey(art.arm.image), [art.arm.box], bakedKey('arm'), PUSHER.bakeHeight, art.base?.image !== art.arm.image);
  const base = art.base && ready(art.base.image, bakedKey('base')) ? bakeFrames(scene, textureKey(art.base.image), [art.base.box], bakedKey('base'), PUSHER.bakeHeight, true) : null;
  return { arm, base };
}

export class WallPusher {
  private readonly arm: Phaser.GameObjects.Image;
  private readonly base: Phaser.GameObjects.Image | Phaser.GameObjects.Graphics;
  private readonly pusher: ClimbPusher;
  private readonly baseY: number;

  constructor(scene: Phaser.Scene, art: PusherArt, pusher: ClimbPusher, baseY: number) {
    this.pusher = pusher;
    this.baseY = baseY;
    const band = PLACEMENT.rules.pushers.halfBand * 2;
    const y = baseY - pusher.h;
    const left = pusher.side < 0;
    // The arm's head tip is its moving end: the image's right edge (left wall), or its
    // left edge once mirrored (right wall).
    this.arm = scene.add
      .image(0, y, art.arm.key, art.arm.frames[0])
      .setScale(band / art.arm.height)
      .setOrigin(left ? 1 : 0, 0.5)
      .setFlipX(!left)
      .setDepth(PUSHER.depth)
      .setVisible(false);
    const b = PUSHER.base;
    const baseHeight = band + b.extraHeight;
    if (art.base) {
      this.base = scene.add
        .image(left ? 0 : WORLD_WIDTH, y, art.base.key, art.base.frames[0])
        .setScale(baseHeight / art.base.height)
        .setOrigin(left ? 0 : 1, 0.5)
        .setFlipX(!left)
        .setDepth(PUSHER.depth + 0.1);
    } else {
      // Stand-in: a stone block on the wall with a dark socket the arm slides out of.
      const g = scene.add.graphics().setDepth(PUSHER.depth + 0.1);
      const x0 = left ? -b.radius : WORLD_WIDTH - b.width;
      const w = b.width + b.radius;
      g.fillStyle(b.fill, 1).fillRoundedRect(x0, y - baseHeight / 2, w, baseHeight, b.radius);
      g.lineStyle(4, b.edge, 1).strokeRoundedRect(x0, y - baseHeight / 2, w, baseHeight, b.radius);
      const socketW = 14;
      g.fillStyle(b.socket, 1).fillRect(left ? b.width - socketW : WORLD_WIDTH - b.width, y - band * 0.3, socketW, band * 0.6);
      this.base = g;
    }
  }

  // A placed pusher (owner, 2026-10-28) waits in the wall until its trigger fires, then
  // its arm comes out at once and keeps repeating (wait, out, hold, back).
  private startedAt: number | null = null;

  start(clockMs: number): void {
    if (this.startedAt !== null) return;
    this.startedAt = clockMs;
    this.pusher.offsetMs = this.pusher.waitMs - clockMs;
  }

  get started(): boolean {
    return this.startedAt !== null;
  }

  // `clockMs`: the run's time (it pauses with the run). Moves the arm, and pushes the
  // pet away from the wall while it touches the arm's sweep.
  update(clockMs: number, pet: Pet): void {
    const p = this.pusher;
    if (this.startedAt === null) {
      this.arm.setVisible(false);
      return;
    }
    const ext = pusherExtension(clockMs, p, PUSHER);
    const tip = ext * p.reach;
    this.arm.setVisible(ext > 0).setX(p.side < 0 ? tip : WORLD_WIDTH - tip);
    if (ext <= 0) return;
    const zone = pusherZone(p, ext, PLACEMENT.rules.pushers.halfBand);
    const b = pet.body;
    const bottomH = this.baseY - b.bottom;
    const topH = this.baseY - b.top;
    if (b.right > zone.left && b.left < zone.right && bottomH < zone.topH && topH > zone.bottomH) pet.shove(p.side < 0 ? 1 : -1, PUSHER.pushSpeed, PUSHER.lockMs);
  }

  // Heights above the base it spans (for streaming).
  get bottomH(): number {
    return this.pusher.h - PLACEMENT.rules.pushers.halfBand - PUSHER.base.extraHeight;
  }

  get topH(): number {
    return this.pusher.h + PLACEMENT.rules.pushers.halfBand + PUSHER.base.extraHeight;
  }

  destroy(): void {
    this.arm.destroy();
    this.base.destroy();
  }
}
