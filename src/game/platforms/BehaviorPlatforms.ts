import Phaser from 'phaser';
import { FADING_PLATFORM, FALLING_PLATFORM, ONE_WAY } from '../config/platformConfig';
import type { Pet } from '../entities/Pet';
import { fadingOffsetMs, fadingState, fallingPhase, fallingWarnMs } from '../levels/hazards';
import { restsOn } from './contact';
import { addStandardPlatformArt, addSurfaceBody, standardPlatformDepth, type PlatformPlacement } from './StandardPlatform';

// Falling and fading platforms (owner, 2026-10-24; high-floor progression, phase B).
// Both are the standard platform's art and one-way body; the timing and the moment
// collision turns off come from levels/hazards.ts, so the look and collision never
// disagree. Visual only beyond that: the art never moves the body.

// The two tints multiplied (the sub-stage's and the dust's).
function multiply(a: number, b: number): number {
  const ch = (s: number) => Math.round((((a >> s) & 0xff) * ((b >> s) & 0xff)) / 255);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

interface Surface {
  left: number;
  right: number;
  top: number;
}

// Falling (from #100): looks dusty and cracked before you land; after you land it shakes
// for its floor's warning time, then drops away (collision off from that moment).
export class FallingPlatform {
  readonly zone: Phaser.GameObjects.Zone;
  private readonly body: Phaser.Physics.Arcade.StaticBody;
  private readonly art: Phaser.GameObjects.Image;
  private readonly cracks: Phaser.GameObjects.Graphics;
  private readonly surfaceBox: Surface;
  private readonly warnMs: number;
  private readonly artX: number;
  private landedAt: number | null = null;
  private dropY = 0;
  private dropSpeed = 0;

  constructor(scene: Phaser.Scene, p: PlatformPlacement, floor: number, tint: number) {
    const cfg = FALLING_PLATFORM;
    this.art = addStandardPlatformArt(scene, p).setTint(multiply(tint, cfg.dustTint));
    this.artX = this.art.x;
    this.surfaceBox = { left: p.centerX - p.surfaceWidth / 2, right: p.centerX + p.surfaceWidth / 2, top: p.topY };
    this.zone = addSurfaceBody(scene, this.surfaceBox.left, this.surfaceBox.right, p.topY, standardPlatformDepth(p.surfaceWidth), ONE_WAY.standard);
    this.body = this.zone.body as Phaser.Physics.Arcade.StaticBody;
    this.warnMs = fallingWarnMs(floor, cfg);
    // A few drawn cracks in the soil under the grass (TEMPORARY until there is art).
    this.cracks = scene.add.graphics().setDepth(this.art.depth + 0.01);
    const w = p.surfaceWidth;
    const count = Math.max(2, Math.round(w / cfg.crackEveryPx));
    this.cracks.lineStyle(cfg.crackWidth, cfg.crackColor, 0.95);
    for (let i = 0; i < count; i++) {
      const x = p.centerX - w / 2 + ((i + 0.5) / count) * w;
      const y = p.topY + 4;
      const len = 30 + (i % 3) * 6;
      const lean = i % 2 ? -1 : 1;
      this.cracks.beginPath();
      this.cracks.moveTo(x, y);
      this.cracks.lineTo(x + 7 * lean, y + len * 0.4);
      this.cracks.lineTo(x - 4 * lean, y + len * 0.7);
      this.cracks.lineTo(x + 3 * lean, y + len);
      this.cracks.strokePath();
    }
  }

  get surface(): Surface {
    return this.surfaceBox;
  }

  // What a collapse moves (the collapse wave, ClimbStream).
  get visuals(): (Phaser.GameObjects.Image | Phaser.GameObjects.Graphics)[] {
    return [this.art, this.cracks];
  }

  // Dropped or dropping already (the collapse wave passes it over).
  get isGone(): boolean {
    return this.landedAt !== null && !this.body.enable;
  }

  // After the physics step, before the pet moves.
  update(pet: Pet, now: number, dt: number): void {
    const cfg = FALLING_PLATFORM;
    if (this.landedAt === null && pet.body.blocked.down && restsOn(pet, this.surfaceBox.left, this.surfaceBox.right, this.surfaceBox.top)) this.landedAt = now;
    const { phase, solid } = fallingPhase(this.landedAt === null ? null : now - this.landedAt, this.warnMs, cfg);
    if (this.body.enable !== solid) this.body.enable = solid;
    if (phase === 'shaking') {
      const dx = Math.sin((now / 1000) * Math.PI * 2 * cfg.shakeHz) * cfg.shakePx;
      this.art.x = this.artX + dx;
      this.cracks.x = dx;
    } else if (phase === 'falling') {
      this.dropSpeed += cfg.dropGravity * dt;
      this.dropY += this.dropSpeed * dt;
      const t = (now - this.landedAt! - this.warnMs) / cfg.dropMs;
      this.art.setY(this.art.y + this.dropSpeed * dt).setX(this.artX).setAlpha(1 - t);
      this.cracks.setPosition(0, this.dropY).setAlpha(1 - t);
    } else if (phase === 'gone') {
      this.art.setVisible(false);
      this.cracks.setVisible(false);
    }
  }

  destroy(): void {
    this.art.destroy();
    this.cracks.destroy();
    this.zone.destroy();
  }
}

// Fading (from #500): fades out and back in on a timer, starting at a point of the cycle
// set by its floor; solid only while fully there (it flickers just before it goes).
export class FadingPlatform {
  readonly zone: Phaser.GameObjects.Zone;
  private readonly body: Phaser.Physics.Arcade.StaticBody;
  private readonly art: Phaser.GameObjects.Image;
  private readonly surfaceBox: Surface;
  private readonly offset: number;

  constructor(scene: Phaser.Scene, p: PlatformPlacement, floor: number, tint: number) {
    this.art = addStandardPlatformArt(scene, p).setTint(tint);
    this.surfaceBox = { left: p.centerX - p.surfaceWidth / 2, right: p.centerX + p.surfaceWidth / 2, top: p.topY };
    this.zone = addSurfaceBody(scene, this.surfaceBox.left, this.surfaceBox.right, p.topY, standardPlatformDepth(p.surfaceWidth), ONE_WAY.standard);
    this.body = this.zone.body as Phaser.Physics.Arcade.StaticBody;
    this.offset = fadingOffsetMs(floor, FADING_PLATFORM);
  }

  get surface(): Surface {
    return this.surfaceBox;
  }

  // What a collapse moves (the collapse wave, ClimbStream).
  get visuals(): Phaser.GameObjects.Image[] {
    return [this.art];
  }

  update(now: number): void {
    const s = fadingState(now + this.offset, FADING_PLATFORM);
    if (this.body.enable !== s.solid) this.body.enable = s.solid;
    this.art.setAlpha(s.alpha);
  }

  destroy(): void {
    this.art.destroy();
    this.zone.destroy();
  }
}
