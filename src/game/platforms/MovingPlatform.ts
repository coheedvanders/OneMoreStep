import Phaser from 'phaser';
import { makeOneWay, MOVER, ONE_WAY } from '../config/platformConfig';
import { currentWorld, textureKey } from '../content/content';
import type { GroundSupport, Pet } from '../entities/Pet';
import { restsOn } from './contact';

// The world's moving platform art (world.json platforms.moving; measured, see
// ASSET_INVENTORY.md): visible box, walkable top (for The Sprout Trail, the grass
// edge; sprouts above it are decoration), and the solid surface's horizontal
// extent, in source pixels.
const art = () => currentWorld().platforms.moving;
const TRIM_FRAME = 'trimmed';
// Upward speed relative to the platform above which the pet counts as jumping off.
// Well above any platform speed (a rider can lag the platform by one frame of its
// speed at a turnaround) and well below a jump (~1040 px/s).
const JUMP_OFF_RELATIVE_SPEED = 300;

export interface MoverPlacement {
  centerX: number;
  // World y of the walkable surface at the start of the path.
  topY: number;
  surfaceWidth: number;
  axis: 'x' | 'y';
  // Signed distance from the start to the far end of the path.
  range: number;
}

// Moving platform: game logic moves an immovable body back and forth along its path
// with a pause at each end; the art follows the body. Carrying the pet is explicit
// (see Pet.setSupport), not left to Arcade's friction.
export class MovingPlatform {
  readonly zone: Phaser.GameObjects.Zone;
  private readonly body: Phaser.Physics.Arcade.Body;
  private readonly image: Phaser.GameObjects.Image;
  private readonly scale: number;
  private readonly start: number;
  private readonly end: number;
  private dir: 1 | -1;
  private pausedUntil = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly p: MoverPlacement,
  ) {
    const ART = art();
    const texture = scene.textures.get(textureKey(ART.image));
    const [x0, y0, x1, y1] = ART.bbox;
    if (!texture.has(TRIM_FRAME)) texture.add(TRIM_FRAME, 0, x0, y0, x1 - x0, y1 - y0);
    this.scale = p.surfaceWidth / (ART.surfaceX[1] - ART.surfaceX[0]);
    this.image = scene.add.image(0, 0, texture.key, TRIM_FRAME).setOrigin(0, 0).setScale(this.scale).setDepth(1);

    const depth = (y1 - ART.walkableTop) * this.scale;
    this.zone = scene.add.zone(p.centerX, p.topY + depth / 2, p.surfaceWidth, depth);
    scene.physics.add.existing(this.zone);
    this.body = this.zone.body as Phaser.Physics.Arcade.Body;
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setFriction(0, 0);
    if (ONE_WAY.moving) makeOneWay(this.body);

    this.start = p.axis === 'x' ? p.centerX : p.topY;
    this.end = this.start + p.range;
    this.dir = p.range >= 0 ? 1 : -1;
    this.syncArt();
  }

  get top(): number {
    return this.body.top;
  }

  // Current walkable surface (moves with the platform).
  get surface(): { left: number; right: number; top: number } {
    return { left: this.body.left, right: this.body.right, top: this.body.top };
  }

  // Call after the physics step: turn around (with a pause) at the path ends.
  // The visual sub-stage's tint (presentation only).
  setTint(color: number): void {
    this.image.setTint(color);
  }

  // What a collapse moves (the collapse wave, ClimbStream).
  get visuals(): Phaser.GameObjects.Image[] {
    return [this.image];
  }

  // Stop on the spot (a collapse takes over).
  freeze(): void {
    this.body.setVelocity(0, 0);
  }

  destroy(): void {
    this.image.destroy();
    this.zone.destroy();
  }

  update(now: number): void {
    const b = this.body;
    const pos = this.p.axis === 'x' ? b.center.x : b.top;
    const target = this.dir === Math.sign(this.p.range) ? this.end : this.start;
    const passed = (this.dir > 0 && pos >= target) || (this.dir < 0 && pos <= target);
    if (passed) {
      if (this.p.axis === 'x') b.position.x = target - b.width / 2;
      else b.position.y = target;
      b.updateCenter();
      this.dir = this.dir > 0 ? -1 : 1;
      this.pausedUntil = now + MOVER.pauseMs;
    }
    const speed = now < this.pausedUntil ? 0 : this.dir * MOVER.speed;
    if (this.p.axis === 'x') b.setVelocity(speed, 0);
    else b.setVelocity(0, speed);
  }

  // The support this platform gives the pet this frame, or null if it isn't under it.
  supportFor(pet: Pet): GroundSupport | null {
    const b = this.body;
    if (!restsOn(pet, b.left, b.right, b.top)) return null;
    // Moving up much faster than the platform means the pet is jumping off it.
    if (pet.body.velocity.y - b.velocity.y < -JUMP_OFF_RELATIVE_SPEED) return null;
    return { vx: b.velocity.x, vy: b.velocity.y, top: b.top };
  }

  syncArt(): void {
    const ART = art();
    const surfaceMid = (ART.surfaceX[0] + ART.surfaceX[1]) / 2 - ART.bbox[0];
    this.image.setPosition(
      this.body.center.x - surfaceMid * this.scale,
      this.body.top - (ART.walkableTop - ART.bbox[1]) * this.scale,
    );
  }
}
