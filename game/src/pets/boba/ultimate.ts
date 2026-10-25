import Phaser from 'phaser';
import { ROCKET } from '../../config/abilityConfig';
import { MOVEMENT } from '../../config/petConfig';
import { loadImage, textureKey } from '../../content/content';
import { bakeFrames } from '../../ui/bakeFrames';
import type { PetUltimateDef } from '../ultimate';

// Boba's ultimate, the rocket (owner, 2026-10-25; ROCKET): for 5 s she wears a carrot
// rocket on her back. Every tap boosts her up towards a platform 1–4 floors above (picked
// like Choco's dashes), just enough to clear it; she steers as in any jump, so landing on
// it is up to her and a boost can miss. Each boost plays the rocket's flame up (poses 2 →
// 6) and lets it die down again (6 → 2), the boost weakening; between boosts a small
// flame in the air, none on the ground. The art is her pet.json `ultimateArt`, baked small
// once. Visual only, apart from the boost's upward speed.

const BAKED = 'ultimate:rocket';
const DEPTH = 4.9; // just behind the pet (5)
// Measured peaks vs theory (TECH_STACK: 199 of 208 px), so a boost isn't short.
const JUMP_EFFICIENCY = 199 / 208;

export const rocket: PetUltimateDef = {
  id: 'rocket',
  load(scene, pet) {
    if (pet.ultimateArt && !scene.textures.exists(BAKED)) loadImage(scene, pet.ultimateArt.image);
  },
  create(host) {
    const { scene, pet } = host;
    const art = host.content.ultimateArt;
    const frameTop = art ? art.frames[0][1] : 0;
    const frameH = art ? art.frames[0][3] - frameTop : 1;
    const scale = art ? ROCKET.bodyHeight / (art.nozzle - art.top) : 1;
    let sprite: Phaser.GameObjects.Image | null = null;
    if (art && (scene.textures.exists(BAKED) || scene.textures.exists(textureKey(art.image)))) {
      bakeFrames(scene, textureKey(art.image), art.frames, BAKED, frameH * scale * 2, true);
      sprite = scene.add
        .image(0, 0, BAKED, '0')
        .setDepth(DEPTH)
        .setScale(0.5)
        .setOrigin(0.5, (art.nozzle - frameTop) / frameH)
        .setVisible(false);
    }
    let boostAt = -Infinity;
    let active = false;
    let fadeFrom = -Infinity;

    // The pose for the time since the last boost: up 1 → 5, hold, then back down to 1.
    const frameFor = (sinceMs: number, grounded: boolean): number => {
      const up = 5 * ROCKET.upMs;
      if (sinceMs < up) return 1 + Math.floor(sinceMs / ROCKET.upMs);
      if (sinceMs < up + ROCKET.holdMs) return 5;
      const down = Math.floor((sinceMs - up - ROCKET.holdMs) / ROCKET.downMs);
      if (down < 4) return 4 - down;
      return grounded ? 0 : ROCKET.idleFrame;
    };

    return {
      start() {
        active = true;
        boostAt = -Infinity;
        sprite?.setVisible(true).setAlpha(1);
        host.setFastFollow(true);
      },
      tap() {
        const target = host.skipTarget();
        if (!target) return;
        const b = pet.body;
        // Just enough to top out clearPx above the platform's top.
        const rise = Math.max(0, b.bottom - target.top + ROCKET.clearPx);
        const speed = Math.max(ROCKET.minSpeed, Math.sqrt((2 * MOVEMENT.gravity * rise) / JUMP_EFFICIENCY));
        pet.rocketBoost(speed);
        boostAt = scene.time.now;
      },
      end() {
        active = false;
        fadeFrom = scene.time.now;
        host.setFastFollow(false);
      },
      update(now) {
        if (!sprite) return;
        const b = pet.body;
        const facing = pet.facingDirection;
        if (!active) {
          const t = (now - fadeFrom) / 300;
          if (t >= 1) {
            sprite.setVisible(false);
            return;
          }
          sprite.setAlpha(1 - t);
        }
        sprite.setFrame(String(frameFor(now - boostAt, pet.grounded)));
        sprite.setPosition(b.center.x - facing * ROCKET.backPx, b.bottom - ROCKET.feetPx);
        sprite.setAngle(Phaser.Math.Clamp(b.velocity.x * ROCKET.tiltPerSpeed, -ROCKET.maxTilt, ROCKET.maxTilt));
      },
    };
  },
};
