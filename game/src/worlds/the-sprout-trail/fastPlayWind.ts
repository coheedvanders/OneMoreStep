import Phaser from 'phaser';
import { EFFECT_DEPTH, FAST_PLAY_FX } from '../../config/effectsConfig';
import { ensureHudFont, HUD_GLOW } from '../../ui/hudFont';

// Fast play's look in The Sprout Trail (owner, 2026-10-24; FAST_PLAY_FX): the pet turns
// into a gust of wind. Each dash leaves wind streaks from where it was to where it lands
// (fading from the tail) with a soft puff at both ends; while it runs, wind swirls around
// the pet. Afterwards, while it is exhausted, dizzy stars circle above its head under a
// bar draining for the 3 s. All drawn in code until there is art (TEMPORARY): Graphics
// redrawn each frame and the soft glow image, so nothing new is made while playing.
// Visual only.

interface Point {
  x: number;
  y: number;
}

interface Streak {
  from: Point;
  to: Point;
  at: number;
}

export type FastPlayLook = 'active' | 'exhausted' | null;

export class FastPlayFx {
  private readonly behind: Phaser.GameObjects.Graphics;
  private readonly front: Phaser.GameObjects.Graphics;
  private readonly puffs: { image: Phaser.GameObjects.Image; at: number; scale: number }[] = [];
  private nextPuff = 0;
  private readonly streaks: Streak[] = [];

  constructor(scene: Phaser.Scene) {
    ensureHudFont(scene); // bakes the glow image too
    // Streaks behind the pet, like its other effects; the swirl and the stars in front.
    this.behind = scene.add.graphics().setDepth(EFFECT_DEPTH.dust + 0.5);
    this.front = scene.add.graphics().setDepth(EFFECT_DEPTH.overPet);
    for (let i = 0; i < FAST_PLAY_FX.wind.puffs; i++) {
      const image = scene.add.image(0, 0, HUD_GLOW).setDepth(EFFECT_DEPTH.dust + 0.5).setTint(FAST_PLAY_FX.wind.puffTint).setVisible(false);
      this.puffs.push({ image, at: -Infinity, scale: 1 });
    }
  }

  // A dash from the pet's centre at `from` to its centre at `to`.
  dash(now: number, from: Point, to: Point): void {
    if (this.streaks.length >= FAST_PLAY_FX.wind.maxStreaks) this.streaks.shift();
    this.streaks.push({ from, to, at: now });
    this.puff(now, from, 1.25);
    this.puff(now, to, 1);
  }

  // Each frame: the pet's body centre and top, the look to show, and the time left as a
  // share (for the exhausted bar).
  update(now: number, x: number, y: number, top: number, look: FastPlayLook, fraction: number): void {
    const w = FAST_PLAY_FX.wind;
    this.behind.clear();
    while (this.streaks.length && now - this.streaks[0].at > w.lifeMs) this.streaks.shift();
    for (const s of this.streaks) this.drawStreaks(s, (now - s.at) / w.lifeMs);
    for (const p of this.puffs) {
      const t = (now - p.at) / w.puffMs;
      const on = t >= 0 && t < 1;
      p.image.setVisible(on);
      if (on) p.image.setScale(p.scale * (w.puffSize / 256) * (0.6 + 0.6 * t)).setAlpha(w.puffAlpha * (1 - t));
    }
    this.front.clear();
    if (look === 'active') this.drawSwirl(now, x, y);
    else if (look === 'exhausted') this.drawDizzy(now, x, top, fraction);
  }

  private puff(now: number, at: Point, scale: number): void {
    const p = this.puffs[this.nextPuff];
    this.nextPuff = (this.nextPuff + 1) % this.puffs.length;
    p.at = now;
    p.scale = scale;
    p.image.setPosition(at.x, at.y);
  }

  // A few wavy lines side by side along the dash; the tail end vanishes first.
  private drawStreaks(s: Streak, t: number): void {
    const w = FAST_PLAY_FX.wind;
    const dx = s.to.x - s.from.x;
    const dy = s.to.y - s.from.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    const nx = -dy / len;
    const ny = dx / len;
    const from = Math.min(1, t * 1.15); // the visible part runs from here to the landing
    const alpha = w.alpha * (1 - t * t);
    for (let i = 0; i < w.streaks; i++) {
      const offset = (i - (w.streaks - 1) / 2) * w.spreadPx;
      const phase = i * 1.7;
      this.behind.lineStyle(i % 2 ? w.width * 0.6 : w.width, w.colors[i % w.colors.length], alpha);
      this.behind.beginPath();
      for (let k = 0; k <= w.segments; k++) {
        const u = from + ((1 - from) * k) / w.segments;
        const wave = Math.sin(u * Math.PI * 2 + phase) * w.wavePx * Math.sin(u * Math.PI);
        // The lines draw together toward the landing, where the pet now is.
        const o = (offset + wave) * (1 - u * 0.7);
        const px = s.from.x + dx * u + nx * o;
        const py = s.from.y + dy * u + ny * o;
        if (k === 0) this.behind.moveTo(px, py);
        else this.behind.lineTo(px, py);
      }
      this.behind.strokePath();
    }
  }

  // Wind arcs circling the pet.
  private drawSwirl(now: number, x: number, y: number): void {
    const s = FAST_PLAY_FX.swirl;
    const spin = (now / 1000) * s.spinPerSecond * Math.PI * 2;
    for (let k = 0; k < s.arcs; k++) {
      const start = spin + (k * Math.PI * 2) / s.arcs;
      this.front.lineStyle(s.width, s.color, s.alpha);
      this.front.beginPath();
      for (let i = 0; i <= 10; i++) {
        const a = start + (s.arcLength * i) / 10;
        const r = 1 - 0.25 * (i / 10); // a little spiral, tighter at the head
        const px = x + Math.cos(a) * s.radiusX * r;
        const py = y + Math.sin(a) * s.radiusY * r;
        if (i === 0) this.front.moveTo(px, py);
        else this.front.lineTo(px, py);
      }
      this.front.strokePath();
    }
  }

  // Dizzy stars circling over the head, and above them the bar of exhaustion left.
  private drawDizzy(now: number, x: number, top: number, fraction: number): void {
    const d = FAST_PLAY_FX.dizzy;
    const cy = top - d.abovePx;
    const spin = (now / 1000) * d.spinPerSecond * Math.PI * 2;
    for (let i = 0; i < d.stars; i++) {
      const a = spin + (i * Math.PI * 2) / d.stars;
      // Stars on the far side of the circle look smaller.
      this.star(x + Math.cos(a) * d.radiusX, cy + Math.sin(a) * d.radiusY, d.starSize * (0.8 + 0.2 * Math.sin(a)), a * 0.5);
    }
    const b = d.bar;
    const bx = x - b.width / 2;
    const by = cy - d.radiusY - b.gapPx - b.height;
    this.front.fillStyle(b.back, b.backAlpha).fillRoundedRect(bx - 3, by - 3, b.width + 6, b.height + 6, (b.height + 6) / 2);
    if (fraction > 0) this.front.fillStyle(b.fill, 1).fillRoundedRect(bx, by, Math.max(b.height, b.width * fraction), b.height, b.height / 2);
  }

  private star(x: number, y: number, r: number, turn: number): void {
    const d = FAST_PLAY_FX.dizzy;
    const points: Phaser.Geom.Point[] = [];
    for (let i = 0; i < 10; i++) {
      const a = turn - Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.45 : r;
      points.push(new Phaser.Geom.Point(x + Math.cos(a) * rr, y + Math.sin(a) * rr));
    }
    this.front.fillStyle(d.color, 1).fillPoints(points, true);
    this.front.lineStyle(2, d.edge, 0.9).strokePoints(points, true);
  }
}
