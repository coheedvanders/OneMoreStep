import Phaser from 'phaser';
import { EFFECT_ATLAS } from '../config/effectsConfig';
import { TEXTURE_BUDGET } from '../config/textureConfig';
import { currentWorld, loadImage, textureKey } from '../content/content';
import { sourceScale } from '../ui/shrinkTexture';
import { effectIds, worldEffects, type EffectId, type EffectSheet, type Rect } from './effectSheets';

// Builds one small atlas for the world's ambient and effect sheets at runtime,
// without touching assets/, the same way the pet atlas is built:
// 1. Cut each pose from its explicit source rectangle.
// 2. Place every pose of a sheet in an equal cell around the sheet's anchor, so all
//    its frames share one origin; cells are symmetric horizontally, so flipX mirrors
//    in place (running dust faces left that way).
// 3. Downscale to twice the on-screen size, then free the 2752 × 1536 sources.

export interface EffectVisual {
  textureKey: string;
  animKey: string;
  originX: number;
  originY: number;
  // Sprite scale that turns atlas pixels into on-screen game pixels.
  spriteScale: number;
  // On-screen size of the sheet's largest pose, for hit circles and spacing.
  displayWidth: number;
  displayHeight: number;
}

const atlasKey = () => `${currentWorld().id}:effects`;
const CUT_PADDING = 3; // keep soft edge pixels just outside the measured box

type Visuals = Partial<Record<EffectId, EffectVisual>>;
// Built once per world (switching worlds in a test-play keeps both).
const visualsByWorld = new Map<string, Visuals>();

const sheetOf = (id: EffectId): EffectSheet => worldEffects()[id]!;

export function effectSourceKey(id: EffectId): string {
  return textureKey(sheetOf(id).image);
}

export function hasEffects(scene: Phaser.Scene): boolean {
  return visualsByWorld.has(currentWorld().id) && scene.textures.exists(atlasKey());
}

// Queue the source sheets unless the atlas already exists (call in preload).
export function loadEffectSources(scene: Phaser.Scene): void {
  if (hasEffects(scene)) return;
  for (const id of effectIds()) loadImage(scene, sheetOf(id).image, TEXTURE_BUDGET.sheet);
}

// Build the atlas and animations once per game (they live in the shared texture
// and animation managers), then free the sources' GPU memory. Call in create.
export function prepareEffects(scene: Phaser.Scene): Visuals {
  const cached = visualsByWorld.get(currentWorld().id);
  if (cached && scene.textures.exists(atlasKey())) return cached;
  const visuals = buildAtlas(scene);
  visualsByWorld.set(currentWorld().id, visuals);
  for (const id of effectIds()) {
    const key = effectSourceKey(id);
    if (scene.textures.exists(key)) scene.textures.remove(key);
  }
  return visuals;
}

function anchorOf(sheet: EffectSheet, [x0, y0, x1, y1]: Rect): { ax: number; ay: number } {
  if (sheet.anchor === 'bottomRight') return { ax: x1, ay: y1 };
  if (sheet.anchor === 'bottom') return { ax: (x0 + x1) / 2, ay: y1 };
  return { ax: (x0 + x1) / 2, ay: (y0 + y1) / 2 };
}

interface CellPlan {
  id: EffectId;
  halfW: number;
  up: number;
  down: number;
}

function planCell(id: EffectId): CellPlan {
  const sheet = sheetOf(id);
  let halfW = 0;
  let up = 0;
  let down = 0;
  for (const rect of sheet.frames) {
    const { ax, ay } = anchorOf(sheet, rect);
    halfW = Math.max(halfW, ax - rect[0], rect[2] - ax);
    up = Math.max(up, ay - rect[1]);
    down = Math.max(down, rect[3] - ay);
  }
  return { id, halfW: halfW + CUT_PADDING, up: up + CUT_PADDING, down: down + CUT_PADDING };
}

function buildAtlas(scene: Phaser.Scene): Visuals {
  const ATLAS_KEY = atlasKey();
  const plans = effectIds().map(planCell);

  // Shelf-pack every sheet's cells (one row of cells per sheet, wrapping when
  // needed), shrinking the oversample until it fits the size cap.
  let oversample: number = EFFECT_ATLAS.oversample;
  type Placed = { plan: CellPlan; scale: number; cellW: number; cellH: number; cells: { x: number; y: number }[] };
  let placed: Placed[] = [];
  let atlasW = 0;
  let atlasH = 0;
  for (;;) {
    placed = [];
    let x = 0;
    let y = 0;
    let rowH = 0;
    atlasW = 0;
    for (const plan of plans) {
      const scale = Math.min(1, sheetOf(plan.id).displayScale * oversample);
      const cellW = Math.ceil(2 * plan.halfW * scale);
      const cellH = Math.ceil((plan.up + plan.down) * scale);
      const cells: { x: number; y: number }[] = [];
      for (let i = 0; i < sheetOf(plan.id).frames.length; i++) {
        if (x + cellW > EFFECT_ATLAS.maxAtlasSize) {
          x = 0;
          y += rowH;
          rowH = 0;
        }
        cells.push({ x, y });
        x += cellW;
        rowH = Math.max(rowH, cellH);
        atlasW = Math.max(atlasW, x);
      }
      placed.push({ plan, scale, cellW, cellH, cells });
    }
    atlasH = y + rowH;
    if (atlasH <= EFFECT_ATLAS.maxAtlasSize) break;
    oversample *= 0.9;
  }

  if (scene.textures.exists(ATLAS_KEY)) scene.textures.remove(ATLAS_KEY);
  const atlas = scene.textures.createCanvas(ATLAS_KEY, atlasW, atlasH);
  if (!atlas) throw new Error(`Could not create canvas texture ${ATLAS_KEY}`);
  const ctx = atlas.getContext();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const out: Visuals = {};
  for (const { plan, scale, cellW, cellH, cells } of placed) {
    const id = plan.id;
    const sheet = sheetOf(id);
    const source = scene.textures.get(effectSourceKey(id)).getSourceImage() as HTMLImageElement;
    const k = sourceScale(scene.textures.get(effectSourceKey(id))); // 1 unless the sheet was shrunk
    const frameNames: string[] = [];
    sheet.frames.forEach((rect, i) => {
      const { ax, ay } = anchorOf(sheet, rect);
      const sx = Math.max(0, rect[0] - CUT_PADDING);
      const sy = Math.max(0, rect[1] - CUT_PADDING);
      const sw = Math.min(source.width / k, rect[2] + CUT_PADDING) - sx;
      const sh = Math.min(source.height / k, rect[3] + CUT_PADDING) - sy;
      const { x, y } = cells[i];
      // The anchor sits at the cell's horizontal centre and `up` from its top.
      const dx = x + (sx - (ax - plan.halfW)) * scale;
      const dy = y + (sy - (ay - plan.up)) * scale;
      ctx.drawImage(source, sx * k, sy * k, sw * k, sh * k, dx, dy, sw * scale, sh * scale);
      const name = `${id}-${i + 1}`;
      atlas.add(name, 0, x, y, cellW, cellH);
      frameNames.push(name);
    });

    const look = sheet;
    const animKey = `${ATLAS_KEY}:${id}`;
    if (scene.anims.exists(animKey)) scene.anims.remove(animKey);
    scene.anims.create({
      key: animKey,
      frames: frameNames.map((frame) => ({ key: ATLAS_KEY, frame })),
      frameRate: look.fps,
      repeat: sheet.loop ? -1 : 0,
    });

    const widest = Math.max(...sheet.frames.map((r) => r[2] - r[0]));
    const tallest = Math.max(...sheet.frames.map((r) => r[3] - r[1]));
    out[id] = {
      textureKey: ATLAS_KEY,
      animKey,
      originX: 0.5,
      originY: plan.up / (plan.up + plan.down),
      spriteScale: look.displayScale / scale,
      displayWidth: widest * look.displayScale,
      displayHeight: tallest * look.displayScale,
    };
  }
  atlas.refresh();
  return out;
}
