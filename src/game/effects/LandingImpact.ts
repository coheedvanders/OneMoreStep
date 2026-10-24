import Phaser from 'phaser';
import { EFFECT_DEPTH, LANDING_IMPACT } from '../config/effectsConfig';
import { colorOf } from '../ui/hudFont';
import { prepareEffects, type EffectVisual } from './effectAtlas';

// The dust of a combo landing's impact (owner, 2026-10-24; LANDING_IMPACT): a sprinkle
// of the world's dust puffs flung out from the feet in an upward fan, falling back,
// shrinking and fading, more and farther for each floor the landing gained, warmer in
// colour; bigger tiers add a few sparkle bursts (the motes' burst). Pooled sprites from
// the world's effect atlas, so no texture is made while playing. Visual only: the
// squash and the thump are the pet's and the camera's.

interface Bit {
  sprite: Phaser.GameObjects.Sprite;
  born: number;
  vx: number;
  vy: number;
  baseScale: number;
}

export class LandingImpact {
  private readonly dust: EffectVisual | undefined;
  private readonly sparkle: EffectVisual | undefined;
  private readonly free: Phaser.GameObjects.Sprite[] = [];
  private readonly live: Bit[] = [];
  private readonly sparkles: Phaser.GameObjects.Sprite[] = [];

  constructor(private readonly scene: Phaser.Scene) {
    const visuals = prepareEffects(scene);
    this.dust = visuals.walking ?? visuals.landing;
    this.sparkle = visuals.floatingCollide;
  }

  get liveCount(): number {
    return this.live.length;
  }

  // A landing at the feet (x, y) that gained `floors` floors (tiers 1, 2, 3, 4+).
  burst(now: number, x: number, y: number, floors: number): void {
    const cfg = LANDING_IMPACT;
    const tier = cfg.tiers[Math.max(1, Math.min(cfg.tiers.length, floors)) - 1];
    const visual = this.dust;
    if (visual) {
      const tint = colorOf(tier.tint);
      const baseScale = visual.spriteScale * (tier.size / Math.max(1, visual.displayWidth));
      for (let i = 0; i < tier.puffs && this.live.length < cfg.maxLive; i++) {
        // Evenly around the fan, with a little jitter, so it reads as a sprinkle.
        const a = Phaser.Math.DegToRad(Phaser.Math.Linear(cfg.fan[0], cfg.fan[1], (i + Math.random()) / tier.puffs));
        const speed = Phaser.Math.Between(tier.speed[0], tier.speed[1]);
        const sprite = this.free.pop() ?? this.scene.add.sprite(0, 0, visual.textureKey).setDepth(EFFECT_DEPTH.dust);
        sprite.setTexture(visual.textureKey).setOrigin(0.5, visual.originY).setPosition(x, y).setScale(baseScale).setAlpha(cfg.alpha).setTint(tint).setFlipX(Math.cos(a) < 0).setVisible(true);
        sprite.play(visual.animKey);
        this.live.push({ sprite, born: now, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, baseScale });
      }
    }
    const spark = this.sparkle;
    if (!spark) return;
    for (let i = 0; i < tier.sparkles; i++) {
      const sprite = this.sparkles.find((s) => !s.visible) ?? this.addSparkle(spark);
      const dx = Phaser.Math.Between(-cfg.sparkleSpread, cfg.sparkleSpread);
      sprite
        .setPosition(x + dx, y - Phaser.Math.Between(10, 40))
        .setScale(spark.spriteScale * (cfg.sparkleSize / Math.max(1, spark.displayWidth)))
        .setTint(colorOf(tier.tint))
        .setAlpha(1)
        .setVisible(true)
        .play(spark.animKey);
    }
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

  private addSparkle(spark: EffectVisual): Phaser.GameObjects.Sprite {
    const sprite = this.scene.add.sprite(0, 0, spark.textureKey).setOrigin(spark.originX, spark.originY).setDepth(EFFECT_DEPTH.dust).setVisible(false);
    sprite.on(Phaser.Animations.Events.ANIMATION_COMPLETE, () => sprite.setVisible(false));
    this.sparkles.push(sprite);
    return sprite;
  }
}
