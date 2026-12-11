import type Phaser from 'phaser';
import { TEXTURE_BUDGET } from '../config/textureConfig';
import { currentWorld, loadImage } from '../content/content';
import type { WorldContent } from '../../../shared/src/content/schema';

// Queue the world's platform images (world.json platforms) for loading (call in preload).
// The store stall is loaded by StoreStall (only the run needs it).
export function loadPlatformArt(scene: Phaser.Scene, world: WorldContent = currentWorld()): void {
  // The shop's sheet is cropped (baked), so it keeps its full size; the wall pusher is loaded elsewhere.
  for (const [kind, art] of Object.entries(world.platforms)) if (kind !== 'store') loadImage(scene, art.image, TEXTURE_BUDGET.platform);
}
