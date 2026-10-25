import Phaser from 'phaser';
import { EFFECT_DEPTH, LANDING_IMPACT } from '../config/effectsConfig';
import { RUN } from '../config/runConfig';
import { WORLD_WIDTH } from '../../../shared/src/levels/climb';
import { colorOf, ensureHudFont, hudText } from '../ui/hudFont';
import { prepareEffects, type EffectVisual } from './effectAtlas';

// A combo landing's impact (owner, 2026-10-24; LANDING_IMPACT): dust bursting up along
// the whole top of the platform landed on, more and higher for each floor gained,
// warmer in colour, with a few sparkles on bigger tiers; and, for a skip of 2+ floors,
// a big "+n FLOORS!" punching in above the pet. Pooled sprites from the world's effect
// atlas and HUD-font text, so nothing new is made while playing. Visual only: the
// squash and the shake are the pet's and the camera's.

interface Bit {
  sprite: Phaser.GameObjects.Sprite;
  born: number;
  vx: number;
  vy: number;
  baseScale: number;
}

// One tier's values, stretched for floors past the last tier.
export function impactFor(floors: number) {
  const cfg = LANDING_IMPACT;
  const tier = cfg.tiers[Math.max(1, Math.min(cfg.tiers.length, floors)) - 1];
  const extra = Math.max(0, Math.min(cfg.beyond.max, floors - cfg.tiers.length));
  const b = cfg.beyond;
  return {
    ...tier,
    puffs: tier.puffs + extra * b.puffs,
    rise: [tier.rise[0] + extra * b.risePx, tier.rise[1] + extra * b.risePx] as const,
    shakePx: tier.shakePx + extra * b.shakePx,
    shakeMs: tier.shakeMs + extra * b.shakeMs,
    prompt: tier.prompt > 0 ? tier.prompt + extra * b.prompt : 0,
  };
}

export class LandingImpact {
  private readonly dust: EffectVisual | undefined;
  private readonly sparkle: EffectVisual | undefined;
  private readonly free: Phaser.GameObjects.Sprite[] = [];
  private readonly live: Bit[] = [];
  private readonly sparkles: Phaser.GameObjects.Sprite[] = [];
  private readonly prompt: Phaser.GameObjects.BitmapText;

  constructor(private readonly scene: Phaser.Scene) {
    const visuals = prepareEffects(scene);
    this.dust = visuals.walking ?? visuals.landing;
    this.sparkle = visuals.floatingCollide;
    ensureHudFont(scene);
    this.prompt = hudText(scene, '', 60).setOrigin(0.5, 1).setDepth(EFFECT_DEPTH.dust + 3).setVisible(false);
  }

  get liveCount(): number {
    return this.live.length;
  }

  // A landing that gained `floors` floors, on a platform whose top spans left..right at
  // world y `top`; (x, headY) is the pet's centre and head, for the prompt.
  burst(now: number, surface: { left: number; right: number; top: number }, x: number, headY: number, floors: number): void {
    const cfg = LANDING_IMPACT;
    const tier = impactFor(floors);
    const visual = this.dust;
    if (visual) {
      const tint = colorOf(tier.tint);
      const baseScale = visual.spriteScale * (tier.size / Math.max(1, visual.displayWidth));
      const width = Math.max(1, surface.right - surface.left);
      for (let i = 0; i < tier.puffs && this.live.length < cfg.maxLive; i++) {
        // Spread evenly along the platform's top, a little jitter, each shot up.
        const px = surface.left + ((i + 0.2 + Math.random() * 0.6) / tier.puffs) * width;
        const vy = -Phaser.Math.Between(tier.rise[0], tier.rise[1]);
        const vx = Phaser.Math.Between(-cfg.sideways, cfg.sideways);
        const sprite = this.free.pop() ?? this.scene.add.sprite(0, 0, visual.textureKey).setDepth(EFFECT_DEPTH.dust);
        sprite.setTexture(visual.textureKey).setOrigin(0.5, visual.originY).setPosition(px, surface.top).setScale(baseScale).setAlpha(cfg.alpha).setTint(tint).setFlipX(vx < 0).setVisible(true);
        sprite.play(visual.animKey);
        this.live.push({ sprite, born: now, vx, vy, baseScale });
      }
    }
    const spark = this.sparkle;
    if (spark) {
      for (let i = 0; i < tier.sparkles; i++) {
        const sprite = this.sparkles.find((s) => !s.visible) ?? this.addSparkle(spark);
        sprite
          .setPosition(Phaser.Math.Between(surface.left, surface.right), surface.top - Phaser.Math.Between(20, 70))
          .setScale(spark.spriteScale * (cfg.sparkleSize / Math.max(1, spark.displayWidth)))
          .setTint(colorOf(tier.tint))
          .setAlpha(1)
          .setVisible(true)
          .play(spark.animKey);
      }
    }
    if (tier.prompt > 0) this.showPrompt(floors, tier.prompt, x, headY);
  }

  update(now: number, dtMs: number): void {
    const cfg = LANDING_IMPACT;
    const dt = dtMs / 1000;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const b = this.live[i];
      const t = (now - b.born) / cfg.lifeMs;
      if (t >= 1) {
        b.sprite.stop().setVisible(false);
        this.free.push(b.sprite);
        this.live.splice(i, 1);
        continue;
      }
      b.vy += cfg.gravity * dt;
      b.sprite.x += b.vx * dt;
      b.sprite.y += b.vy * dt;
      b.sprite.setAlpha(cfg.alpha * (1 - t * t)).setScale(b.baseScale * (1 - (1 - cfg.endScale) * t));
    }
  }

  // "+n FLOORS!" punching in above the pet, then rising and fading. A new one replaces it.
  private showPrompt(floors: number, size: number, x: number, headY: number): void {
    const cfg = LANDING_IMPACT;
    const text = this.prompt;
    const tweens = this.scene.tweens;
    tweens.killTweensOf(text);
    text.setText(RUN.copy.floorsSkipped(floors)).setFontSize(size).setTint(colorOf(floors >= cfg.tiers.length ? cfg.promptColor.big : cfg.promptColor.small));
    // Kept inside the world's width.
    const half = text.width / 2 + 12;
    const y = headY - cfg.promptAbovePx;
    text.setPosition(Phaser.Math.Clamp(x, half, WORLD_WIDTH - half), y).setScale(cfg.promptPunch).setAlpha(1).setVisible(true);
    tweens.add({ targets: text, scale: 1, duration: 220, ease: 'Back.Out' });
    tweens.add({ targets: text, y: y - cfg.promptRisePx, alpha: 0, delay: cfg.promptHoldMs, duration: cfg.promptFadeMs, ease: 'Quad.In', onComplete: () => text.setVisible(false) });
  }

  private addSparkle(spark: EffectVisual): Phaser.GameObjects.Sprite {
    const sprite = this.scene.add.sprite(0, 0, spark.textureKey).setOrigin(spark.originX, spark.originY).setDepth(EFFECT_DEPTH.dust).setVisible(false);
    sprite.on(Phaser.Animations.Events.ANIMATION_COMPLETE, () => sprite.setVisible(false));
    this.sparkles.push(sprite);
    return sprite;
  }
}
