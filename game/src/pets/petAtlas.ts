import Phaser from 'phaser';
import { LOGICAL_HEIGHT } from '../config/gameConfig';
import { PET_BODY, PET_SIZE } from '../config/petConfig';
import { loadImage, petContent, textureKey } from '../content/content';
import { sourceScale } from '../ui/shrinkTexture';
import { allFrameRefs, extraFrameRefs, frameName, petAnimations, type FrameRef } from './petAnimations';
import type { PetAnimState as PetState } from '../entities/petAnimState';
import type { PetId } from './petIds';
import { petSheets, type PetSheetName, type Rect } from './petSheets';

// A pet with parts (content/pets/<id>/parts.json) is drawn from those instead
// (petParts.ts): its sheets are never loaded, and its atlas is empty frames of the
// same sizes, which keep the animations, sprite sizes and origins.
//
// Builds one downscaled atlas per pet from its source sheets, at runtime, without
// touching assets/:
// 1. Cut each used frame from its explicit source rectangle.
// 2. Remove pixels that intrude from a neighbouring frame (any blob other than the
//    frame's main one that touches the rectangle edge), so overlapping frames are
//    neither cropped nor bleed into each other.
// 3. Place every frame in an equal cell on a shared foot anchor, so all frames
//    share one origin and swapping frames never shifts the pet.

export interface PetVisual {
  textureKey: string;
  originX: number;
  originY: number;
  // Sprite scale that turns atlas pixels into on-screen game pixels.
  spriteScale: number;
  // The frames outside play (celebrate, select; owner, 2026-10-26), in an atlas of
  // their own so the play frames keep their resolution. Absent without them.
  extra?: PetVisual;
}

const VISIBLE_ALPHA = 16;
const CUT_PADDING = 3; // keep soft edge pixels just outside the measured box

const built = new Map<PetId, PetVisual>();

// Texture key of a pet's source sheet (loaded from the path in its pet.json).
export function petSourceKey(pet: PetId, sheet: PetSheetName): string {
  return textureKey(petSheets(pet)[sheet].image);
}

export function petAtlasKey(pet: PetId): string {
  return `${pet}-atlas`;
}

export function petAnimKey(pet: PetId, state: string): string {
  return `${pet}-${state}`;
}

export function getPetVisual(scene: Phaser.Scene, pet: PetId): PetVisual {
  const existing = built.get(pet);
  if (existing && scene.textures.exists(existing.textureKey)) return existing;
  const visual = buildAtlas(scene, pet, allFrameRefs(petAnimations(pet)), petAtlasKey(pet));
  const extras = extraFrameRefs(petAnimations(pet));
  if (extras.length) visual.extra = buildAtlas(scene, pet, extras, `${pet}-extra-atlas`);
  createAnimations(scene, pet, visual.textureKey, visual.extra?.textureKey);
  built.set(pet, visual);
  return visual;
}

export function hasPetVisual(scene: Phaser.Scene, pet: PetId): boolean {
  return built.has(pet) && scene.textures.exists(petAtlasKey(pet));
}

// Queue the source sheets of every pet whose atlas isn't built yet (call in preload).
export function loadPetSources(scene: Phaser.Scene, pets: readonly PetId[]): void {
  for (const pet of pets) {
    if (hasPetVisual(scene, pet)) continue;
    const parts = petContent(pet).parts;
    if (parts) loadImage(scene, parts.image);
    // With parts, only the sheets of the states still drawn from frames.
    const framed = parts && new Set((parts.framed ?? []).map((state) => petContent(pet).animations[state as PetState].sheet));
    for (const [name, sheet] of Object.entries(petSheets(pet))) if (!framed || framed.has(name as PetSheetName)) loadImage(scene, sheet.image, true);
  }
}

// On-screen game pixels per source pixel of the pet's art.
export function petDisplayScale(pet: PetId): number {
  const idle = petSheets(pet)[petContent(pet).animations.idle.sheet].frames;
  return (PET_SIZE.standingHeightOfViewport * LOGICAL_HEIGHT * petContent(pet).sizeScale) / median(idle.map((r) => r[3] - r[1]));
}

// Build each pet's atlas (once per game; atlases live in the shared texture
// manager, so other scenes reuse them), then free the source sheets' GPU memory.
export function preparePetVisuals(scene: Phaser.Scene, pets: readonly PetId[]): void {
  // Build every atlas before freeing any source: pets may share sheets.
  for (const pet of pets) getPetVisual(scene, pet);
  for (const pet of pets) {
    for (const sheet of Object.keys(petSheets(pet))) {
      const key = petSourceKey(pet, sheet);
      if (scene.textures.exists(key)) scene.textures.remove(key);
    }
  }
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function buildAtlas(scene: Phaser.Scene, pet: PetId, refs: readonly FrameRef[], key: string): PetVisual {
  const sheets = petSheets(pet);

  // Standing height = median height of the idle animation's sheet frames; drives
  // the pet's on-screen size.
  const standingHeight = median(sheets[petContent(pet).animations.idle.sheet].frames.map((r) => r[3] - r[1]));
  const displayScale = petDisplayScale(pet);

  // Foot anchor of each frame, in source pixels.
  const groundLine = (sheet: PetSheetName) => Math.max(...sheets[sheet].frames.map((r) => r[3]));
  // Half the body width in source pixels: 'wall' frames put their front edge (paws on
  // the wall, art facing right) exactly on the body's right edge.
  const bodyHalf = PET_BODY.width / 2 / displayScale;
  const anchorOf = (ref: FrameRef) => {
    const spec = sheets[ref.sheet];
    const [x0, y0, x1, y1] = spec.frames[ref.frame - 1];
    const ax = spec.anchor === 'wall' ? x1 - bodyHalf : (x0 + x1) / 2;
    const ay = spec.anchor === 'ground' ? groundLine(ref.sheet) : (y0 + y1) / 2 + standingHeight / 2;
    return { ax, ay };
  };

  // Cell extents around the anchor, symmetric horizontally so flipX mirrors in place.
  let halfW = 0;
  let up = 0;
  let down = 0;
  for (const ref of refs) {
    const [x0, y0, x1, y1] = sheets[ref.sheet].frames[ref.frame - 1];
    const { ax, ay } = anchorOf(ref);
    halfW = Math.max(halfW, ax - x0, x1 - ax);
    up = Math.max(up, ay - y0);
    down = Math.max(down, y1 - ay);
  }
  halfW += CUT_PADDING;
  up += CUT_PADDING;
  down += CUT_PADDING;

  // A pet drawn from parts only needs pictures for the states it still draws from frames.
  const parts = petContent(pet).parts;
  const framed = new Set((parts?.framed ?? []).map((state) => petContent(pet).animations[state as PetState].sheet));
  const drawn = parts ? refs.filter((r) => framed.has(r.sheet)) : refs;

  // Pick the atlas scale and grid, shrinking until it fits the size cap.
  let atlasScale = Math.min(1, displayScale * PET_SIZE.atlasOversample);
  let cellW = 0;
  let cellH = 0;
  let cols = 0;
  let rows = 0;
  for (;;) {
    cellW = Math.ceil(2 * halfW * atlasScale);
    cellH = Math.ceil((up + down) * atlasScale);
    cols = Math.max(1, Math.min(drawn.length, Math.floor(PET_SIZE.maxAtlasSize / cellW)));
    rows = Math.ceil(drawn.length / cols);
    if (rows * cellH <= PET_SIZE.maxAtlasSize) break;
    atlasScale *= 0.9;
  }

  const visual = {
    textureKey: key,
    originX: 0.5,
    originY: (up * atlasScale) / cellH,
    spriteScale: displayScale / atlasScale,
  };
  if (scene.textures.exists(key)) scene.textures.remove(key);
  // With parts there is one spare clear row of a pixel, for the frames without a picture.
  const atlas = scene.textures.createCanvas(key, drawn.length ? cols * cellW : 1, rows * cellH + (parts ? 1 : 0));
  if (!atlas) throw new Error(`Could not create canvas texture ${key}`);
  const ctx = atlas.getContext();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Each of those frames is the clear pixel, reporting the full cell size.
  for (const ref of refs) if (!drawn.includes(ref)) atlas.add(frameName(ref), 0, 0, rows * cellH, 1, 1)!.setTrim(cellW, cellH, 0, 0, 1, 1);

  drawn.forEach((ref, i) => {
    const sourceTexture = scene.textures.get(petSourceKey(pet, ref.sheet));
    const source = sourceTexture.getSourceImage() as HTMLImageElement;
    const k = sourceScale(sourceTexture); // 1 unless the sheet was shrunk
    const rect = sheets[ref.sheet].frames[ref.frame - 1];
    const cut = cutFrame(source, k, rect, overlapsNeighbour(sheets[ref.sheet].frames, ref.frame - 1));
    const { ax, ay } = anchorOf(ref);
    const cellX = (i % cols) * cellW;
    const cellY = Math.floor(i / cols) * cellH;
    // Source point (ax, ay) lands at (halfW, up) inside the cell.
    const dx = cellX + (halfW - (ax - cut.sx)) * atlasScale;
    const dy = cellY + (up - (ay - cut.sy)) * atlasScale;
    ctx.drawImage(cut.canvas, dx, dy, cut.w * atlasScale, cut.h * atlasScale);
    atlas.add(frameName(ref), 0, cellX, cellY, cellW, cellH);
  });
  atlas.refresh();

  return visual;
}

// One frame on its own canvas, cleaned of its neighbours (the shared picture, ui/shareImage.ts).
export function petPortrait(source: HTMLImageElement, pet: PetId, sheet: PetSheetName, frame: number): HTMLCanvasElement {
  const { frames } = petSheets(pet)[sheet];
  return cutFrame(source, 1, frames[frame - 1], overlapsNeighbour(frames, frame - 1)).canvas;
}

// Does this frame's padded cut rectangle reach into another frame's box?
function overlapsNeighbour(frames: readonly Rect[], index: number): boolean {
  const [x0, y0, x1, y1] = frames[index];
  return frames.some(
    (r, i) =>
      i !== index &&
      r[0] < x1 + CUT_PADDING &&
      x0 - CUT_PADDING < r[2] &&
      r[1] < y1 + CUT_PADDING &&
      y0 - CUT_PADDING < r[3],
  );
}

// Copy one frame out of a sheet. When it overlaps a neighbour, clear the pixels
// that belong to other frames (pixel cleanup is skipped otherwise, for speed).
function cutFrame(
  source: HTMLImageElement,
  k: number, // the share of its original size the source has (1 unless it was shrunk)
  rect: Rect,
  clean: boolean,
): { canvas: HTMLCanvasElement; sx: number; sy: number; w: number; h: number } {
  const sx = Math.max(0, rect[0] - CUT_PADDING);
  const sy = Math.max(0, rect[1] - CUT_PADDING);
  const ex = Math.min(source.width / k, rect[2] + CUT_PADDING);
  const ey = Math.min(source.height / k, rect[3] + CUT_PADDING);
  // w × h: the cut in the sheet's original pixels; the canvas has k of that.
  const w = ex - sx;
  const h = ey - sy;
  const cw = Math.max(1, Math.round(w * k));
  const ch = Math.max(1, Math.round(h * k));
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d', { willReadFrequently: clean });
  if (!ctx) throw new Error('2D canvas unavailable');
  ctx.drawImage(source, sx * k, sy * k, w * k, h * k, 0, 0, cw, ch);
  if (!clean) return { canvas, sx, sy, w, h };
  const image = ctx.getImageData(0, 0, cw, ch);
  isolateMainBlob(image.data, cw, ch);
  ctx.putImageData(image, 0, 0);
  return { canvas, sx, sy, w, h };
}

// Keep the largest 8-connected blob of visible pixels plus any blob that does not
// touch the edge (detached details of this frame). Faint edge pixels survive only
// next to a kept pixel.
function isolateMainBlob(data: Uint8ClampedArray, w: number, h: number): void {
  const n = w * h;
  const labels = new Int32Array(n);
  const stack = new Int32Array(n);
  const sizes: number[] = [0];
  const touchesEdge: boolean[] = [false];

  for (let start = 0; start < n; start++) {
    if (labels[start] !== 0 || data[start * 4 + 3] <= VISIBLE_ALPHA) continue;
    const label = sizes.length;
    let size = 0;
    let edge = false;
    let top = 0;
    stack[top++] = start;
    labels[start] = label;
    while (top > 0) {
      const p = stack[--top];
      size++;
      const x = p % w;
      const y = (p - x) / w;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) edge = true;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= w) continue;
          const q = ny * w + nx;
          if (labels[q] === 0 && data[q * 4 + 3] > VISIBLE_ALPHA) {
            labels[q] = label;
            stack[top++] = q;
          }
        }
      }
    }
    sizes.push(size);
    touchesEdge.push(edge);
  }

  let main = 0;
  for (let l = 1; l < sizes.length; l++) if (sizes[l] > sizes[main]) main = l;
  const keep = sizes.map((_, l) => l === main || (l > 0 && !touchesEdge[l]));

  const kept = (p: number) => labels[p] !== 0 && keep[labels[p]];
  for (let p = 0; p < n; p++) {
    const a = p * 4 + 3;
    if (data[a] === 0) continue;
    if (labels[p] !== 0) {
      if (!keep[labels[p]]) data[a] = 0;
      continue;
    }
    // Faint pixel: keep only beside a kept visible pixel.
    const x = p % w;
    const y = (p - x) / w;
    let near = false;
    for (let dy = -1; dy <= 1 && !near; dy++) {
      const ny = y + dy;
      if (ny < 0 || ny >= h) continue;
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx;
        if (nx >= 0 && nx < w && kept(ny * w + nx)) {
          near = true;
          break;
        }
      }
    }
    if (!near) data[a] = 0;
  }
}

function createAnimations(scene: Phaser.Scene, pet: PetId, textureKey: string, extraKey?: string): void {
  const set = petAnimations(pet);
  const define = (state: string, refs: readonly FrameRef[], fps: number, repeat: number, texture = textureKey) => {
    const key = petAnimKey(pet, state);
    if (scene.anims.exists(key)) scene.anims.remove(key);
    scene.anims.create({ key, frames: refs.map((r) => ({ key: texture, frame: frameName(r) })), frameRate: fps, repeat });
  };
  if (extraKey && set.celebrate) define('celebrate', set.celebrate.frames, set.celebrate.fps, 0, extraKey);
  if (extraKey && set.select) define('select', set.select.frames, set.select.fps, -1, extraKey);
  define('idle', set.idle.frames, set.idle.fps, -1);
  define('walk', set.walk.frames, set.walk.fps, -1);
  define('rise', set.rise.frames, set.rise.fps, 0);
  define('apex', [set.apex], 1, 0);
  define('fall', [set.fall], 1, 0);
  define('grab', set.grab.frames, set.grab.fps, 0);
  define('wallJump', set.wallJump.frames, set.wallJump.fps, 0);
  define('trick', set.trick.frames, set.trick.fps, 0);
}
