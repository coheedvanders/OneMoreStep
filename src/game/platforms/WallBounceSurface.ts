import Phaser from 'phaser';
import { TEXTURE_KEYS } from '../assets';

// Measured from platform-wallbounce.png (ASSET_INVENTORY.md, Wall-bounce surface):
// the right edge is a straight vertical line (x 1572); the left edge bulges
// irregularly (x 1075–1202, median 1141). Both edges are bounce faces: the straight
// one as drawn, the bulging one as a straight line at its median, so the bark pokes
// a little past it in places and falls a little short in others. The rounded top
// settles at about y 176, where a standable top surface sits.
const WALL = {
  bbox: [1072, 160, 1576, 1375],
  straightEdgeX: 1572,
  backEdgeX: 1141,
  topSurfaceY: 176,
} as const;
const TRIM_FRAME = 'trimmed';

// A trunk's solid body in proportion to its drawn height (for level tools and the
// climb checker): its width, and how far its standable top sits below the art's top.
export const WALL_SHAPE = {
  corePerHeight: (WALL.straightEdgeX - WALL.backEdgeX) / (WALL.bbox[3] - WALL.bbox[1]),
  topInsetPerHeight: (WALL.topSurfaceY - WALL.bbox[1]) / (WALL.bbox[3] - WALL.bbox[1]),
} as const;

// Width of a trunk's solid body for a trunk drawn this tall (for level tools).
export function wallCoreWidth(heightPx: number): number {
  return WALL_SHAPE.corePerHeight * heightPx;
}

export interface WallPlacement {
  // World x of the straight face (the art's clean edge).
  faceX: number;
  // Direction the straight face points: -1 = faces left, 1 = faces right. The art
  // is mirrored so its straight edge is on this side; the bulging back edge is the
  // other bounce face.
  faceDir: -1 | 1;
  topY: number;
  bottomY: number;
}

export interface WallFace {
  x: number;
  // Direction the face points (the side the pet holds it from).
  dir: -1 | 1;
}

// A designated wall-bounce surface: decorative art plus a separate solid static
// body. Both sides are bounce faces, and the pet can stand on its top.
export class WallBounceSurface {
  readonly zone: Phaser.GameObjects.Zone;
  readonly body: Phaser.Physics.Arcade.StaticBody;
  readonly faces: readonly [WallFace, WallFace];
  private readonly image: Phaser.GameObjects.Image;
  // World y of the standable top.
  readonly surfaceY: number;

  constructor(
    scene: Phaser.Scene,
    readonly placement: WallPlacement,
  ) {
    const texture = scene.textures.get(TEXTURE_KEYS.platformWallbounce);
    const [x0, y0, x1, y1] = WALL.bbox;
    if (!texture.has(TRIM_FRAME)) texture.add(TRIM_FRAME, 0, x0, y0, x1 - x0, y1 - y0);

    const { faceX, faceDir, topY, bottomY } = placement;
    const scale = (bottomY - topY) / (y1 - y0);
    // Gap between the straight edge and the art's outer edge, so the art's face lines up.
    const edgeInset = (x1 - WALL.straightEdgeX) * scale;
    const artWidth = (x1 - x0) * scale;
    const artLeft = faceDir === 1 ? faceX + edgeInset - artWidth : faceX - edgeInset;
    this.image = scene.add
      .image(artLeft, topY, texture.key, TRIM_FRAME)
      .setOrigin(0, 0)
      .setScale(scale)
      .setFlipX(faceDir === -1)
      .setDepth(2);

    const coreWidth = (WALL.straightEdgeX - WALL.backEdgeX) * scale;
    const backX = faceX - faceDir * coreWidth;
    this.faces = [
      { x: faceX, dir: faceDir },
      { x: backX, dir: faceDir === 1 ? -1 : 1 },
    ];
    this.surfaceY = topY + (WALL.topSurfaceY - y0) * scale;
    const left = Math.min(faceX, backX);
    this.zone = scene.add.zone(left + coreWidth / 2, (this.surfaceY + bottomY) / 2, coreWidth, bottomY - this.surfaceY);
    scene.physics.add.existing(this.zone, true);
    this.body = this.zone.body as Phaser.Physics.Arcade.StaticBody;
  }

  destroy(): void {
    this.image.destroy();
    this.zone.destroy();
  }
}
