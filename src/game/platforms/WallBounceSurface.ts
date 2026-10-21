import Phaser from 'phaser';
import { TEXTURE_KEYS } from '../assets';

// Measured from platform-wallbounce.png (ASSET_INVENTORY.md, Wall-bounce surface):
// the right edge is a straight vertical line (x 1572); the left edge bulges
// irregularly (x 1075–1202). The straight edge is the bounce face, and collision
// covers only the solid core between the face and the innermost bulge.
const WALL = {
  bbox: [1072, 160, 1576, 1375],
  straightEdgeX: 1572,
  coreInnerX: 1202,
} as const;
const TRIM_FRAME = 'trimmed';

export interface WallPlacement {
  // World x of the bounce face.
  faceX: number;
  // Direction the face points: -1 = faces left (wall on the right of the play
  // area), 1 = faces right. The art is mirrored so its straight edge is the face.
  faceDir: -1 | 1;
  topY: number;
  bottomY: number;
}

// A designated wall-bounce surface: decorative art plus a separate static body.
// Its top never acts as a floor (it is not a walkable platform).
export class WallBounceSurface {
  readonly zone: Phaser.GameObjects.Zone;
  readonly body: Phaser.Physics.Arcade.StaticBody;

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
    scene.add
      .image(artLeft, topY, texture.key, TRIM_FRAME)
      .setOrigin(0, 0)
      .setScale(scale)
      .setFlipX(faceDir === -1)
      .setDepth(2);

    const coreWidth = (WALL.straightEdgeX - WALL.coreInnerX) * scale;
    const left = faceDir === 1 ? faceX - coreWidth : faceX;
    this.zone = scene.add.zone(left + coreWidth / 2, (topY + bottomY) / 2, coreWidth, bottomY - topY);
    scene.physics.add.existing(this.zone, true);
    this.body = this.zone.body as Phaser.Physics.Arcade.StaticBody;
    this.body.checkCollision.up = false;
  }
}
