import Phaser from 'phaser';
import { OPENING } from '../config/openingConfig';

// The HUD font (found in the iPhone playtest, 2026-10-23): numbers and short words that
// change during play (combo, floor, timer, counters, pop-ups, banners) are drawn with a
// bitmap font baked once from the game's bold rounded font and its outline. A Phaser
// Text redraws a canvas and sends it to the GPU on every change, which iPhone Safari
// does slowly enough to stall frames, and swallow taps, at exactly those moments; a
// BitmapText only moves quads over one texture made at startup. Glyphs are white with
// the dark outline, so colour comes from tint (which leaves the outline dark).

export const HUD_FONT = 'hud-font';
// A soft round glow, white, for tinting (the combo number's glow).
export const HUD_GLOW = 'hud-glow';

const GLYPHS = " 0123456789+-!?:.,%/'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const SIZE = 96; // px the glyphs are baked at; BitmapText scales them to each size
const OUTLINE = Math.round(SIZE * 0.18); // the outline's line width, like the Text styles
const ATLAS_WIDTH = 1024;
const GLOW_SIZE = 256;

// Bake the font and the glow (once per game; later calls do nothing).
export function ensureHudFont(scene: Phaser.Scene): void {
  if (!scene.textures.exists(HUD_GLOW)) bakeGlow(scene);
  if (scene.cache.bitmapFont.exists(HUD_FONT)) return;
  const font = `bold ${SIZE}px ${OPENING.text.fontFamily}`;
  const pad = Math.ceil(OUTLINE / 2) + 2;
  const cellH = Math.ceil(SIZE * 1.25) + pad * 2;
  const baseline = pad + Math.round(SIZE * 0.95);
  const measure = document.createElement('canvas').getContext('2d')!;
  measure.font = font;
  // Lay the glyphs out in rows.
  const placed: { ch: string; x: number; y: number; w: number; advance: number }[] = [];
  let x = 0;
  let y = 0;
  for (const ch of GLYPHS) {
    const advance = Math.ceil(measure.measureText(ch).width);
    const w = advance + pad * 2;
    if (x + w > ATLAS_WIDTH) {
      x = 0;
      y += cellH;
    }
    placed.push({ ch, x, y, w, advance });
    x += w;
  }
  const height = y + cellH;
  const texture = scene.textures.createCanvas(HUD_FONT, ATLAS_WIDTH, height);
  if (!texture) return;
  const ctx = texture.getContext();
  ctx.font = font;
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  ctx.lineWidth = OUTLINE;
  ctx.strokeStyle = OPENING.text.promptStroke;
  ctx.fillStyle = '#ffffff';
  const chars: Record<number, unknown> = {};
  for (const g of placed) {
    ctx.strokeText(g.ch, g.x + pad, g.y + baseline);
    ctx.fillText(g.ch, g.x + pad, g.y + baseline);
    const u0 = g.x / ATLAS_WIDTH;
    const v0 = g.y / height;
    const u1 = (g.x + g.w) / ATLAS_WIDTH;
    const v1 = (g.y + cellH) / height;
    chars[g.ch.charCodeAt(0)] = {
      x: g.x,
      y: g.y,
      width: g.w,
      height: cellH,
      centerX: Math.floor(g.w / 2),
      centerY: Math.floor(cellH / 2),
      xOffset: -pad,
      yOffset: 0,
      xAdvance: g.advance,
      data: {},
      kerning: {},
      u0,
      v0,
      u1,
      v1,
    };
    texture.add(g.ch, 0, g.x, g.y, g.w, cellH)?.setUVs(g.w, cellH, u0, v0, u1, v1);
  }
  texture.refresh();
  scene.cache.bitmapFont.add(HUD_FONT, {
    data: { font: HUD_FONT, size: SIZE, lineHeight: cellH, chars },
    texture: HUD_FONT,
    frame: null,
  });
}

function bakeGlow(scene: Phaser.Scene): void {
  const texture = scene.textures.createCanvas(HUD_GLOW, GLOW_SIZE, GLOW_SIZE);
  if (!texture) return;
  const ctx = texture.getContext();
  const r = GLOW_SIZE / 2;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, GLOW_SIZE, GLOW_SIZE);
  texture.refresh();
}

// A HUD text in the bitmap font, at `size` px, tinted `color` (white keeps the glyphs' own colours).
export function hudText(scene: Phaser.Scene, text: string, size: number, color = '#ffffff'): Phaser.GameObjects.BitmapText {
  return scene.add.bitmapText(0, 0, HUD_FONT, text, size).setTint(colorOf(color));
}

// Shrink a label to fit `maxWidth` (never grows it): a phone's font can draw a word wider
// than the button it was sized for (owner, 2026-10-31: ONE MORE STEP! spilled out on iPhone).
export function fitWidth<T extends Phaser.GameObjects.BitmapText | Phaser.GameObjects.Text>(label: T, maxWidth: number): T {
  label.setScale(1);
  if (label.width > maxWidth) label.setScale(maxWidth / label.width);
  return label;
}

export function colorOf(hex: string): number {
  return Phaser.Display.Color.HexStringToColor(hex).color;
}
