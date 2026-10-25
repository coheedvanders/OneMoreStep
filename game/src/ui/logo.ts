import Phaser from 'phaser';
import { OPENING } from '../config/openingConfig';
import { GAME, textureKey } from '../content/content';

// The game logo (content/game.json opening.home.logo), cut to its visible box and
// downscaled once to `oversample` × its widest on-screen size with high-quality
// smoothing. This keeps
// it crisp (a 2.8× straight downscale by the GPU would shimmer) and frees the
// 2752 × 1536 source from GPU memory. Transparency and aspect ratio are kept.
export const LOGO_DISPLAY_KEY = 'logo-display';

// Widest the logo is ever drawn, in game pixels: the portrait-equivalent width is
// at most the logical width plus a margin for wide windows.
const MAX_DISPLAY_WIDTH = 720;

export function prepareLogo(scene: Phaser.Scene): string {
  if (scene.textures.exists(LOGO_DISPLAY_KEY)) return LOGO_DISPLAY_KEY;
  const { widthOfScreen, oversample } = OPENING.home.logo;
  const { image, visibleBox } = GAME.opening.home.logo;
  const [x0, y0, x1, y1] = visibleBox;
  const sourceKey = textureKey(image);
  const source = scene.textures.get(sourceKey).getSourceImage() as HTMLImageElement;
  const pad = 4; // keep the soft outer edge
  const sx = Math.max(0, x0 - pad);
  const sy = Math.max(0, y0 - pad);
  const sw = Math.min(source.width, x1 + pad) - sx;
  const sh = Math.min(source.height, y1 + pad) - sy;
  const scale = Math.min(1, (MAX_DISPLAY_WIDTH * widthOfScreen * oversample) / sw);
  const canvas = scene.textures.createCanvas(LOGO_DISPLAY_KEY, Math.round(sw * scale), Math.round(sh * scale));
  if (!canvas) throw new Error(`Could not create canvas texture ${LOGO_DISPLAY_KEY}`);
  const ctx = canvas.getContext();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  canvas.refresh();
  scene.textures.remove(sourceKey);
  return LOGO_DISPLAY_KEY;
}
