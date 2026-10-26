import Phaser from 'phaser';
import type { PetUltimate } from '../../../shared/src/content/schema';
import { SIDE_ANCHOR } from '../config/platformConfig';
import { drawUltimateIcon } from '../ui/ultimateIcons';

// A little ultimate charge shaken loose by a side anchor (owner, 2026-10-26): a gold orb
// with the pet's ultimate icon that pops up from the branch, hovers, and is collected by
// touching it (the scene adds SIDE_ANCHOR.ultimateCharge to the meter); it fades after
// a few seconds. Drawn in code (TEMPORARY). Its clock is the run's (it pauses with it).

export class UltimateOrb {
  private readonly g: Phaser.GameObjects.Graphics;
  private age = 0;
  private readonly x: number;
  private readonly y: number;
  done = false;

  constructor(scene: Phaser.Scene, x: number, y: number, private readonly icon: PetUltimate | null) {
    this.x = x;
    this.y = y;
    this.g = scene.add.graphics().setDepth(4.8);
    this.draw(0, 1);
  }

  private get position(): { x: number; y: number } {
    const o = SIDE_ANCHOR.orb;
    const rise = Math.min(1, this.age / o.riseMs);
    const bob = Math.sin(this.age / 260) * 5;
    return { x: this.x, y: this.y - o.risePx * (1 - (1 - rise) * (1 - rise)) + bob * rise };
  }

  // Run time passing; true when the pet's body touches it (collected).
  update(dtMs: number, body: Phaser.Physics.Arcade.Body): boolean {
    if (this.done) return false;
    this.age += dtMs;
    const o = SIDE_ANCHOR.orb;
    const { x, y } = this.position;
    const fade = this.age > o.lifeMs - 400 ? Math.max(0, (o.lifeMs - this.age) / 400) : 1;
    if (this.age >= o.lifeMs) {
      this.destroy();
      return false;
    }
    const nx = Phaser.Math.Clamp(x, body.left, body.right);
    const ny = Phaser.Math.Clamp(y, body.top, body.bottom);
    if (Math.hypot(x - nx, y - ny) <= o.pickupRadius) {
      this.destroy();
      return true;
    }
    this.draw(this.age, fade);
    return false;
  }

  private draw(age: number, alpha: number): void {
    const o = SIDE_ANCHOR.orb;
    const { x, y } = this.position;
    const pulse = 1 + Math.sin(age / 180) * 0.06;
    const r = o.radius * pulse;
    this.g.clear();
    this.g.fillStyle(o.color, 0.25 * alpha).fillCircle(x, y, r * 1.6);
    this.g.fillStyle(o.color, alpha).fillCircle(x, y, r);
    this.g.lineStyle(3, 0xffffff, alpha).strokeCircle(x, y, r);
    if (this.icon) drawUltimateIcon(this.g, this.icon, x, y, r * 0.62, 0xffffff, alpha);
  }

  destroy(): void {
    this.done = true;
    this.g.destroy();
  }
}
