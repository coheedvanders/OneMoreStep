import Phaser from 'phaser';
import { EFFECT_DEPTH, JUMP_TRAIL } from '../config/effectsConfig';
import { colorOf } from '../ui/hudFont';
import { prepareEffects, type EffectVisual } from './effectAtlas';

// The jump dust trail (playtest feedback, 2026-10-23; round 4: "keep the dust trail,
// don't use the floater"): while the pet flies through a momentum jump or any jump
// during a combo, little dust puffs (the world's walking-dust art, playing its own puff
// animation) stream out behind it along its whole path, each drifting, shrinking and
// fading. During a combo they take a gentle tint of the stage's colour, and from mid
// every few puffs is the bigger landing puff, more often at max. Icy Tower's combo trail
// was the reference for a trail that follows the whole jump; the look is the game's own
// dust. Sprites are pooled. Without the world's dust art there is simply no trail.

interface Puff {
  sprite: Phaser.GameObjects.Sprite;
  born: number;
  vx: number;
  vy: number;
  baseScale: number;
}

export type TrailLook = { tint: string | null; bigEvery: number };

export class DustTrail {
  private readonly small: EffectVisual | undefined;
  private readonly big: EffectVisual | undefined;
  private readonly free: Phaser.GameObjects.Sprite[] = [];
  private readonly live: Puff[] = [];
  private lastX = 0;
  private lastY = 0;
  private emitting = false;
  private count = 0;

  constructor(private readonly scene: Phaser.Scene) {
    const visuals = prepareEffects(scene);
    this.small = visuals.walking ?? visuals.landing;
    this.big = visuals.landing ?? visuals.walking;
  }

  get liveCount(): number {
    return this.live.length;
  }

  // Every frame: where the pet's feet are, which way it moves, and the trail's look
  // while it should leave one (null: no new puffs; live ones finish).
  update(now: number, x: number, y: number, vx: number, vy: number, dtMs: number, look: TrailLook | null): void {
    const cfg = JUMP_TRAIL;
    if (look && this.small) {
      if (!this.emitting) {
        this.emitting = true;
        this.lastX = x;
        this.lastY = y;
      }
      if (Math.hypot(x - this.lastX, y - this.lastY) >= cfg.spacingPx && this.live.length < cfg.maxLive) {
        this.lastX = x;
        this.lastY = y;
        this.count++;
        this.emit(now, x, y, vx, vy, look.bigEvery > 0 && this.count % look.bigEvery === 0, look);
      }
    } else this.emitting = false;
    const dt = dtMs / 1000;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i];
      const t = (now - p.born) / cfg.lifeMs;
      if (t >= 1) {
        p.sprite.stop().setVisible(false);
        this.free.push(p.sprite);
        this.live.splice(i, 1);
        continue;
      }
      p.sprite.x += p.vx * dt;
      p.sprite.y += p.vy * dt;
      p.sprite.setAlpha(cfg.alpha * (1 - t * t)).setScale(p.baseScale * (1 - (1 - cfg.endScale) * t));
    }
  }

  private emit(now: number, x: number, y: number, vx: number, vy: number, big: boolean, look: TrailLook): void {
    const cfg = JUMP_TRAIL;
    const visual = big ? this.big! : this.small!;
    const speed = Math.hypot(vx, vy) || 1;
    // A little behind the feet, against the way the pet moves, with a small spread.
    const px = x - (vx / speed) * cfg.behindPx + Phaser.Math.Between(-cfg.spreadPx, cfg.spreadPx);
    const py = y - (vy / speed) * cfg.behindPx + Phaser.Math.Between(-cfg.spreadPx, cfg.spreadPx);
    const size = big ? cfg.bigSize : cfg.size;
    const baseScale = visual.spriteScale * (size / Math.max(1, visual.displayWidth));
    const sprite = this.free.pop() ?? this.scene.add.sprite(0, 0, visual.textureKey).setDepth(EFFECT_DEPTH.dust);
    sprite.setTexture(visual.textureKey).setOrigin(0.5, visual.originY).setPosition(px, py).setScale(baseScale).setAlpha(cfg.alpha).setFlipX(vx < 0).setVisible(true);
    sprite.play(visual.animKey);
    // A gentle shade of the combo stage's colour (the dust's own colour otherwise).
    if (look.tint) sprite.setTint(mixWithWhite(colorOf(look.tint), cfg.tintStrength));
    else sprite.clearTint();
    this.live.push({ sprite, born: now, vx: -(vx / speed) * cfg.driftPx, vy: -(vy / speed) * cfg.driftPx - cfg.risePx, baseScale });
  }
}

// `color` blended toward white by (1 − strength), so a tint only shades the art.
function mixWithWhite(color: number, strength: number): number {
  const c = Phaser.Display.Color.IntegerToRGB(color);
  const mix = (v: number) => Math.round(255 - (255 - v) * strength);
  return Phaser.Display.Color.GetColor(mix(c.r), mix(c.g), mix(c.b));
}
