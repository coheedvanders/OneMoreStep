import type Phaser from 'phaser';
import { textureShrinkOn } from '../config/textureConfig';
export { sourceScale } from './sourceScale';

// Shrink a loaded image texture in place to `factor` of its size (0 < factor < 1), to save
// memory on phones. The texture keeps reporting its original size, and a frame's UVs are
// shares of that size, so every frame box, scale and `getSourceImage` size used for layout
// stays in the original pixels; only the picture is coarser. Do not shrink a texture that code
// crops with `drawImage` from its source (those are baked instead, see ui/bakeFrames.ts).
// Does nothing unless textureShrinkOn() and the game renders with WebGL.
export function shrinkTexture(scene: Phaser.Scene, key: string, factor: number): void {
  try {
    shrink(scene, key, factor);
  } catch (error) {
    // Never stop a load over this: the picture just stays at full size.
    console.warn(`Could not shrink texture "${key}"`, error);
  }
}

function shrink(scene: Phaser.Scene, key: string, factor: number): void {
  const renderer = scene.game.renderer as Phaser.Renderer.WebGL.WebGLRenderer;
  // WebGL only (the canvas renderer would crop the smaller picture by the original boxes).
  if (!textureShrinkOn() || factor >= 1 || !renderer.gl || !scene.textures.exists(key)) return;
  const texture = scene.textures.get(key);
  const source = texture.source[0];
  const image = source.image as HTMLImageElement | HTMLCanvasElement;
  if (!source.glTexture || source.width < 2 || source.height < 2) return;
  const width = Math.max(1, Math.round(source.width * factor));
  const height = Math.max(1, Math.round(source.height * factor));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, width, height);
  const old = source.glTexture;
  const glTexture = renderer.createTextureFromSource(canvas, width, height, source.scaleMode);
  source.glTexture = glTexture;
  source.image = canvas;
  renderer.deleteTexture(old);
}

// Queue-time helper: shrink `key` once its file has loaded.
export function shrinkWhenLoaded(scene: Phaser.Scene, key: string, factor: number): void {
  if (!textureShrinkOn()) return;
  // Phaser's per-file event (Phaser.Loader.Events.FILE_KEY_COMPLETE + type + '-' + key).
  scene.load.once(`filecomplete-image-${key}`, () => shrinkTexture(scene, key, factor));
}
