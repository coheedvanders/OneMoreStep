import Phaser from 'phaser';
import { STORE_STALL } from '../config/platformConfig';
import { currentWorld, loadImage, textureKey } from '../content/content';
import { bakeFrames, type BakedFrames } from '../ui/bakeFrames';

// The shop stall on a store platform (owner, 2026-10-23). Visual only: the platform
// under it is an ordinary standard platform (body, landing, one-way), and whether the
// store can be opened is game logic in the scene, not the art. The stall's frames are
// cut from the world's store sheet (world.json platforms.store: the sheet is one long
// platform with six stalls on it, so only the stalls are cut, ASSET_INVENTORY.md) and
// baked small once per world. It opens (frames `open`, holding the last) while the pet
// stands on the platform, and closes (`close`) when it leaves.

export interface StallArt extends BakedFrames {
  openAnim: string;
  closeAnim: string;
  originY: number; // the stall's floor (the sheet's grass line) within a frame
}

function bakedKey(): string {
  return `store-stall:${currentWorld().id}`;
}

// Queue the store sheet (call in preload). Nothing to load for a world without a store.
export function loadStoreStall(scene: Phaser.Scene): void {
  const world = currentWorld();
  if (world.platforms.store && world.store && !scene.textures.exists(bakedKey())) loadImage(scene, world.platforms.store.image);
}

// Bake the stall frames and register its animations (once per world). Null for a
// world without a store: its store platforms are plain platforms.
export function prepareStoreStall(scene: Phaser.Scene): StallArt | null {
  const world = currentWorld();
  const art = world.platforms.store;
  if (!art || !world.store) return null;
  const key = bakedKey();
  const baked = bakeFrames(scene, textureKey(art.image), art.frames, key, STORE_STALL.bakeHeight, true);
  const openAnim = `${key}:open`;
  const closeAnim = `${key}:close`;
  const frames = (list: number[]) => list.map((n) => ({ key, frame: baked.frames[n - 1] }));
  if (!scene.anims.exists(openAnim)) scene.anims.create({ key: openAnim, frames: frames(art.open), frameRate: art.fps, repeat: 0 });
  if (!scene.anims.exists(closeAnim)) scene.anims.create({ key: closeAnim, frames: frames(art.close), frameRate: art.fps, repeat: 0 });
  // Every frame box shares its top and bottom, so the floor sits at the same place in each.
  const box = art.frames[0];
  return { ...baked, openAnim, closeAnim, originY: (art.base - box[1]) / (box[3] - box[1]) };
}

export class StoreStall {
  private readonly sprite: Phaser.GameObjects.Sprite;
  private open = false;

  constructor(
    scene: Phaser.Scene,
    private readonly art: StallArt,
    centerX: number,
    topY: number,
    surfaceWidth: number,
  ) {
    const width = Phaser.Math.Clamp(surfaceWidth * STORE_STALL.widthOfSurface, STORE_STALL.minWidth, STORE_STALL.maxWidth);
    this.sprite = scene.add
      .sprite(centerX, topY, art.key, art.frames[0])
      .setOrigin(0.5, art.originY)
      .setScale(width / art.width)
      .setDepth(STORE_STALL.depth);
  }

  // Open while the pet stands on the platform, close when it leaves.
  setOpen(on: boolean): void {
    if (on === this.open) return;
    this.open = on;
    this.sprite.play(on ? this.art.openAnim : this.art.closeAnim);
  }

  // What a collapse moves (the collapse wave, ClimbStream).
  get visuals(): Phaser.GameObjects.Sprite[] {
    return [this.sprite];
  }

  destroy(): void {
    this.sprite.destroy();
  }
}
