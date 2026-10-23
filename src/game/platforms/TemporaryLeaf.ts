import Phaser from 'phaser';
import { LEAF, makeOneWay, ONE_WAY } from '../config/platformConfig';
import { currentWorld, textureKey } from '../content/content';
import type { Pet } from '../entities/Pet';
import { restsOn } from './contact';

// The world's leaf art (world.json platforms.temporary; measured, see
// ASSET_INVENTORY.md). For The Sprout Trail: six frames in the documented order
// (rest, bend, warning shake, intense shake, collapse, disappearing). Frames are not
// bottom-aligned; each keeps its authored height relative to the resting frame's top
// surface (restTop), so the bend, wobble, and fold read as drawn. collisionTop is a
// flat line through the resting leaf's gently arched top; surface is the walkable
// part of the resting frame's width (stem end excluded); collisionDepth is in world
// px (the leaf is thin).
const art = () => currentWorld().platforms.temporary;

// For level tools: the walkable part of the drawn leaf, as fractions of its width.
export function leafSurface(): readonly [number, number] {
  return art().surface;
}

export interface LeafPlacement {
  centerX: number;
  // World y of the resting leaf's walkable surface.
  topY: number;
  // Displayed width of the resting leaf.
  width: number;
}

export type LeafState = 'available' | 'bending' | 'shaking' | 'collapsing' | 'gone';

// Temporary leaf: a separate state machine drives timing and collision; the frames
// only show the state. AVAILABLE → BENDING → WARNING SHAKE → COLLAPSING → GONE.
// Landing starts the timer; collision switches off when COLLAPSING starts. No
// respawn (not approved).
export class TemporaryLeaf {
  readonly zone: Phaser.GameObjects.Zone;
  private readonly body: Phaser.Physics.Arcade.StaticBody;
  private readonly sprite: Phaser.GameObjects.Sprite;
  private readonly top: number;
  private readonly left: number;
  private readonly right: number;
  private triggeredAt = 0;
  state: LeafState = 'available';

  constructor(scene: Phaser.Scene, p: LeafPlacement) {
    const ART = art();
    const texture = scene.textures.get(textureKey(ART.image));
    ART.frames.forEach(([x0, y0, x1, y1], i) => {
      const name = `leaf-${i + 1}`;
      if (texture.has(name)) return;
      const frame = texture.add(name, 0, x0, y0, x1 - x0, y1 - y0);
      if (!frame) return;
      // Anchor: frame centre horizontally, resting top surface vertically.
      frame.customPivot = true;
      frame.pivotX = 0.5;
      frame.pivotY = (ART.restTop - y0) / (y1 - y0);
    });

    const [rx0, , rx1] = ART.frames[0];
    const restWidth = rx1 - rx0;
    const scale = p.width / restWidth;
    this.sprite = scene.add.sprite(p.centerX, p.topY, texture.key, 'leaf-1').setScale(scale).setDepth(2);

    this.top = p.topY + (ART.collisionTop - ART.restTop) * scale;
    this.left = p.centerX + (ART.surface[0] - 0.5) * p.width;
    this.right = p.centerX + (ART.surface[1] - 0.5) * p.width;
    this.zone = scene.add.zone((this.left + this.right) / 2, this.top + ART.collisionDepth / 2, this.right - this.left, ART.collisionDepth);
    scene.physics.add.existing(this.zone, true);
    this.body = this.zone.body as Phaser.Physics.Arcade.StaticBody;
    if (ONE_WAY.temporary) makeOneWay(this.body);
  }

  // Call after the physics step, before pet.move.
  // Remove the leaf (a climb streams platforms in and out around the camera).
  // The visual sub-stage's tint (presentation only).
  setTint(color: number): void {
    this.sprite.setTint(color);
  }

  // What a collapse moves (the collapse wave, ClimbStream).
  get visuals(): Phaser.GameObjects.Sprite[] {
    return [this.sprite];
  }

  destroy(): void {
    this.sprite.destroy();
    this.zone.destroy();
  }

  update(pet: Pet, now: number): void {
    if (this.state === 'available') {
      if (pet.body.blocked.down && restsOn(pet, this.left, this.right, this.top)) {
        this.state = 'bending';
        this.triggeredAt = now;
        this.sprite.setFrame('leaf-2');
      }
      return;
    }
    if (this.state === 'gone') return;

    const t = now - this.triggeredAt;
    const shakeStart = LEAF.bendMs;
    const collapseStart = shakeStart + LEAF.shakeMs;
    const goneAt = collapseStart + 2 * LEAF.collapseFrameMs;

    if (t >= goneAt) {
      this.state = 'gone';
      this.sprite.setVisible(false);
    } else if (t >= collapseStart) {
      if (this.state !== 'collapsing') {
        this.state = 'collapsing';
        this.body.enable = false;
      }
      this.sprite.setFrame(t < collapseStart + LEAF.collapseFrameMs ? 'leaf-5' : 'leaf-6');
    } else if (t >= shakeStart) {
      this.state = 'shaking';
      const step = Math.floor((t - shakeStart) / LEAF.shakeFrameMs);
      this.sprite.setFrame(step % 2 === 0 ? 'leaf-3' : 'leaf-4');
    }
  }
}
