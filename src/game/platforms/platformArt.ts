import type Phaser from 'phaser';
import { currentWorld, loadImage } from '../content/content';
import type { WorldContent } from '../content/schema';

// Queue the world's platform images (world.json platforms) for loading (call in preload).
export function loadPlatformArt(scene: Phaser.Scene, world: WorldContent = currentWorld()): void {
  for (const art of Object.values(world.platforms)) loadImage(scene, art.image);
}
