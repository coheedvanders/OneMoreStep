import Phaser from 'phaser';
import { EFFECT_DEPTH, SKIP_FX } from '../config/effectsConfig';
import { colorOf, ensureHudFont, HUD_GLOW } from '../ui/hudFont';
import { prepareEffects, type EffectVisual } from './effectAtlas';

// Skip trails and the lightning strike (owner, 2026-10-24; SKIP_FX), part of a combo
// landing's impact. While the pet is in the air its path is recorded; when a landing
// gains 2 floors the path lights up with dust from the take-off to the landing, from 3
// floors with flames, and from 5 lightning strikes the platform too. Everything fades.
// Flames and lightning are drawn in code until there is art: the soft glow image
// tinted orange and red, and Graphics lines, so nothing new is made while playing. Visual only.

interface Point {
  x: number;
  y: number;
}

interface Puff {
  sprite: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image;
  born: number; // when it appears (staggered along the path)
  life: number;
  baseScale: number;
  vy: number;
  kind: 'dust' | 'outer' | 'core';
  alpha: number;
}

export class SkipEffects {
  private readonly dust: EffectVisual | undefined;
  private readonly sparkle: EffectVisual | undefined;
  private readonly path: Point[] = [];
  private wasGrounded = true;
  private readonly live: Puff[] = [];
  private readonly freeDust: Phaser.GameObjects.Sprite[] = [];
  private readonly freeGlow: Phaser.GameObjects.Image[] = [];
  private readonly bolts: Phaser.GameObjects.Graphics;
  private readonly strikeGlow: Phaser.GameObjects.Image;
  private readonly sparkles: Phaser.GameObjects.Sprite[] = [];
  private strike: { x: number; top: number; skyY: number; at: number; nextJag: number } | null = null;

  constructor(private readonly scene: Phaser.Scene) {
    const visuals = prepareEffects(scene);
    this.dust = visuals.walking ?? visuals.landing;
    this.sparkle = visuals.floatingCollide;
    ensureHudFont(scene); // bakes the glow image too
    // Behind the pet, like all its effects, so they never hide it.
    this.bolts = scene.add.graphics().setDepth(EFFECT_DEPTH.dust + 0.5);
    this.strikeGlow = scene.add.image(0, 0, HUD_GLOW).setDepth(EFFECT_DEPTH.dust + 0.5).setVisible(false);
  }

  get liveCount(): number {
    return this.live.length;
  }

  // Each frame: record the path while airborne (the feet), starting afresh at take-off.
  track(grounded: boolean, x: number, y: number): void {
    if (grounded) {
      this.wasGrounded = true;
      return;
    }
    if (this.wasGrounded) {
      this.wasGrounded = false;
      this.path.length = 0;
    }
    const last = this.path[this.path.length - 1];
    if (!last || Math.hypot(x - last.x, y - last.y) >= SKIP_FX.spacingPx) {
      if (this.path.length >= SKIP_FX.maxPoints) this.path.shift();
      this.path.push({ x, y });
    }
  }

  // A path set by hand: fast play's dash, a straight line from the feet at `from` to the
  // landing (its trail lights up like a jump's).
  setPath(from: Point, to: Point): void {
    this.path.length = 0;
    const steps = Math.min(SKIP_FX.maxPoints, Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / SKIP_FX.spacingPx)));
    for (let i = 0; i < steps; i++) this.path.push({ x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps });
  }

  // A combo landing that gained `floors` floors, on a platform whose top spans
  // left..right at world y `top`, the pet's feet at (x, y); `skyY` is the view's top
  // (where the lightning comes from).
  land(now: number, floors: number, x: number, y: number, surface: { left: number; right: number; top: number }, skyY: number): void {
    const points = [...this.path, { x, y }];
    if (floors >= SKIP_FX.flameFrom) this.flames(now, points);
    else if (floors >= SKIP_FX.dustFrom) this.dustTrail(now, points);
    if (floors >= SKIP_FX.lightningFrom) this.lightning(now, x, surface, skyY);
  }

  update(now: number, dtMs: number): void {
    const dt = dtMs / 1000;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i];
      const t = (now - p.born) / p.life;
      if (t < 0) continue; // not yet: it appears as the sweep reaches it
      if (t >= 1) {
        p.sprite.setVisible(false);
        if (p.kind === 'dust') this.freeDust.push(p.sprite as Phaser.GameObjects.Sprite);
        else this.freeGlow.push(p.sprite as Phaser.GameObjects.Image);
        this.live.splice(i, 1);
        continue;
      }
      if (!p.sprite.visible) {
        p.sprite.setVisible(true);
        if (p.kind === 'dust') (p.sprite as Phaser.GameObjects.Sprite).play(this.dust!.animKey);
      }
      p.sprite.y += p.vy * dt;
      const fade = 1 - t * t;
      if (p.kind === 'dust') {
        p.sprite.setAlpha(p.alpha * fade).setScale(p.baseScale * (1 - 0.4 * t));
      } else {
        // Yellow → orange → red as it burns out, shrinking.
        const colors = p.kind === 'core' ? SKIP_FX.flame.coreColors : SKIP_FX.flame.outerColors;
        const k = Math.min(colors.length - 1.001, t * (colors.length - 1));
        const c = Phaser.Display.Color.Interpolate.ColorWithColor(
          Phaser.Display.Color.IntegerToColor(colors[Math.floor(k)]),
          Phaser.Display.Color.IntegerToColor(colors[Math.floor(k) + 1]),
          1,
          k - Math.floor(k),
        );
        (p.sprite as Phaser.GameObjects.Image).setTint(Phaser.Display.Color.GetColor(c.r, c.g, c.b));
        p.sprite.setAlpha(p.alpha * fade).setScale(p.baseScale * (1 - 0.55 * t));
      }
    }
    this.updateLightning(now);
  }

  // Dust along the path, appearing from the take-off to the landing.
  private dustTrail(now: number, points: Point[]): void {
    const visual = this.dust;
    if (!visual) return;
    const cfg = SKIP_FX.dust;
    const baseScale = visual.spriteScale * (cfg.size / Math.max(1, visual.displayWidth));
    points.forEach((pt, i) => {
      if (this.live.length >= SKIP_FX.maxLive) return;
      const sprite = this.freeDust.pop() ?? this.scene.add.sprite(0, 0, visual.textureKey).setDepth(EFFECT_DEPTH.dust);
      sprite.setTexture(visual.textureKey).setOrigin(0.5, visual.originY).setPosition(pt.x, pt.y).setScale(baseScale).setAlpha(0).setTint(colorOf(cfg.tint)).setVisible(false);
      this.live.push({ sprite, born: now + this.delay(i, points.length), life: cfg.lifeMs, baseScale, vy: -cfg.risePx, kind: 'dust', alpha: cfg.alpha });
    });
  }

  // Flames along the path: a big orange puff and a small bright core at each point.
  private flames(now: number, points: Point[]): void {
    const cfg = SKIP_FX.flame;
    const size = this.scene.textures.get(HUD_GLOW).getSourceImage().width;
    points.forEach((pt, i) => {
      for (const kind of ['outer', 'core'] as const) {
        if (this.live.length >= SKIP_FX.maxLive) return;
        const px = pt.x + Phaser.Math.Between(-cfg.jitterPx, cfg.jitterPx);
        const py = pt.y - 20 + Phaser.Math.Between(-cfg.jitterPx, cfg.jitterPx);
        const sprite = this.freeGlow.pop() ?? this.scene.add.image(0, 0, HUD_GLOW).setDepth(EFFECT_DEPTH.dust);
        const baseScale = ((kind === 'outer' ? cfg.outer : cfg.core) / size) * (1 + (Math.random() * 2 - 1) * cfg.sizeJitter);
        sprite.setPosition(px, py).setScale(baseScale).setAlpha(0).setTint((kind === 'outer' ? cfg.outerColors : cfg.coreColors)[0]).setVisible(false);
        this.live.push({ sprite, born: now + this.delay(i, points.length), life: cfg.lifeMs * (kind === 'core' ? 0.75 : 1), baseScale, vy: -cfg.risePx * (kind === 'core' ? 1.3 : 1), kind, alpha: kind === 'core' ? cfg.coreAlpha : cfg.alpha });
      }
    });
  }

  // When the sweep reaches point i of n.
  private delay(i: number, n: number): number {
    return n > 1 ? (i / (n - 1)) * SKIP_FX.sweepMs : 0;
  }

  private lightning(now: number, x: number, surface: { left: number; right: number; top: number }, skyY: number): void {
    const cfg = SKIP_FX.lightning;
    this.strike = { x, top: surface.top, skyY: skyY - 40, at: now, nextJag: 0 };
    const size = this.scene.textures.get(HUD_GLOW).getSourceImage().width;
    this.strikeGlow.setPosition(x, surface.top - 10).setScale(cfg.strikeGlow / size).setTint(cfg.glow).setAlpha(cfg.strikeAlpha).setVisible(true);
    const spark = this.sparkle;
    if (!spark) return;
    for (let i = 0; i < cfg.sparkles; i++) {
      const sprite = this.sparkles.find((s) => !s.visible) ?? this.addSparkle(spark);
      sprite
        .setPosition(x + Phaser.Math.Between(-cfg.spreadPx, cfg.spreadPx), surface.top - Phaser.Math.Between(10, 60))
        .setScale(spark.spriteScale * (80 / Math.max(1, spark.displayWidth)))
        .clearTint()
        .setAlpha(1)
        .setVisible(true)
        .play(spark.animKey);
    }
  }

  private updateLightning(now: number): void {
    const s = this.strike;
    if (!s) return;
    const cfg = SKIP_FX.lightning;
    const age = now - s.at;
    const total = cfg.showMs + cfg.fadeMs;
    if (age >= total) {
      this.bolts.clear();
      this.strikeGlow.setVisible(false);
      this.strike = null;
      return;
    }
    const alpha = age < cfg.showMs ? 1 : 1 - (age - cfg.showMs) / cfg.fadeMs;
    this.bolts.setAlpha(alpha);
    this.strikeGlow.setAlpha(alpha * cfg.strikeAlpha);
    if (age < s.nextJag) return;
    s.nextJag = age + cfg.rejagMs;
    // New jags each time, so the bolts crackle.
    const g = this.bolts.clear();
    for (let b = 0; b < cfg.bolts; b++) {
      const endX = s.x + (b - (cfg.bolts - 1) / 2) * (cfg.spreadPx / Math.max(1, cfg.bolts - 1)) * 1.4;
      const startX = endX + Phaser.Math.Between(-cfg.spreadPx, cfg.spreadPx);
      const pts: Point[] = [];
      for (let k = 0; k <= cfg.segments; k++) {
        const f = k / cfg.segments;
        const jag = k === 0 || k === cfg.segments ? 0 : Phaser.Math.Between(-cfg.jagPx, cfg.jagPx);
        pts.push({ x: startX + (endX - startX) * f + jag, y: s.skyY + (s.top - s.skyY) * f });
      }
      for (const [width, color, a] of [[cfg.glowWidth, cfg.glow, cfg.glowAlpha], [cfg.edgeWidth, cfg.edge, 1], [cfg.width, cfg.color, 1]] as const) {
        g.lineStyle(width, color, a);
        g.beginPath();
        g.moveTo(pts[0].x, pts[0].y);
        for (const p of pts.slice(1)) g.lineTo(p.x, p.y);
        g.strokePath();
      }
    }
  }

  private addSparkle(spark: EffectVisual): Phaser.GameObjects.Sprite {
    const sprite = this.scene.add.sprite(0, 0, spark.textureKey).setOrigin(spark.originX, spark.originY).setDepth(EFFECT_DEPTH.dust + 0.5).setVisible(false);
    sprite.on(Phaser.Animations.Events.ANIMATION_COMPLETE, () => sprite.setVisible(false));
    this.sparkles.push(sprite);
    return sprite;
  }
}
