import type Phaser from 'phaser';
import { LOGICAL_WIDTH } from '../config/gameConfig';

// Camera (Confirmed, GAME_DESIGN.md §6): vertical smooth follow with the pet in the
// lower part of the screen, no sideways scrolling. The numbers below are tuning
// values (temporary).
// - Vertical follow only; the 720 px wide world stays centred horizontally.
// - The pet sits in the lower part of the screen so the platforms above are visible.
// - Smoothed with lerp, plus a small dead zone so small hops don't jiggle the view.
export const CAMERA = {
  petScreenY: 0.62, // where the pet sits, as a fraction of screen height from the top
  lerpY: 0.12, // 0–1 per frame; lower = smoother, laggier
  fastLerpY: 0.35, // during fast play (owner, 2026-10-24)
  deadzoneOfScreen: 0.1, // dead-zone height as a fraction of screen height
};

export class CameraController {
  private width = 0;
  private height = 0;
  // Rise-only mode: the lowest the view's bottom edge has been allowed to go.
  private floorY: number;
  // A landing thump (owner, 2026-10-24): its strength, length and age, and the offset
  // added to the scroll for the coming render.
  private thump = { px: 0, ms: 1, t: 1 };
  private thumpOffset = 0;

  // riseOnly (run mode, GAME_DESIGN.md §2 Core loop): the camera follows the pet up
  // and never scrolls back down.
  constructor(
    private readonly camera: Phaser.Cameras.Scene2D.Camera,
    private readonly target: Phaser.GameObjects.GameObject & { x: number; y: number },
    private readonly worldHeight: number,
    private readonly riseOnly = false,
  ) {
    this.floorY = worldHeight;
  }

  // World y of the screen's bottom edge, as last rendered.
  private free = false;

  get viewBottom(): number {
    return this.camera.scrollY + this.height;
  }

  // Call on create and on every resize, after the camera is sized to the screen.
  layout(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.applyBounds();
    this.camera.setDeadzone(width, height * CAMERA.deadzoneOfScreen);
    this.camera.startFollow(this.target, true, 1, CAMERA.lerpY, 0, (CAMERA.petScreenY - 0.5) * height);
  }

  // Fast play: the camera keeps up with the pet blinking up platform after platform.
  setFastFollow(on: boolean): void {
    this.camera.setLerp(1, on ? CAMERA.fastLerpY : CAMERA.lerpY);
  }

  // Jump straight to the target instead of gliding there (a run starting mid-climb).
  snapToTarget(): void {
    this.camera.scrollY = this.target.y - CAMERA.petScreenY * this.height;
  }

  // Hand the camera over for free scrolling (editing a test-play: the whole world,
  // no follow), or take it back: it snaps to the pet and follows again, rising only
  // from there.
  setFree(free: boolean): void {
    this.free = free;
    if (free) {
      this.camera.stopFollow();
      this.camera.setBounds(-(this.width - LOGICAL_WIDTH) / 2, 0, this.width, this.worldHeight);
      return;
    }
    this.floorY = this.worldHeight;
    this.applyBounds();
    this.camera.startFollow(this.target, true, 1, CAMERA.lerpY, 0, (CAMERA.petScreenY - 0.5) * this.height);
    this.snapToTarget();
  }

  // Call once per frame. In rise-only mode, pulls the bounds' bottom up to the
  // view's current bottom edge, so the follow can never take it back down.
  update(): void {
    // Free (scrolled by hand): the rise-only bounds wait until it follows again.
    if (!this.riseOnly || this.free) return;
    const bottom = this.camera.scrollY + this.height;
    if (bottom < this.floorY - 0.5) {
      this.floorY = bottom;
      this.applyBounds();
    }
  }

  // A landing thump: the world bounces down `px` (a dip, a smaller second dip, settling)
  // over `ms`, vertically only. Only the world moves: HUD objects ignore the scroll. A thump never
  // stacks: a new one replaces the running one only if it is stronger than what's left.
  kick(px: number, ms: number): void {
    if (px >= this.thumpNow()) this.thump = { px, ms: Math.max(1, ms), t: 0 };
  }

  // First thing each frame: take last frame's thump out of the scroll, so the game
  // (follow, rise-only bounds, the fall-out line) sees the real view.
  beginFrame(): void {
    this.camera.scrollY -= this.thumpOffset;
    this.thumpOffset = 0;
  }

  // Last thing each frame: put this frame's thump into the scroll for the render. Up the
  // scroll only (the view rises, so the world dips), never into the rise-only bounds.
  endFrame(dtMs: number): void {
    this.thump.t += dtMs;
    const px = this.thumpNow();
    if (px <= 0.05) return;
    this.thumpOffset = -px;
    this.camera.scrollY -= px;
  }

  private thumpNow(): number {
    const k = Math.min(1, this.thump.t / this.thump.ms);
    if (k >= 1) return 0;
    // |sin| makes the bounces (peaks near 20% and 60%), the falloff shrinks each one.
    const shape = Math.abs(Math.sin(Math.PI * 2.5 * k)) * (1 - k) ** 1.3;
    return this.thump.px * shape;
  }

  private applyBounds(): void {
    // Horizontal: bounds exactly one screen wide, centred on the world, so the view
    // never scrolls sideways. Vertical: the whole world, or, when the world is
    // shorter than the screen, a screen-tall band that keeps the world's bottom on
    // the screen's bottom (extra space shows sky above). Rise-only mode cuts the
    // bottom off at floorY.
    const { width, height } = this;
    const viewTop = Math.min(0, this.worldHeight - height);
    const bottom = Math.max(this.floorY, viewTop + height);
    this.camera.setBounds(-(width - LOGICAL_WIDTH) / 2, viewTop, width, bottom - viewTop);
  }
}
