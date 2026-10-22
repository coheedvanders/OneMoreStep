import Phaser from 'phaser';
import { JUMP_ASSIST, MOMENTUM, MOVEMENT, PET_BODY } from '../config/petConfig';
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
  // True from a wall-bounce launch until the pet lands: its push keeps carrying with
  // no direction held. (Mushroom launches brake like normal jumps since 2026-10-22,
  // temporary: with momentum speeds a launch otherwise drifted far past its target.)
  private launched = false;
  // Wall-bounce visuals: which side the held wall is on (1 = right, -1 = left), and
  // until when the push-off frames play after a wall jump.
  private wallSide: 1 | -1 | null = null;
  private wallJumpUntil = 0;
  // Momentum (MOMENTUM): 0 = walking, 1 = full run, built while running one way on
  // the ground; the direction it was built in; until when it survives a landing
  // without input; and whether the current jump is a tricks jump.
  private momentum = 0;
  private momentumDir: 1 | -1 | 0 = 0;
  private keepUntil = 0;
  private wasGrounded = true;
  private trickJump = false;
  // True from a momentum jump until the pet lands or is launched, so the landing
  // can tell a momentum landing from an ordinary one (effects only).
  private momentumAirJump = false;
  // Momentum-jump chain: how many momentum jumps in a row came before the last one,
  // whether the last jump was one, when the pet last landed, and the last jump's
  // height multiplier (for the readout and tests).
  private chain = 0;
  private lastJumpWasMomentum = false;
  private landedAt = -Infinity;
  private lastMultiplier = 1;
  // Momentum the pet had when it grabbed a wall; a wall bounce restores it.
  private wallMomentum = 0;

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

  // 0 (walking) to 1 (full run), for the debug readout and tests.
  get momentumLevel(): number {
    return this.momentum;
  }

  // The last jump's height multiplier and its place in a momentum chain (0 = first).
  get lastJump(): { multiplier: number; chain: number } {
    return { multiplier: this.lastMultiplier, chain: this.chain };
  }

  // Facing direction (1 = right, -1 = left), as the sprite shows it.
  get facingDirection(): 1 | -1 {
    return this.wallSide ? (this.wallSide < 0 ? -1 : 1) : this.facing;
  }

  // Horizontal speed relative to whatever the pet stands on (a mover's own motion
  // doesn't count as walking).
  get groundSpeedX(): number {
    return this.body.velocity.x - (this.support?.vx ?? 0);
  }

  get holdingWall(): boolean {
    return this.wallSide !== null;
  }

  // Whether the current air time began with a momentum jump. Read it before move()
  // on the frame the pet lands; move() clears it once the pet is grounded.
  get inMomentumJump(): boolean {
    return this.momentumAirJump;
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
  // Momentum is kept while holding the wall (owner, 2026-10-22): a bounce restores it
  // (see launch); letting go any other way (pushing away, landing) loses it.
  setWallGrab(side: 1 | -1 | null): void {
    const wasHolding = this.wallSide !== null;
    this.wallSide = side;
    if (side) {
      this.wallJumpUntil = 0;
      this.trickJump = false;
      this.momentumAirJump = false;
      if (!wasHolding) this.wallMomentum = this.momentum;
    } else if (wasHolding) {
      this.resetMomentum();
    }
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
    if (this.grounded) {
      this.launched = false;
      this.trickJump = false;
      this.momentumAirJump = false;
    }
    // Momentum is frozen while holding a wall (pressing into it isn't "running into something").
    if (!locked && !this.wallSide) this.updateMomentum(intent.move, dt, now);
    if (!locked) {
      // Walking speed plus momentum: up to MOMENTUM.runSpeed at full run. The speed
      // carries through the air until the pet lands or turns around.
      const speed = MOVEMENT.runSpeed + this.momentum * Math.max(0, MOMENTUM.runSpeed - MOVEMENT.runSpeed);
      const target = intent.move * speed;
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
      // Momentum raises the jump, and chained momentum jumps raise it more, up to
      // MOMENTUM.maxJumpMultiplier times the normal height (velocity grows by the
      // square root). With no momentum the jump is unchanged. Jumping off a rising
      // platform keeps its upward speed.
      const m = MOMENTUM;
      const isMomentumJump = this.momentum >= m.chainFrom;
      const chained = isMomentumJump && this.lastJumpWasMomentum && now - this.landedAt <= m.chainWindowMs;
      this.chain = chained ? this.chain + 1 : 0;
      this.lastJumpWasMomentum = isMomentumJump;
      this.lastMultiplier = Math.min(m.maxJumpMultiplier, 1 + this.momentum * (m.jumpBoost + m.chainBoost * this.chain));
      body.setVelocityY(-MOVEMENT.jumpVelocity * Math.sqrt(this.lastMultiplier) + Math.min(0, support?.vy ?? 0));
      this.trickJump = this.momentum >= MOMENTUM.tricksAt;
      this.momentumAirJump = isMomentumJump;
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
    // Steers and brakes like a normal jump (letting go slows the pet), so landing on
    // the platform above stays easy at momentum speeds.
    this.launched = false;
    // Launches keep the midair animation (GAME_DESIGN.md §3).
    this.trickJump = false;
    this.momentumAirJump = false;
  }

  // Launch the pet (wall bounce) and keep the horizontal push from being
  // overridden by input for lockMs.
  // A wall bounce keeps the momentum the pet had when it grabbed the wall, now
  // heading away from it, so the next jump after landing stays boosted.
  launch(vx: number, vy: number, lockMs: number): void {
    this.body.setVelocity(vx, vy);
    if (vx !== 0) this.facing = vx > 0 ? 1 : -1;
    this.horizontalLockUntil = this.scene.time.now + lockMs;
    this.launched = true;
    this.trickJump = false;
    this.momentumAirJump = false;
    this.momentum = this.wallMomentum;
    this.momentumDir = vx > 0 ? 1 : vx < 0 ? -1 : 0;
    this.wallMomentum = 0;
  }

  // Momentum builds while running one way on the ground, survives a landing for
  // MOMENTUM.keepMs so a quick re-jump keeps it, and resets when the pet stops,
  // turns around, or runs into something. A wall bounce carries it (see launch).
  private updateMomentum(move: -1 | 0 | 1, dt: number, now: number): void {
    const body = this.body;
    const grounded = this.grounded;
    if (grounded && !this.wasGrounded) {
      this.keepUntil = now + MOMENTUM.keepMs;
      this.landedAt = now;
    }
    this.wasGrounded = grounded;
    const blocked = (move < 0 && body.blocked.left) || (move > 0 && body.blocked.right);
    if (blocked || (move !== 0 && this.momentumDir !== 0 && move !== this.momentumDir)) {
      // Ran into something, or turned around (on the ground or in the air).
      this.resetMomentum();
      this.momentumDir = move;
      return;
    }
    if (!grounded) return; // in the air, momentum carries unchanged
    if (move !== 0) {
      this.momentumDir = move;
      this.momentum = Math.min(1, this.momentum + (dt * 1000) / MOMENTUM.rampMs);
    } else if (now > this.keepUntil) {
      this.resetMomentum();
    }
  }

  private resetMomentum(): void {
    this.momentum = 0;
    this.momentumDir = 0;
    this.chain = 0;
    this.lastJumpWasMomentum = false;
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
    // A tricks jump plays the flip while rising and at the apex, then the normal fall.
    const state = selectPetAnimState(!airborne, vx, vy);
    this.play(this.trickJump && airborne && state !== 'fall' ? 'trick' : state);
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
