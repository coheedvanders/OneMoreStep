import type Phaser from 'phaser';
import { EFFECT_DEPTH, SLEEP_ZS } from '../config/effectsConfig';
import { hudText } from '../ui/hudFont';

// Sleeping z's over a danger waiting idle (owner, 2026-10-30): small and big z's rise from
// above its spot, drift sideways and fade, until it wakes (the field destroys this when its
// trigger fires) or leaves the view. Driven by the run's own clock (update), so it pauses
// with the run. Visual only.
export class SleepZs {
  private readonly zs: { t: Phaser.GameObjects.BitmapText; age: number; x: number; y: number; dir: number }[] = [];
  private sinceMs: number;
  private count = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly x: number,
    private readonly y: number,
  ) {
    this.sinceMs = SLEEP_ZS.everyMs; // the first z comes at once
  }

  update(dtMs: number): void {
    const c = SLEEP_ZS;
    this.sinceMs += dtMs;
    if (this.sinceMs >= c.everyMs) {
      this.sinceMs -= c.everyMs;
      const big = this.count++ % 2 === 1;
      const t = hudText(this.scene, big ? 'Z' : 'z', c.sizes[big ? 1 : 0], c.color).setOrigin(0.5).setDepth(EFFECT_DEPTH.overPet);
      this.zs.push({ t, age: 0, x: this.x + (big ? 8 : -4), y: this.y - c.abovePx, dir: big ? 1 : -1 });
    }
    for (let i = this.zs.length - 1; i >= 0; i--) {
      const z = this.zs[i];
      z.age += dtMs;
      const k = z.age / c.lifeMs;
      if (k >= 1) {
        z.t.destroy();
        this.zs.splice(i, 1);
        continue;
      }
      z.t.setPosition(z.x + z.dir * c.driftPx * Math.sin(k * Math.PI), z.y - c.risePx * k).setAlpha(c.alpha * (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85));
    }
  }

  destroy(): void {
    for (const z of this.zs) z.t.destroy();
    this.zs.length = 0;
  }
}
