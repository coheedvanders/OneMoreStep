import Phaser from 'phaser';
import type { Rect } from '../../../shared/src/content/schema';
import { sourceScale } from './shrinkTexture';

// Cut frames out of a large source image into one small canvas texture, each frame
// scaled to `height` px tall in equal cells (frame names "0", "1", …), with
// high-quality smoothing. Used for item icons, the treat's spin, and the store stall:
// their sources are 2752 × 1536 or 2048 × 2048, far bigger than they are ever drawn.
// The source texture is freed once nothing else needs it (`freeSource`).
// `edgeFade` (0–0.5) fades that share of each cell's width at both sides, for sheets
// whose poses run into each other (the combo aura): a cut at the cell edge then
// doesn't show as a hard line.

export interface BakedFrames {
  key: string;
  frames: string[];
  width: number; // cell width, px
  height: number; // cell height, px
}

export function bakeFrames(scene: Phaser.Scene, sourceKey: string, rects: readonly Rect[], outKey: string, height: number, freeSource: boolean, edgeFade = 0): BakedFrames {
  const cellOf = (r: Rect) => ({ w: r[2] - r[0], h: r[3] - r[1] });
  const scale = height / Math.max(...rects.map((r) => cellOf(r).h));
  const cellW = Math.ceil(Math.max(...rects.map((r) => cellOf(r).w)) * scale);
  const cellH = Math.ceil(height);
  const frames = rects.map((_, i) => String(i));
  if (scene.textures.exists(outKey)) return { key: outKey, frames, width: cellW, height: cellH };
  const source = scene.textures.get(sourceKey).getSourceImage() as HTMLImageElement;
  const k = sourceScale(scene.textures.get(sourceKey)); // 1 unless the sheet was shrunk
  const canvas = scene.textures.createCanvas(outKey, cellW * rects.length, cellH);
  if (!canvas) throw new Error(`Could not create canvas texture ${outKey}`);
  const ctx = canvas.getContext();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  rects.forEach((r, i) => {
    const { w, h } = cellOf(r);
    const dw = w * scale;
    const dh = h * scale;
    // Centred across the cell, standing on its bottom, so equal boxes keep their alignment.
    ctx.drawImage(source, r[0] * k, r[1] * k, w * k, h * k, i * cellW + (cellW - dw) / 2, cellH - dh, dw, dh);
    if (edgeFade > 0) fadeCellEdges(ctx, i * cellW, cellW, cellH, Math.min(0.5, edgeFade));
    canvas.add(String(i), 0, i * cellW, 0, cellW, cellH);
  });
  canvas.refresh();
  if (freeSource) scene.textures.remove(sourceKey);
  return { key: outKey, frames, width: cellW, height: cellH };
}

// Erase towards the cell's left and right edges ('destination-out' only touches what
// the gradient covers, so the neighbouring cells are left alone).
function fadeCellEdges(ctx: CanvasRenderingContext2D, x: number, w: number, h: number, share: number): void {
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(share, 'rgba(0,0,0,0)');
  g.addColorStop(1 - share, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,1)');
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = g;
  ctx.fillRect(x, 0, w, h);
  ctx.restore();
}
