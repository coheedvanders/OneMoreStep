import { WALL_BOUNCE } from '../config/petConfig';
import type { Pet } from '../entities/Pet';
import type { WallBounceSurface, WallFace } from '../platforms/WallBounceSurface';
import type { MoveIntent } from './InputController';

// Wall bounce (GAME_DESIGN.md §7.5), driven by WALL_BOUNCE settings:
// 1. When the airborne pet touches either face of a wall, it grabs the wall and
//    hangs still for holdMs.
// 2. It then slides down, speeding up gradually to maxSlideSpeed.
// 3. Pressing JUMP while holding or sliding bounces it away from the wall and up.
// Pushing away from the wall, or landing, lets go. There is a short cooldown after
// each bounce; with sameWallNeedsReset the pet also won't grab the same wall again
// until it lands or touches another wall (off since 2026-10-30).
export class WallBounce {
  private clingWall: WallBounceSurface | null = null;
  // Direction the held face points; the bounce pushes this way.
  private clingDir: -1 | 1 = 1;
  private clingStart = 0;
  private lastWall: WallBounceSurface | null = null;
  private cooldownUntil = 0;
  // Grabs so far (each grab its own number), for things done once per grab.
  private grabs = 0;
  // Bounces so far (the run adds each to the combo, owner 2026-10-31).
  private bounces = 0;

  constructor(private readonly walls: readonly WallBounceSurface[]) {}

  get clinging(): boolean {
    return this.clingWall !== null;
  }

  // The current grab's number (0 before any).
  get grabId(): number {
    return this.grabs;
  }

  // The number of bounces so far (a change means the pet just bounced).
  get bounceCount(): number {
    return this.bounces;
  }

  // How long the pet has held the wall (holding or sliding) in this grab; 0 off a wall.
  heldMs(now: number): number {
    return this.clingWall ? now - this.clingStart : 0;
  }

  // Call after the physics step and before pet.move. Returns true if the pet bounced.
  update(pet: Pet, intent: MoveIntent, now: number, dt: number): boolean {
    if (pet.grounded) {
      this.lastWall = null;
      this.release(pet);
      return false;
    }

    const contact = this.touchingFace(pet);
    if (this.clingWall && (contact?.wall !== this.clingWall || contact.face.dir !== this.clingDir)) this.release(pet);
    if (!this.clingWall && contact && now >= this.cooldownUntil) {
      if (!(WALL_BOUNCE.sameWallNeedsReset && contact.wall === this.lastWall)) this.grab(pet, contact.wall, contact.face, now);
    }
    if (!this.clingWall) return false;

    if (intent.jumpPressed) {
      const dir = this.clingDir;
      this.release(pet);
      pet.launch(dir * WALL_BOUNCE.awaySpeed, -WALL_BOUNCE.upSpeed, WALL_BOUNCE.controlLockMs);
      pet.startWallJump();
      this.cooldownUntil = now + WALL_BOUNCE.cooldownMs;
      this.bounces++;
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

  private grab(pet: Pet, wall: WallBounceSurface, face: WallFace, now: number): void {
    this.clingWall = wall;
    this.clingDir = face.dir;
    this.clingStart = now;
    this.lastWall = wall;
    this.grabs++;
    pet.body.setAllowGravity(false);
    pet.body.setVelocityY(0);
    // A face pointing left (-1) means the wall is on the pet's right (+1).
    pet.setWallGrab(face.dir === -1 ? 1 : -1);
  }

  private release(pet: Pet): void {
    if (!this.clingWall) return;
    this.clingWall = null;
    pet.body.setAllowGravity(true);
    pet.setWallGrab(null);
  }

  private touchingFace(pet: Pet): { wall: WallBounceSurface; face: WallFace } | null {
    const b = pet.body;
    const tol = WALL_BOUNCE.contactTolerance;
    for (const wall of this.walls) {
      if (b.bottom <= wall.surfaceY || b.top >= wall.placement.bottomY) continue;
      for (const face of wall.faces) {
        const flush = face.dir === -1 ? Math.abs(b.right - face.x) <= tol : Math.abs(b.left - face.x) <= tol;
        if (flush) return { wall, face };
      }
    }
    return null;
  }
}
