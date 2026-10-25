import { EFFECT_DEPTH, PET_DUST } from '../config/effectsConfig';
import { MOMENTUM, PET_ANIM_THRESHOLDS } from '../config/petConfig';
import type { EffectPlayer } from '../effects/EffectPlayer';
import type { Pet } from '../entities/Pet';

// Landing and movement dust under the pet (owner, 2026-10-22). Works for any pet:
// it reads only the shared physics body and movement state, never the artwork.
// - Landing: `landing`, or `landingMultiplier` when the air time began with a
//   momentum jump (the existing momentum rule, MOMENTUM.chainFrom). Never both.
// - On the ground: `walking` puffs while walking, `running` plumes while running
//   (momentum at or above MOMENTUM.chainFrom, the same line that makes a jump a
//   momentum jump). Spaced by distance travelled, never every frame.
// - Jumping (2026-10-23): a puff where the feet leave the ground (the trail in the air
//   is StarTrail's).
// - Nothing else while standing still, airborne, or holding a wall.
export class PetEffects {
  private wasGrounded = true;
  private airborneSince = 0;
  // Distance left before the next puff; null while not moving on the ground.
  private untilPuff: number | null = null;

  constructor(
    private readonly effects: EffectPlayer,
    private readonly pet: Pet,
  ) {}

  // Call once per frame after the physics step and before pet.move(), so the
  // landing frame still knows how the jump began.
  update(now: number, dt: number): void {
    const pet = this.pet;
    const body = pet.body;
    // The jump happened in last frame's pet.move(), so its event is still there.
    const jump = pet.events.jumped;
    if (jump) this.takeOff(dt);
    if (!pet.grounded) {
      if (this.wasGrounded) this.airborneSince = now;
      this.wasGrounded = false;
      this.untilPuff = null;
      return;
    }

    if (!this.wasGrounded) {
      this.wasGrounded = true;
      if (now - this.airborneSince >= PET_DUST.minAirMs && this.roomFor()) {
        // A world without a momentum burst uses its normal puff; without either, none.
        const id = pet.inMomentumJump && this.effects.has('landingMultiplier') ? 'landingMultiplier' : 'landing';
        if (this.effects.has(id)) this.effects.playOnce(id, body.center.x, body.bottom + PET_DUST.sinkPx, { depth: EFFECT_DEPTH.dust });
      }
      return;
    }

    if (pet.holdingWall) return;
    const vx = pet.groundSpeedX;
    const speed = Math.abs(vx);
    if (speed <= PET_ANIM_THRESHOLDS.walkSpeed) {
      this.untilPuff = null;
      return;
    }
    const running = pet.momentumLevel >= MOMENTUM.chainFrom;
    this.untilPuff = (this.untilPuff ?? PET_DUST.firstPuffPx) - speed * dt;
    if (this.untilPuff > 0) return;
    this.untilPuff += running ? PET_DUST.runIntervalPx : PET_DUST.walkIntervalPx;
    if (!this.roomFor()) return;

    const dir = vx > 0 ? 1 : -1;
    const y = body.bottom + PET_DUST.sinkPx;
    if (running && this.effects.has('running')) {
      // The art faces right with its origin at the feet and the plume trailing left;
      // mirror it when running left so the plume trails right.
      this.effects.playOnce('running', body.center.x, y, { depth: EFFECT_DEPTH.dust, flipX: dir < 0 });
    } else if (!running && this.effects.has('walking')) {
      this.effects.playOnce('walking', body.center.x - dir * PET_DUST.walkBehindPx, y, { depth: EFFECT_DEPTH.dust });
    }
  }

  private takeOff(dt: number): void {
    const body = this.pet.body;
    const cfg = PET_DUST.jump;
    // Back to where the feet were when they left (the body has risen one frame since).
    const y = body.bottom - body.velocity.y * dt + PET_DUST.sinkPx;
    if (this.roomFor() && this.effects.has('landing')) {
      const puff = this.effects.playOnce('landing', body.center.x, y, { depth: EFFECT_DEPTH.dust });
      puff.setScale(puff.scaleX * cfg.takeOffScale).setAlpha(puff.alpha * cfg.takeOffAlpha);
    }
  }

  private roomFor(): boolean {
    return this.effects.liveCount < PET_DUST.maxLive;
  }
}
