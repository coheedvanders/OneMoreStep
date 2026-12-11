import type Phaser from 'phaser';
import { textureShrinkOn } from '../config/textureConfig';
export { sourceScale } from './sourceScale';

// A smaller copy of a big sheet (tools/ios_assets.py shrink) has just loaded as `key`: tell the
// texture its original size, so every frame box, scale and UV stays in the original pixels and
// only the picture is coarser. Code that crops the sheet with drawImage multiplies its boxes by
// sourceScale (ui/sourceScale.ts). If this fails the picture would draw too large, so it never
// leaves the texture half-changed.
export function restoreSizeWhenLoaded(scene: Phaser.Scene, key: string, width: number, height: number): void {
  if (!textureShrinkOn()) return;
  // Phaser's per-file event (Phaser.Loader.Events.FILE_KEY_COMPLETE + type + '-' + key).
  scene.load.once(`filecomplete-image-${key}`, () => {
    try {
      const texture = scene.textures.get(key);
      const source = texture.source[0];
      source.width = width;
      source.height = height;
      (texture.frames as Record<string, Phaser.Textures.Frame | undefined>)['__BASE']?.setSize(width, height, 0, 0);
    } catch (error) {
      console.warn(`Could not restore the size of texture "${key}"`, error);
    }
  });
}
