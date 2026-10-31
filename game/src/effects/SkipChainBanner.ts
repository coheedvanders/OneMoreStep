import Phaser from 'phaser';
import { SKIP_CHAIN } from '../config/skipChainConfig';
import { setting } from '../state/settingsStore';
import { reducedMotion, skipChainLook, type ResolvedSkipReward, type SkipChainLook } from '../state/skipChain';
import { prepareEffects, type EffectVisual } from './effectAtlas';
import { colorOf, ensureHudFont, hudText } from '../ui/hudFont';

// The floor-skip chain reward's moment (owner, 2026-10-31; config/skipChainConfig.ts): the
// reward's words at the top centre, fixed to the screen above the play, in the HUD font.
// It pops in (from 70%, overshooting, settling), shakes once, holds, then floats up and
// fades; the world's own sparkle effect flies out from it, a POWER SURGE bursts up from
// below its place and a MOMENTUM BURST turns sun rays behind it. Presentation only: it
// never takes input or touches the run. One instance: a new reward replaces the running
// one at once. Everything runs off one counter tween, so stopping it stops it all.

const DEPTH = 131; // just above the run HUD (130)

interface Spark {
  sprite: Phaser.GameObjects.Sprite;
  dx: number;
  dy: number;
  started: boolean;
}

export class SkipChainBanner {
  private readonly text: Phaser.GameObjects.BitmapText;
  private readonly rays: Phaser.GameObjects.Graphics;
  private readonly sparkle: EffectVisual | undefined;
  private readonly sparks: Spark[] = [];
  private activeSparks = 0; // the first this many take part in the current show
  private anim?: Phaser.Tweens.Tween;
  private x = 0;
  private y = 0;
  private maxWidth = 600;
  private readonly systemReduced: MediaQueryList | null;

  constructor(private readonly scene: Phaser.Scene) {
    ensureHudFont(scene);
    this.text = hudText(scene, '', SKIP_CHAIN.place.size).setOrigin(0.5).setScrollFactor(0).setDepth(DEPTH).setVisible(false);
    this.rays = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH - 0.5).setVisible(false);
    this.sparkle = prepareEffects(scene).floatingCollide;
    this.systemReduced = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.stop());
  }

  // `top`: the first free row under the device's safe area.
  layout(width: number, top: number): void {
    this.x = width / 2;
    this.y = top + SKIP_CHAIN.place.belowTopPx;
    this.maxWidth = width * SKIP_CHAIN.place.maxWidthShare;
  }

  show(reward: ResolvedSkipReward): void {
    this.stop();
    const look = skipChainLook(reward, SKIP_CHAIN, reducedMotion(SKIP_CHAIN.reducedMotion, this.systemReduced?.matches ?? false));
    const t = reward.timing;
    const text = this.text.setText(reward.text).setTint(colorOf(reward.color)).setScale(1);
    // Never wider than the screen allows (a long word on a narrow phone).
    const fit = Math.min(1, this.maxWidth / Math.max(1, text.width));
    text.setPosition(this.x, this.y).setAlpha(0).setVisible(true);
    this.prepareSparks(look);
    if (look.rays) this.drawRays();
    this.playSound(reward);
    const impactAt = t.popMs;
    const holdEnd = t.popMs + t.shakeMs + t.holdMs;
    const total = holdEnd + t.fadeMs;
    this.anim = this.scene.tweens.addCounter({
      from: 0,
      to: total,
      duration: Math.max(1, total),
      onUpdate: (tw) => this.frame(tw.getValue() ?? 0, look, t, fit, impactAt, holdEnd),
      onComplete: () => this.stop(),
    });
  }

  // Every running piece hidden and the tween gone (a replacement, the end, the scene's shutdown).
  stop(): void {
    this.anim?.remove();
    this.anim = undefined;
    if (!this.text.scene) return; // already destroyed with the scene
    this.text.setVisible(false);
    this.rays.setVisible(false);
    for (const s of this.sparks) s.sprite.stop().setVisible(false);
  }

  private frame(e: number, look: SkipChainLook, t: ResolvedSkipReward['timing'], fit: number, impactAt: number, holdEnd: number): void {
    const text = this.text;
    const ease = Phaser.Math.Easing;
    let x = this.x;
    let y = this.y;
    let scale = 1;
    let alpha = 1;
    if (e < impactAt) {
      // Pop: popFrom → peak (60% of the time) → 1, rising from below for a burst.
      const u = e / Math.max(1, t.popMs);
      scale = u < 0.6 ? Phaser.Math.Linear(look.popFrom, look.peak, ease.Quadratic.Out(u / 0.6)) : Phaser.Math.Linear(look.peak, 1, ease.Quadratic.InOut((u - 0.6) / 0.4));
      y += look.risePx * (1 - ease.Cubic.Out(u));
      alpha = look.reduced ? u : Math.min(1, u * 3);
    } else if (e < impactAt + t.shakeMs) {
      // Impact: one short sideways shake, dying out, and a little squash bounce.
      const u = (e - impactAt) / Math.max(1, t.shakeMs);
      x += Math.sin(u * SKIP_CHAIN.shakeCycles * Math.PI * 2) * look.shakePx * (1 - u);
      scale = 1 + (look.peak - 1) * 0.25 * Math.sin(u * Math.PI) * (1 - u);
    } else if (e >= holdEnd) {
      // Float up and fade out.
      const u = Math.min(1, (e - holdEnd) / Math.max(1, t.fadeMs));
      y -= look.floatPx * ease.Quadratic.Out(u);
      alpha = 1 - u;
    }
    text.setPosition(x, y).setScale(scale * fit).setAlpha(alpha);
    if (e >= impactAt) this.frameEffects(e - impactAt, holdEnd + t.fadeMs - impactAt, look);
  }

  // Sparkles fly out from the text and rays turn behind it, from the impact to the end.
  private frameEffects(e: number, span: number, look: SkipChainLook): void {
    const u = Math.min(1, e / Math.max(1, span));
    const out = Phaser.Math.Easing.Cubic.Out(Math.min(1, u * 1.6));
    for (let i = 0; i < this.activeSparks; i++) {
      const s = this.sparks[i];
      if (!s.started) {
        s.started = true;
        s.sprite.setVisible(true).play(this.sparkle!.animKey);
      }
      s.sprite.setPosition(this.x + s.dx * out, this.y + s.dy * out);
    }
    if (look.rays) {
      const r = SKIP_CHAIN.rays;
      this.rays
        .setVisible(true)
        .setPosition(this.x, this.y)
        .setScale(Phaser.Math.Easing.Back.Out(Math.min(1, u * 3)))
        .setRotation(u * r.turn * Math.PI)
        .setAlpha(r.alpha * (u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3));
    }
  }

  private prepareSparks(look: SkipChainLook): void {
    const spark = this.sparkle;
    this.activeSparks = spark ? look.particles : 0;
    if (!spark) return;
    const [near, far] = SKIP_CHAIN.particleSpreadPx;
    for (let i = 0; i < look.particles; i++) {
      const s = this.sparks[i] ?? this.addSpark(spark);
      // Evenly round the text, a little random; flatter, since the words are wide.
      const angle = (i / look.particles) * Math.PI * 2 + Phaser.Math.FloatBetween(-0.3, 0.3);
      const dist = Phaser.Math.Between(near, far);
      s.dx = Math.cos(angle) * dist * 1.6;
      s.dy = Math.sin(angle) * dist * 0.6;
      s.started = false;
      s.sprite.setPosition(this.x, this.y).setScale(spark.spriteScale * (70 / Math.max(1, spark.displayWidth))).setAlpha(1).setVisible(false);
    }
  }

  private addSpark(spark: EffectVisual): Spark {
    const sprite = this.scene.add.sprite(0, 0, spark.textureKey).setOrigin(spark.originX, spark.originY).setScrollFactor(0).setDepth(DEPTH - 0.25).setVisible(false);
    sprite.on(Phaser.Animations.Events.ANIMATION_COMPLETE, () => sprite.setVisible(false));
    const s = { sprite, dx: 0, dy: 0, started: false };
    this.sparks.push(s);
    return s;
  }

  // Soft sun rays (the new-best moment's colour), drawn once per show.
  private drawRays(): void {
    const r = SKIP_CHAIN.rays;
    const g = this.rays.clear().fillStyle(r.color, 1);
    const half = Math.PI / r.count / 2;
    for (let i = 0; i < r.count; i++) {
      const a = (i / r.count) * Math.PI * 2;
      g.fillTriangle(0, 0, Math.cos(a - half) * r.radiusPx, Math.sin(a - half) * r.radiusPx, Math.cos(a + half) * r.radiusPx, Math.sin(a + half) * r.radiusPx);
    }
    this.rays.setScale(0);
  }

  // The level's sound, if the config, the menu's switch and a loaded sound allow it (the
  // game has no audio yet, so this stays silent).
  private playSound(reward: ResolvedSkipReward): void {
    const key = SKIP_CHAIN.soundKeys[reward.intensity - 1];
    if (!reward.sound || !key || !setting('sound') || !this.scene.cache.audio.exists(key)) return;
    this.scene.sound.play(key);
  }
}
