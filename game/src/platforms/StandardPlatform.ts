import Phaser from 'phaser';
import { makeOneWay } from '../config/platformConfig';
import { currentWorld, textureKey } from '../content/content';

// The world's standard platform art (world.json platforms.standard; measured, see
// ASSET_INVENTORY.md): visible box, flat walkable top, and the solid surface's
// horizontal extent, in source pixels.
const art = () => currentWorld().platforms.standard;
const TRIM_FRAME = 'trimmed';
const ROOT_FRAME = 'root';

export interface PlatformPlacement {
  centerX: number;
  // World y of the walkable surface (where feet rest).
  topY: number;
  // Width of the walkable surface in world px; the art scales to match.
  surfaceWidth: number;
}

// Draw a standard platform so its visible grass top sits exactly at topY. The art is
// decoration; collision is a separate rectangle (see addSurfaceBody).
export function addStandardPlatformArt(scene: Phaser.Scene, p: PlatformPlacement): Phaser.GameObjects.Image {
  const STANDARD = art();
  const texture = scene.textures.get(textureKey(STANDARD.image));
  if (!texture.has(TRIM_FRAME)) {
    const [x0, y0, x1, y1] = STANDARD.bbox;
    texture.add(TRIM_FRAME, 0, x0, y0, x1 - x0, y1 - y0);
  }
  const scale = p.surfaceWidth / (STANDARD.surfaceX[1] - STANDARD.surfaceX[0]);
  const surfaceMidX = (STANDARD.surfaceX[0] + STANDARD.surfaceX[1]) / 2 - STANDARD.bbox[0];
  return scene.add
    .image(p.centerX - surfaceMidX * scale, p.topY - (STANDARD.walkableTop - STANDARD.bbox[1]) * scale, texture.key, TRIM_FRAME)
    .setOrigin(0, 0)
    .setScale(scale)
    .setDepth(1);
}

// A side anchor's branch (owner, 2026-10-26; world.json platform['side-anchor']): drawn
// like a standard platform, its walkable stretch on the surface, mirrored for the right
// edge so its bare end touches that edge. Null when the world has no side-anchor art.
export function addSideAnchorArt(scene: Phaser.Scene, p: PlatformPlacement, side: 'left' | 'right'): Phaser.GameObjects.Image | null {
  const ANCHOR = currentWorld().platforms.sideAnchor;
  if (!ANCHOR || !scene.textures.exists(textureKey(ANCHOR.image))) return null;
  const texture = scene.textures.get(textureKey(ANCHOR.image));
  if (!texture.has(TRIM_FRAME)) {
    const [x0, y0, x1, y1] = ANCHOR.bbox;
    texture.add(TRIM_FRAME, 0, x0, y0, x1 - x0, y1 - y0);
  }
  const scale = p.surfaceWidth / (ANCHOR.surfaceX[1] - ANCHOR.surfaceX[0]);
  const w = (ANCHOR.bbox[2] - ANCHOR.bbox[0]) * scale;
  const fromLeft = ((ANCHOR.surfaceX[0] + ANCHOR.surfaceX[1]) / 2 - ANCHOR.bbox[0]) * scale;
  const x = side === 'left' ? p.centerX - fromLeft : p.centerX + fromLeft - w;
  return scene.add
    .image(x, p.topY - (ANCHOR.walkableTop - ANCHOR.bbox[1]) * scale, texture.key, TRIM_FRAME)
    .setOrigin(0, 0)
    .setScale(scale)
    .setFlipX(side === 'right')
    .setDepth(1);
}

// The branch's wood carried on past its cut end by `length` px (owner, 2026-11-02: it looked
// detached): a thin slice of the art at rootX, stretched outward and drawn over the cut end.
export function addSideAnchorRoot(scene: Phaser.Scene, p: PlatformPlacement, side: 'left' | 'right', length: number): Phaser.GameObjects.Image | null {
  const ANCHOR = currentWorld().platforms.sideAnchor;
  if (!ANCHOR || !scene.textures.exists(textureKey(ANCHOR.image))) return null;
  const texture = scene.textures.get(textureKey(ANCHOR.image));
  const [, y0, , y1] = ANCHOR.bbox;
  const SLICE = 4;
  if (!texture.has(ROOT_FRAME)) texture.add(ROOT_FRAME, 0, ANCHOR.rootX, y0, SLICE, y1 - y0);
  const scale = p.surfaceWidth / (ANCHOR.surfaceX[1] - ANCHOR.surfaceX[0]);
  const fromMiddle = ((ANCHOR.surfaceX[0] + ANCHOR.surfaceX[1]) / 2 - ANCHOR.rootX) * scale;
  const x = side === 'left' ? p.centerX - fromMiddle - length : p.centerX + fromMiddle;
  return scene.add
    .image(x, p.topY - (ANCHOR.walkableTop - y0) * scale, texture.key, ROOT_FRAME)
    .setOrigin(0, 0)
    .setScale(length / SLICE, scale)
    .setDepth(1);
}

// A static collision rectangle whose top edge is the walkable surface.
// oneWay (see ONE_WAY): only the top face collides.
export function addSurfaceBody(
  scene: Phaser.Scene,
  left: number,
  right: number,
  topY: number,
  depth: number,
  oneWay = false,
): Phaser.GameObjects.Zone {
  const zone = scene.add.zone((left + right) / 2, topY + depth / 2, right - left, depth);
  scene.physics.add.existing(zone, true);
  if (oneWay) makeOneWay(zone.body as Phaser.Physics.Arcade.StaticBody);
  return zone;
}

export function standardPlatformDepth(surfaceWidth: number): number {
  const STANDARD = art();
  const scale = surfaceWidth / (STANDARD.surfaceX[1] - STANDARD.surfaceX[0]);
  return (STANDARD.bbox[3] - STANDARD.walkableTop) * scale;
}
