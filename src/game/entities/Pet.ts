import Phaser from 'phaser';
import { JUMP_ASSIST, MOVEMENT, PET_BODY } from '../config/petConfig';
import { PET_ANIMATIONS } from '../pets/petAnimations';
import { getPetVisual, petAnimKey } from '../pets/petAtlas';
import type { PetId } from '../pets/petIds';
import type { MoveIntent } from '../systems/InputController';
import { selectPetAnimState, type PetAnimState } from './petAnimState';

// A moving surface the pet is standing on this frame (moving platforms).
export interface GroundSupport {
  vx: number;
  vy: number;
  top: number;
}

// The player's pet. Physics lives on an invisible zone with a fixed-size body
// (identical for Boba and Choco); the sprite only follows it. Animation reads
// the body's state and can never change the body, its size, or its movement.
export class Pet {
  readonly collider: Phaser.GameObjects.Zone;
  readonly body: Phaser.Physics.Arcade.Body;
  private readonly sprite: Phaser.GameObjects.Sprite;
  private pet: PetId;
  private facing: 1 | -1 = 1;
  private animState: PetAnimState | null = null;
  private horizontalLockUntil = 0;
  private support: GroundSupport | null = null;
  // Jump assist bookkeeping (coyote time and jump buffer, see JUMP_ASSIST).
  private lastGroundedAt = -Infinity;
  private jumpQueuedAt = -Infinity;
  private jumpedSinceGrounded = false;
  // True from a launch (wall bounce, mushroom) until the pet lands.
  private launched = false;
  // Wall-bounce visuals: which side the held wall is on (1 = right, -1 = left), and
  // until when the push-off frames play after a wall jump.
  private wallSide: 1 | -1 | null = null;
  private wallJumpUntil = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    x: number,
    feetY: number,
    pet: PetId,
  ) {
    this.pet = pet;
    this.collider = scene.add.zone(x, feetY - PET_BODY.height / 2, PET_BODY.width, PET_BODY.height);
    scene.physics.add.existing(this.collider);
    this.body = this.collider.body as Phaser.Physics.Arcade.Body;
    this.body.setSize(PET_BODY.width, PET_BODY.height);
    this.body.setCollideWorldBounds(true);
    this.body.setMaxVelocity(100000, MOVEMENT.maxFallSpeed);

    this.sprite = scene.add.sprite(x, feetY, '__DEFAULT').setDepth(5);
    this.applyVisual();
  }

  get petId(): PetId {
    return this.pet;
  }

  get currentAnimState(): PetAnimState | null {
    return this.animState;
  }

  get grounded(): boolean {
    if (this.support) return true;
    return this.body.blocked.down && this.body.velocity.y >= 0;
  }

  // Set each frame, before move(), to the moving surface under the pet (or null).
  setSupport(support: GroundSupport | null): void {
    this.support = support;
  }

  // Called by the wall-bounce system: the pet is holding a wall on this side (1 =
  // wall to its right, -1 = to its left), or has let go (null). Visual only.
  setWallGrab(side: 1 | -1 | null): void {
    this.wallSide = side;
    if (side) this.wallJumpUntil = 0;
  }

  // Called after a wall bounce: show the push-off frames once, facing the launch.
  startWallJump(): void {
    const { frames, fps } = PET_ANIMATIONS[this.pet].wallJump;
    this.wallJumpUntil = this.scene.time.now + (frames.length / fps) * 1000;
  }

  // Swap the artwork only; the body, position, and velocity stay exactly as they are.
  setPet(pet: PetId): void {
    if (pet === this.pet) return;
    this.pet = pet;
    this.applyVisual();
  }

  // Apply the player's intent to the body. Called once per frame before syncVisual.
  move(intent: MoveIntent, dt: number): void {
    const body = this.body;
    const support = this.support;
    const now = this.scene.time.now;
    const locked = now < this.horizontalLockUntil;
    body.setMaxVelocity(100000, MOVEMENT.maxFallSpeed);
    if (this.grounded) this.launched = false;
    if (!locked) {
      const target = intent.move * MOVEMENT.runSpeed;
      if (this.grounded) {
        // On a moving platform, walk relative to it.
        body.setVelocityX(target + (support?.vx ?? 0));
      } else if (intent.move !== 0 || !this.launched) {
        // In the air, steer toward the held direction. With none held, a normal jump
        // slows by airBrake; a launch keeps its momentum so it carries.
        const step = (intent.move !== 0 ? MOVEMENT.airAcceleration : MOVEMENT.airBrake) * dt;
        const vx = body.velocity.x;
        body.setVelocityX(vx < target ? Math.min(vx + step, target) : Math.max(vx - step, target));
      }
      if (intent.move !== 0) this.facing = intent.move;
    }
    const grounded = this.grounded;
    if (grounded) {
      this.lastGroundedAt = now;
      this.jumpedSinceGrounded = false;
    }
    if (intent.jumpPressed) this.jumpQueuedAt = now;
    const wantsJump = intent.jumpPressed || (JUMP_ASSIST.buffer && now - this.jumpQueuedAt <= JUMP_ASSIST.bufferMs);
    const canJump =
      grounded ||
      (JUMP_ASSIST.coyote && !this.jumpedSinceGrounded && now - this.lastGroundedAt <= JUMP_ASSIST.coyoteMs);

    if (wantsJump && canJump) {
      // Jumping off a rising platform keeps its upward speed.
      body.setVelocityY(-MOVEMENT.jumpVelocity + Math.min(0, support?.vy ?? 0));
      this.support = null;
      this.jumpedSinceGrounded = true;
      this.jumpQueuedAt = -Infinity;
    } else if (support) {
      // Ride the platform: match its vertical speed and sit exactly on its top, so a
      // descending platform can't leave the pet briefly falling (and flickering).
      body.setVelocityY(support.vy);
      body.position.y = support.top - body.height;
      body.updateCenter();
    }
  }

  // Straight upward launch (bouncy mushroom); horizontal speed is left as it is.
  bounceUp(vy: number): void {
    this.body.setVelocityY(-vy);
    this.support = null;
    this.launched = true;
  }

  // Launch the pet (wall bounce) and keep the horizontal push from being
  // overridden by input for lockMs.
  launch(vx: number, vy: number, lockMs: number): void {
    this.body.setVelocity(vx, vy);
    if (vx !== 0) this.facing = vx > 0 ? 1 : -1;
    this.horizontalLockUntil = this.scene.time.now + lockMs;
    this.launched = true;
  }

  // Place the sprite on the body's feet and pick the animation from physics state.
  syncVisual(): void {
    const body = this.body;
    this.sprite.setPosition(body.center.x, body.bottom);

    // Holding a wall: face the wall (the art faces right, so mirror for a wall on the
    // left). Just bounced off one: the push-off frames, facing the launch direction.
    if (this.wallSide) {
      this.sprite.setFlipX(this.wallSide < 0);
      this.play('grab');
      return;
    }
    this.sprite.setFlipX(this.facing < 0);
    if (this.scene.time.now < this.wallJumpUntil) {
      this.play('wallJump');
      return;
    }

    // Velocity relative to whatever the pet stands on, so riding a platform reads as
    // standing still. A jump sets upward velocity before the next physics step clears
    // the floor contact, so treat clear upward motion as airborne straight away.
    const vx = body.velocity.x - (this.support?.vx ?? 0);
    const vy = body.velocity.y - (this.support?.vy ?? 0);
    const airborne = !this.grounded || vy < -1;
    this.play(selectPetAnimState(!airborne, vx, vy));
  }

  private play(state: PetAnimState): void {
    if (state === this.animState) return;
    this.animState = state;
    this.sprite.play(petAnimKey(this.pet, state));
  }

  private applyVisual(): void {
    const visual = getPetVisual(this.scene, this.pet);
    this.sprite.setTexture(visual.textureKey);
    this.sprite.setOrigin(visual.originX, visual.originY);
    this.sprite.setScale(visual.spriteScale);
    const state = this.animState;
    this.animState = null;
    if (state) this.play(state);
  }
}
