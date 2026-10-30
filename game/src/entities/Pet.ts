import Phaser from 'phaser';
import { DOUBLE_JUMP } from '../config/abilityConfig';
import { JUMP_ASSIST, MOMENTUM, MOVEMENT, PET_BODY } from '../config/petConfig';
import { petContent } from '../content/content';
import type { PetSkill } from '../../../shared/src/content/schema';
import { petBehavior, type PetBehavior } from '../pets/index';
import type { Perch, SignatureSkill, SkillPet } from '../pets/skills';
import type { PetUltimateDef } from '../pets/ultimate';
import { petAnimations } from '../pets/petAnimations';
import { getPetVisual, petAnimKey } from '../pets/petAtlas';
import type { PetId } from '../pets/petIds';
import type { MoveIntent } from '../systems/InputController';
import { selectPetAnimState, type PetAnimState } from './petAnimState';

// What happened to the pet during the last move(), for the run's rules and effects:
// a jump from the ground (with its place in a momentum chain), a landing (whether its
// air time began with a momentum jump, and that jump's chain place), and a skill.
// `perch`: the jump left, or the landing was on, a skill's perch (Boba's carrot), which
// counts for nothing in the run's rules.
export interface PetFrameEvents {
  jumped: { chain: number; momentum: boolean; perch: boolean } | null;
  landed: { momentum: boolean; chain: number; perch: boolean } | null;
  skill: PetSkill | null;
}

// A moving surface the pet is standing on this frame (moving platforms).
export interface GroundSupport {
  vx: number;
  vy: number;
  top: number;
}

// The player's pet. Physics lives on an invisible zone with a fixed-size body
// (identical for every pet); the sprite only follows it. Animation reads the body's
// state and can never change the body, its size, or its movement.
//
// Pets differ only by their signature skill (owner, 2026-10-22/23; pet.json `skill`),
// on the skill button in midair, once per air time, and their ultimate (2026-10-25). Each
// pet's own code lives in its folder (pets/<id>/behavior.ts, skills.ts, ultimate.ts;
// pets/index.ts): Boba's carrot, a perch to stand on for 2 s; Choco's Pawquake, a stomp
// straight up. A skill is not a jump: it doesn't touch the momentum chain. Standing on a
// perch doesn't make the skill ready again; only a real landing does. The earned double
// jump (doubleJump, JUMP in midair) is separate from both.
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
  // A storm trap's stun (phase C): the time left, whether it keeps the momentum, and
  // the tint shown meanwhile (flickering when flickerMs > 0).
  private stunLeftMs = 0;
  // A landing squash (combo impacts): how much, when, for how long; the art's own scale.
  private squash = { amount: 0, at: -Infinity, ms: 1 };
  private baseScale = 1;
  private stunKeepsMomentum = false;
  private stunTint: number | null = null;
  private stunFlickerMs = 0;
  // A hurt blink (a bee's sting): the stun's length, how many times the pet fades out and
  // back in over it, and how far it fades; and whether the stun pauses the combo window.
  private stunMs = 0;
  private stunBlink: { count: number; alpha: number } | null = null;
  private stunPausesCombo = true;
  private tinted = false;
  private blinking = false;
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
  // While a floor combo is going (set by the run each frame): how much harder a mid-air
  // turn steers (COMBO_AIR_TURN, growing with the combo); such turns keep momentum.
  // 0: no combo.
  private comboTurnBoost = 0;
  private landedAt = -Infinity;
  private lastMultiplier = 1;
  // Momentum the pet had when it grabbed a wall; a wall bounce restores it.
  private wallMomentum = 0;
  // From a wall bounce until the next landing: that landing keeps the momentum whole
  // (owner, 2026-10-27; the bounce earned it), where any other landing cuts it.
  private bounceCarry = false;
  // The pet's own behaviour (its signature skill, from its module and pet.json) and the
  // skill's per-air-time state.
  private behavior: PetBehavior;
  private skillUsedThisAir = false;
  // Surfaces a skill put in the world (Boba's carrot), until they are gone.
  private perches: Perch[] = [];
  private onPerch = false;
  // Whether the pet was airborne at the end of the last move(), and what happened in it.
  private airborneBefore = false;
  private groundedAtFrameStart = true;
  // When a mushroom or wall bounce last launched the pet: no midair action on that frame.
  private forcedAt = -Infinity;
  private frame: PetFrameEvents = { jumped: null, landed: null, skill: null };

  constructor(
    private readonly scene: Phaser.Scene,
    x: number,
    feetY: number,
    pet: PetId,
  ) {
    this.pet = pet;
    this.behavior = this.behaviorOf(pet);
    this.collider = scene.add.zone(x, feetY - PET_BODY.height / 2, PET_BODY.width, PET_BODY.height);
    scene.physics.add.existing(this.collider);
    this.body = this.collider.body as Phaser.Physics.Arcade.Body;
    this.body.setSize(PET_BODY.width, PET_BODY.height);
    this.body.setCollideWorldBounds(true);
    this.body.setMaxVelocity(100000, MOVEMENT.maxFallSpeed);

    this.sprite = scene.add.sprite(x, feetY, '__DEFAULT').setDepth(5);
    this.applyVisual();
  }

  private behaviorOf(pet: PetId): PetBehavior {
    const content = petContent(pet);
    const behavior = petBehavior(pet, content.skill, content.ultimate);
    behavior.skill?.prepare?.(this.scene, content);
    return behavior;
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

  get petSkill(): PetSkill | null {
    return this.behavior.skill?.id ?? null;
  }

  // The skill itself (its effect is played by the run).
  get signatureSkill(): SignatureSkill | null {
    return this.behavior.skill;
  }

  // The pet's ultimate (the run makes and drives it), or null.
  get ultimate(): PetUltimateDef | null {
    return this.behavior.ultimate;
  }

  // What a skill may do to the pet (pets/skills.ts).
  private readonly skillPet: SkillPet = ((pet: Pet): SkillPet => ({
    get scene() {
      return pet.scene;
    },
    get body() {
      return pet.body;
    },
    get collider() {
      return pet.collider;
    },
    get facing() {
      return pet.facing;
    },
    face: (dir) => (pet.facing = dir),
    lockSteering: (ms) => (pet.horizontalLockUntil = pet.scene.time.now + ms),
    addPerch: (perch) => pet.perches.push(perch),
  }))(this);

  // Standing on a skill's perch (Boba's carrot) rather than real ground.
  get perched(): boolean {
    return this.grounded && this.onPerch;
  }

  // What happened in the last move() (valid until the next one).
  get events(): PetFrameEvents {
    return this.frame;
  }

  // Whether a midair action may fire now: airborne for the whole frame (not leaving
  // the ground this frame) and not holding a wall.
  get airborneForAction(): boolean {
    return !this.groundedAtFrameStart && !this.frame.jumped && !this.grounded && !this.wallSide && this.scene.time.now !== this.forcedAt;
  }

  // Whether the pet's skill is ready: it has one, not used yet in this air time.
  get skillReady(): boolean {
    return this.behavior.skill !== null && !this.skillUsedThisAir;
  }

  // Whether the skill can fire right now (lights the skill button): ready, airborne for
  // the whole frame, off walls, not on a launch frame, and not during a wall bounce's push.
  get skillUsable(): boolean {
    return this.skillReady && this.airborneForAction && this.scene.time.now >= this.horizontalLockUntil;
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

  // Caught by a storm trap (high-floor progression, phase C): no moving, jumping or skill
  // for `ms` (the scene clears the intent while `stunned`). A lightning freeze keeps the
  // momentum and its chain through it, so a quick jump afterwards is still boosted.
  // `blink`: the pet fades out and in `count` times over the stun (hurt, owner 2026-10-30);
  // `pausesCombo`: false when the combo window keeps running through it (a sting).
  stun(ms: number, opts: { keepMomentum: boolean; tint: number | null; flickerMs?: number; blink?: { count: number; alpha: number }; pausesCombo?: boolean }): void {
    this.stunLeftMs = Math.max(this.stunLeftMs, ms);
    this.stunMs = this.stunLeftMs;
    this.stunKeepsMomentum = opts.keepMomentum;
    this.stunTint = opts.tint;
    this.stunFlickerMs = opts.flickerMs ?? 0;
    this.stunBlink = opts.blink ?? null;
    this.stunPausesCombo = opts.pausesCombo ?? true;
  }

  get stunned(): boolean {
    return this.stunLeftMs > 0;
  }

  // Stunned in a way that pauses the combo window (a storm trap; a sting doesn't).
  get comboPaused(): boolean {
    return this.stunLeftMs > 0 && this.stunPausesCombo;
  }

  // Exhausted after an ultimate (owner, 2026-10-24): run speed and jump height scaled
  // (1 = normal). The double jump is weakened the same way.
  private weak = { move: 1, jump: 1 };

  setWeakness(move: number, jump: number): void {
    this.weak = { move, jump };
  }

  // Choco's wind ultimate: the sprite pale and see-through (visual only).
  private wind: { alpha: number; tint: number } | null = null;

  setWindForm(form: { alpha: number; tint: number } | null): void {
    this.wind = form;
    this.sprite.setAlpha(form ? form.alpha : 1);
  }

  // A wind dash: carried straight onto a platform (centre x, top), standing still there.
  dashTo(x: number, top: number): void {
    const body = this.body;
    if (x !== body.center.x) this.facing = x > body.center.x ? 1 : -1;
    body.reset(x, top - body.height / 2);
    // Standing there already: no landing next frame (it would end the combo the dash
    // just extended), and the physics step keeps it on the top from here.
    body.blocked.down = true;
    this.airborneBefore = false;
    this.wasGrounded = true;
    this.support = null;
    this.trickJump = false;
    this.launched = false;
  }

  // A landing impact (owner, 2026-10-24): the sprite squashes `amount` (wider and
  // shorter, its feet planted) and springs back over `ms`. Visual only.
  squashOnLanding(amount: number, ms: number): void {
    this.squash = { amount, at: this.scene.time.now, ms: Math.max(1, ms) };
  }

  // A wall pusher's arm (high-floor progression, phase D): pushed away at `speed` (at
  // least), with its own steering held off for `lockMs` so it can't walk back into it.
  shove(dir: 1 | -1, speed: number, lockMs: number): void {
    if (dir * this.body.velocity.x < speed) this.body.setVelocityX(dir * speed);
    this.horizontalLockUntil = Math.max(this.horizontalLockUntil, this.scene.time.now + lockMs);
  }

  // Set each frame, before move(): the mid-air turn boost of the combo going (0: none).
  setComboTurn(boost: number): void {
    this.comboTurnBoost = boost;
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
    const { frames, fps } = petAnimations(this.pet).wallJump;
    this.wallJumpUntil = this.scene.time.now + (frames.length / fps) * 1000;
  }

  // Swap the artwork only; the body, position, and velocity stay exactly as they are.
  setPet(pet: PetId): void {
    if (pet === this.pet) return;
    this.pet = pet;
    this.behavior = this.behaviorOf(pet);
    this.applyVisual();
  }

  // Apply the player's intent to the body. Called once per frame before syncVisual.
  move(intent: MoveIntent, dt: number): void {
    const body = this.body;
    const support = this.support;
    const now = this.scene.time.now;
    const locked = now < this.horizontalLockUntil;
    const stunned = this.stunLeftMs > 0;
    if (stunned) {
      this.stunLeftMs -= dt * 1000;
      // Out of a lightning freeze: like a fresh landing, so a quick jump keeps the momentum.
      if (this.stunLeftMs <= 0 && this.stunKeepsMomentum) {
        this.keepUntil = now + MOMENTUM.keepMs;
        this.landedAt = now;
      }
    }
    body.setMaxVelocity(100000, MOVEMENT.maxFallSpeed);
    // Perches age with run time; gone ones drop out.
    this.onPerch = this.perches.some((p) => p.holds(body));
    this.perches = this.perches.filter((p) => p.update(dt * 1000));
    // A landing: note how its air time began before that is cleared below.
    this.frame = { jumped: null, landed: null, skill: null };
    this.groundedAtFrameStart = this.grounded;
    if (this.groundedAtFrameStart) {
      if (this.airborneBefore) this.frame.landed = { momentum: this.momentumAirJump, chain: this.chain, perch: this.onPerch };
      // Only real ground makes the skill ready again (a perch isn't).
      if (!this.onPerch) this.skillUsedThisAir = false;
    }
    if (this.grounded) {
      this.launched = false;
      this.trickJump = false;
      this.momentumAirJump = false;
    }
    // Momentum is frozen while holding a wall (pressing into it isn't "running into something").
    if (!locked && !this.wallSide && !(stunned && this.stunKeepsMomentum)) this.updateMomentum(intent.move, dt, now);
    if (!locked) {
      // Walking speed plus momentum: up to MOMENTUM.runSpeed at full run. The speed
      // carries through the air until the pet lands or turns around.
      const speed = (MOVEMENT.runSpeed + this.momentum * Math.max(0, MOMENTUM.runSpeed - MOVEMENT.runSpeed)) * this.weak.move;
      const target = intent.move * speed;
      if (this.grounded) {
        // On a moving platform, walk relative to it.
        body.setVelocityX(target + (support?.vx ?? 0));
      } else if (intent.move !== 0 || !this.launched) {
        // In the air, steer toward the held direction. With none held, a normal jump
        // slows by airBrake; a launch keeps its momentum so it carries.
        const vx = body.velocity.x;
        const reversing = intent.move !== 0 && Math.sign(vx) === -intent.move;
        const boost = reversing && this.comboTurnBoost > 0 ? this.comboTurnBoost : 1;
        const step = (intent.move !== 0 ? MOVEMENT.airAcceleration * boost : MOVEMENT.airBrake) * dt;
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
      body.setVelocityY(-MOVEMENT.jumpVelocity * Math.sqrt(this.lastMultiplier * this.weak.jump) + Math.min(0, support?.vy ?? 0));
      this.trickJump = this.momentum >= MOMENTUM.tricksAt;
      this.momentumAirJump = isMomentumJump;
      this.support = null;
      this.jumpedSinceGrounded = true;
      this.jumpQueuedAt = -Infinity;
      this.frame.jumped = { chain: this.chain, momentum: isMomentumJump, perch: this.onPerch };
    } else if (support) {
      // Ride the platform: match its vertical speed and sit exactly on its top, so a
      // descending platform can't leave the pet briefly falling (and flickering).
      body.setVelocityY(support.vy);
      body.position.y = support.top - body.height;
      body.updateCenter();
    }
    // The signature skill: the skill button, airborne, once per air time.
    const skill = this.behavior.skill;
    if (skill && intent.skillPressed && this.skillUsable) {
      skill.fire(this.skillPet, intent.move);
      this.skillUsedThisAir = true;
      this.trickJump = false;
      this.frame.skill = skill.id;
    }
    this.airborneBefore = !this.grounded;
  }

  // The earned double jump: a fresh normal-height jump in midair. The caller checks
  // and spends the charges; this refuses on the ground, on a wall, or on the frame of
  // a mushroom or wall-bounce launch.
  doubleJump(): boolean {
    if (!this.airborneForAction) return false;
    this.body.setVelocityY(-DOUBLE_JUMP.jumpVelocity * Math.sqrt(this.weak.jump));
    this.support = null;
    this.trickJump = false;
    return true;
  }

  // Boba's rocket ultimate: a boost straight up at `speed` (never slowing a faster rise);
  // she steers and brakes as in a normal jump.
  rocketBoost(speed: number): void {
    this.body.setVelocityY(Math.min(this.body.velocity.y, -speed));
    this.support = null;
    this.launched = false;
    this.trickJump = false;
    this.momentumAirJump = false;
  }

  // Straight upward launch (bouncy mushroom); horizontal speed is left as it is.
  bounceUp(vy: number): void {
    this.body.setVelocityY(-vy);
    this.support = null;
    this.forcedAt = this.scene.time.now;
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
  // heading away from it, so the next jump after landing stays boosted (the landing
  // doesn't cut it; the chain starts over).
  launch(vx: number, vy: number, lockMs: number): void {
    this.body.setVelocity(vx, vy);
    this.forcedAt = this.scene.time.now;
    if (vx !== 0) this.facing = vx > 0 ? 1 : -1;
    this.horizontalLockUntil = this.scene.time.now + lockMs;
    this.launched = true;
    this.trickJump = false;
    this.momentumAirJump = false;
    this.momentum = this.wallMomentum;
    this.momentumDir = vx > 0 ? 1 : vx < 0 ? -1 : 0;
    this.wallMomentum = 0;
    // Carried through the landing, but as a fresh start of a chain (owner, 2026-10-27).
    this.bounceCarry = true;
    this.chain = 0;
    this.lastJumpWasMomentum = false;
  }

  // Momentum builds while running one way on the ground, is cut to MOMENTUM.landingKeep
  // by a landing, survives for MOMENTUM.keepMs after it, and resets when the pet stops,
  // turns around, or runs into something. A wall bounce carries it (see launch).
  private updateMomentum(move: -1 | 0 | 1, dt: number, now: number): void {
    const body = this.body;
    const grounded = this.grounded;
    if (grounded && !this.wasGrounded) {
      this.keepUntil = now + MOMENTUM.keepMs;
      this.landedAt = now;
      // A landing takes most of the speed away (owner, 2026-10-27), so a jump pressed
      // right after it is no longer an automatic momentum jump; running on rebuilds it.
      // A wall bounce's landing keeps it: the bounce is the skill that earned it (its
      // chain was reset by the bounce, so the next jump is one momentum jump, not 2×).
      if (!this.bounceCarry) this.momentum *= MOMENTUM.landingKeep;
      this.bounceCarry = false;
    }
    this.wasGrounded = grounded;
    const blocked = (move < 0 && body.blocked.left) || (move > 0 && body.blocked.right);
    const turned = move !== 0 && this.momentumDir !== 0 && move !== this.momentumDir;
    if (turned && !blocked && !grounded && this.comboTurnBoost > 0) {
      // A mid-air turn during a combo keeps the momentum, now heading the new way.
      this.momentumDir = move;
      return;
    }
    if (blocked || turned) {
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
    // Celebrating (the atlas found): its own animation, nothing else.
    if (this.celebrating) return;
    const sq = this.squash;
    const k = 1 - Math.min(1, (this.scene.time.now - sq.at) / sq.ms);
    const s = sq.amount * k * k;
    this.sprite.setScale(this.baseScale * (1 + s), this.baseScale * (1 - s));
    if (this.stunLeftMs > 0 && this.stunTint !== null) {
      const on = this.stunFlickerMs <= 0 || Math.floor(this.stunLeftMs / this.stunFlickerMs) % 2 === 0;
      if (on) this.sprite.setTint(this.stunTint);
      else this.sprite.clearTint();
      this.tinted = true;
    } else if (this.wind) {
      this.sprite.setTint(this.wind.tint);
      this.tinted = true;
    } else if (this.tinted) {
      this.sprite.clearTint();
      this.tinted = false;
    }
    // A hurt blink: smooth fades out and back in, `count` of them over the stun.
    const base = this.wind ? this.wind.alpha : 1;
    if (this.stunLeftMs > 0 && this.stunBlink) {
      const t = 1 - this.stunLeftMs / Math.max(1, this.stunMs);
      const k = 0.5 - 0.5 * Math.cos(t * this.stunBlink.count * Math.PI * 2);
      this.sprite.setAlpha(base * (1 - (1 - this.stunBlink.alpha) * k));
      this.blinking = true;
    } else if (this.blinking) {
      this.sprite.setAlpha(base);
      this.blinking = false;
    }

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

  // Finding a world's atlas (owner, 2026-10-26): the celebration plays once and holds
  // its last pose, from the pet's own art (pet.json `celebrate`); a pet without it keeps
  // its idle. Visual only; the run stops around it.
  private celebrating = false;

  celebrate(): void {
    const extra = getPetVisual(this.scene, this.pet).extra;
    const key = petAnimKey(this.pet, 'celebrate');
    if (!extra || !this.scene.anims.exists(key)) return;
    this.celebrating = true;
    this.sprite.clearTint().setAlpha(1);
    this.sprite.setTexture(extra.textureKey).setOrigin(extra.originX, extra.originY);
    this.baseScale = extra.spriteScale;
    this.sprite.setScale(extra.spriteScale);
    this.sprite.play(key);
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
    this.baseScale = visual.spriteScale;
    this.sprite.setScale(visual.spriteScale);
    const state = this.animState;
    this.animState = null;
    if (state) this.play(state);
  }
}
