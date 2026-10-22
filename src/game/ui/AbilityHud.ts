import Phaser from 'phaser';
import { OPENING } from '../config/openingConfig';
import { RUN } from '../config/runConfig';

// Run UI for treats and Nitro charges (owner, 2026-10-22): the treat balance at the
// top centre (clear of the corner buttons), and short pop-up messages (a treat's +1 where it was picked up,
// +1 NITRO or NITRO MAX beside the Nitro button). Visual only; it shows numbers the
// run gives it. Look and wording are TEMPORARY.

const DEPTH = 120;

function style(size: number, color: string): Phaser.Types.GameObjects.Text.TextStyle {
  return {
    fontFamily: OPENING.text.fontFamily,
    fontStyle: 'bold',
    fontSize: `${size}px`,
    color,
    stroke: OPENING.text.promptStroke,
    strokeThickness: Math.round(size * 0.18),
  };
}

export class AbilityHud {
  private readonly icon: Phaser.GameObjects.Image;
  private readonly count: Phaser.GameObjects.Text;

  constructor(
    private readonly scene: Phaser.Scene,
    treatTexture: { key: string; frame?: string; width: number },
    total: number,
  ) {
    this.icon = scene.add.image(0, 0, treatTexture.key, treatTexture.frame).setScale(44 / treatTexture.width).setScrollFactor(0).setDepth(DEPTH);
    this.count = scene.add.text(0, 0, String(total), style(38, '#fff6e6')).setOrigin(0, 0.5).setScrollFactor(0).setDepth(DEPTH);
  }

  setTreats(total: number): void {
    this.count.setText(String(total));
    this.place();
    this.scene.tweens.killTweensOf([this.count, this.icon]);
    this.count.setScale(1.25);
    this.scene.tweens.add({ targets: this.count, scale: 1, duration: 220, ease: 'Back.Out' });
  }

  // A message that rises and fades: in the world (scrolls with it) or on the screen.
  pop(x: number, y: number, text: string, color: string, onScreen: boolean): void {
    const t = this.scene.add.text(x, y, text, style(30, color)).setOrigin(0.5).setDepth(DEPTH + 1);
    if (onScreen) t.setScrollFactor(0);
    this.scene.tweens.add({ targets: t, y: y - 60, alpha: 0, duration: RUN.popMs, ease: 'Sine.Out', onComplete: () => t.destroy() });
  }

  private centerX = 0;
  private top = 0;

  layout(width: number, top: number): void {
    this.centerX = width / 2;
    this.top = top;
    this.place();
  }

  // Icon and number centred together.
  private place(): void {
    const total = 44 + 10 + this.count.width;
    const left = this.centerX - total / 2;
    this.icon.setPosition(left + 22, this.top + 30);
    this.count.setPosition(left + 54, this.top + 30);
  }
}
