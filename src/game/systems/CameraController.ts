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
  deadzoneOfScreen: 0.1, // dead-zone height as a fraction of screen height
};

export class CameraController {
  constructor(
    private readonly camera: Phaser.Cameras.Scene2D.Camera,
    private readonly target: Phaser.GameObjects.GameObject & { x: number; y: number },
    private readonly worldHeight: number,
  ) {}

  // Call on create and on every resize, after the camera is sized to the screen.
  layout(width: number, height: number): void {
    // Horizontal: bounds exactly one screen wide, centred on the world, so the view
    // never scrolls sideways. Vertical: the whole world, or, when the world is
    // shorter than the screen, a screen-tall band that keeps the world's bottom on
    // the screen's bottom (extra space shows sky above).
    const viewTop = Math.min(0, this.worldHeight - height);
    this.camera.setBounds(-(width - LOGICAL_WIDTH) / 2, viewTop, width, Math.max(height, this.worldHeight));
    this.camera.setDeadzone(width, height * CAMERA.deadzoneOfScreen);
    this.camera.startFollow(this.target, true, 1, CAMERA.lerpY, 0, (CAMERA.petScreenY - 0.5) * height);
  }
}
