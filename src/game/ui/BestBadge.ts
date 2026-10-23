import Phaser from 'phaser';
import { RUN } from '../config/runConfig';
import { bestProgress } from '../state/bestProgress';
import { colorOf, ensureHudFont, hudText } from './hudFont';

// The "floors to best" badge (owner, 2026-10-24): a small bubble at the top left, just
// under the floor number, its arrow pointing up at it, reading "{floors left} best" (the
// floors left to the previous best, captured when the run began, so it never moves up
// during a record run). Reaching it reads "Best tied!"; passing it shows "NEW BEST!" for
// a moment, then the badge hides for the rest of the run. Hidden with no previous best
// (a first run, a test-play, the random run). Fixed to the screen like the rest of the
// HUD, and in the HUD font, so changing it costs nothing on the GPU. Look TEMPORARY
// (RUN.bestBadge).

const DEPTH = 130;

export class BestBadge {
  private readonly container: Phaser.GameObjects.Container;
  private readonly box: Phaser.GameObjects.Graphics;
  private readonly text: Phaser.GameObjects.BitmapText;
  private readonly bestAtStart: number | null;
  private shown = '';
  private beatenAt: number | null = null;

  constructor(scene: Phaser.Scene, bestAtStart: number | null) {
    this.bestAtStart = bestAtStart;
    ensureHudFont(scene);
    this.box = scene.add.graphics();
    this.text = hudText(scene, '', RUN.bestBadge.size, '#fff6e6').setOrigin(0, 0.5);
    this.container = scene.add.container(0, 0, [this.box, this.text]).setScrollFactor(0).setDepth(DEPTH).setVisible(false);
  }

  // Where the bubble's arrow tip goes: just under the floor number (screen px).
  layout(x: number, y: number): void {
    this.container.setPosition(x, y);
  }

  // Every frame: the floor reached, and whether the badge may show at all (not while the
  // store or notes are open, or after game over).
  update(now: number, floor: number, allowed: boolean): void {
    const label = allowed ? this.labelFor(now, floor) : '';
    if (label !== this.shown) this.setLabel(label);
  }

  private labelFor(now: number, floor: number): string {
    const p = bestProgress(this.bestAtStart, floor);
    const copy = RUN.copy;
    if (p.kind === 'none') return '';
    if (p.kind === 'toGo') return copy.floorsToBest(p.floors);
    if (p.kind === 'tied') return copy.bestTied;
    this.beatenAt ??= now;
    return now - this.beatenAt < RUN.bestBadge.newBestMs ? copy.newBestBadge : '';
  }

  // The bubble: a rounded box under the container's origin, with a small arrow on its top
  // edge pointing up (the origin is the arrow's tip).
  private setLabel(label: string): void {
    this.shown = label;
    this.container.setVisible(label !== '');
    if (!label) return;
    const b = RUN.bestBadge;
    const beaten = label === RUN.copy.newBestBadge;
    this.text.setText(label).setTint(colorOf(beaten ? '#ffd34d' : '#fff6e6'));
    const w = this.text.width + b.padX * 2;
    const h = this.text.height + b.padY * 2;
    const top = b.arrowPx;
    const arrowX = b.arrowInsetPx;
    this.box
      .clear()
      .fillStyle(0x24382c, b.alpha)
      .fillRoundedRect(0, top, w, h, Math.min(14, h / 2))
      .fillTriangle(arrowX - b.arrowPx, top + 1, arrowX + b.arrowPx, top + 1, arrowX, 0);
    this.text.setPosition(b.padX, top + h / 2);
  }
}
