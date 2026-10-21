import { WALL_BOUNCE } from '../config/petConfig';
import type { Pet } from '../entities/Pet';
import type { WallBounceSurface } from '../platforms/WallBounceSurface';
import type { MoveIntent } from './InputController';

// Wall bounce (GAME_DESIGN.md §7.5), driven by WALL_BOUNCE settings:
// 1. When the airborne pet touches a wall's bounce face, it grabs the wall and
//    hangs still for holdMs.
// 2. It then slides down, speeding up gradually to maxSlideSpeed.
// 3. Pressing JUMP while holding or sliding bounces it away from the wall and up.
// Pushing away from the wall, or landing, lets go. The pet won't grab the same
// wall again until it lands or touches another wall, and there is a short
// cooldown after each bounce.
export class WallBounce {
  private clingWall: WallBounceSurface | null = null;
  private clingStart = 0;
  private lastWall: WallBounceSurface | null = null;
  private cooldownUntil = 0;

  constructor(private readonly walls: readonly WallBounceSurface[]) {}

  get clinging(): boolean {
    return this.clingWall !== null;
  }

  // Call after the physics step and before pet.move. Returns true if the pet bounced.
  update(pet: Pet, intent: MoveIntent, now: number, dt: number): boolean {
    if (pet.grounded) {
      this.lastWall = null;
      this.release(pet);
      return false;
    }

    const wall = this.touchingWall(pet);
    if (this.clingWall && wall !== this.clingWall) this.release(pet);
    if (!this.clingWall && wall && now >= this.cooldownUntil) {
      if (!(WALL_BOUNCE.sameWallNeedsReset && wall === this.lastWall)) this.grab(pet, wall, now);
    }
    if (!this.clingWall) return false;

    if (intent.jumpPressed) {
      const dir = this.clingWall.placement.faceDir;
      this.release(pet);
      pet.launch(dir * WALL_BOUNCE.awaySpeed, -WALL_BOUNCE.upSpeed, WALL_BOUNCE.controlLockMs);
      pet.startWallJump();
      this.cooldownUntil = now + WALL_BOUNCE.cooldownMs;
      return true;
    }

    const body = pet.body;
    if (now - this.clingStart < WALL_BOUNCE.holdMs) {
      body.setVelocityY(0);
    } else {
      body.setVelocityY(Math.min(Math.max(body.velocity.y, 0) + WALL_BOUNCE.slideAcceleration * dt, WALL_BOUNCE.maxSlideSpeed));
    }
    return false;
  }

  private grab(pet: Pet, wall: WallBounceSurface, now: number): void {
    this.clingWall = wall;
    this.clingStart = now;
    this.lastWall = wall;
    pet.body.setAllowGravity(false);
    pet.body.setVelocityY(0);
    // A face pointing left (-1) means the wall is on the pet's right (+1).
    pet.setWallGrab(wall.placement.faceDir === -1 ? 1 : -1);
  }

  private release(pet: Pet): void {
    if (!this.clingWall) return;
    this.clingWall = null;
    pet.body.setAllowGravity(true);
    pet.setWallGrab(null);
  }

  private touchingWall(pet: Pet): WallBounceSurface | null {
    const b = pet.body;
    const tol = WALL_BOUNCE.contactTolerance;
    for (const wall of this.walls) {
      const { faceX, faceDir, topY, bottomY } = wall.placement;
      if (b.bottom <= topY || b.top >= bottomY) continue;
      const flush = faceDir === -1 ? Math.abs(b.right - faceX) <= tol : Math.abs(b.left - faceX) <= tol;
      if (flush) return wall;
    }
    return null;
  }
}
