import Phaser from 'phaser';
import { OPENING } from '../config/openingConfig';
import { RUN } from '../config/runConfig';

// Run UI for treats and double jumps (owner, 2026-10-22/23), at the top centre (clear
// of the corner buttons): the treat balance, then the double jumps ready with a row of
// dots under it for the charges towards the next one (filled = earned, hollow = still to
// earn). Short pop-ups: a treat's +1
// where it was picked up, +1 or MAX by the double-jump counter. Visual only; it shows
// numbers the run gives it. Look and wording are TEMPORARY; the double-jump icon is a
// TEMPORARY drawing (no art for it exists).

const DEPTH = 120;
const ICON = 44;
const DOUBLE_JUMP_ICON_KEY = 'hud:double-jump';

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

// A green badge with two upward chevrons, drawn once at 2× for sharpness.
function doubleJumpIcon(scene: Phaser.Scene): string {
  if (scene.textures.exists(DOUBLE_JUMP_ICON_KEY)) return DOUBLE_JUMP_ICON_KEY;
  const s = 88;
  const g = scene.make.graphics({}, false);
  g.fillStyle(0x46c06e, 1).fillCircle(s / 2, s / 2, 40);
  g.lineStyle(5, 0x2e7d4f, 1).strokeCircle(s / 2, s / 2, 40);
  g.lineStyle(9, 0xffffff, 1);
  for (const y of [40, 60]) g.lineBetween(s / 2 - 18, y, s / 2, y - 16).lineBetween(s / 2, y - 16, s / 2 + 18, y);
  g.generateTexture(DOUBLE_JUMP_ICON_KEY, s, s);
  g.destroy();
  return DOUBLE_JUMP_ICON_KEY;
}

export class AbilityHud {
  private readonly treatIcon: Phaser.GameObjects.Image;
  private readonly treatCount: Phaser.GameObjects.Text;
  private readonly jumpIcon: Phaser.GameObjects.Image;
  private readonly jumpCount: Phaser.GameObjects.Text;
  private readonly dots: Phaser.GameObjects.Graphics;
  private progress = 0;
  private centerX = 0;
  private top = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    treatTexture: { key: string; frame?: string; width: number },
    treats: number,
    private readonly chargesPerJump: number,
  ) {
    const fixed = <T extends Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth>(o: T) => o.setScrollFactor(0).setDepth(DEPTH);
    this.treatIcon = fixed(scene.add.image(0, 0, treatTexture.key, treatTexture.frame).setScale(ICON / treatTexture.width));
    this.treatCount = fixed(scene.add.text(0, 0, String(treats), style(38, '#fff6e6')).setOrigin(0, 0.5));
    this.jumpIcon = fixed(scene.add.image(0, 0, doubleJumpIcon(scene)).setScale(ICON / 88));
    this.jumpCount = fixed(scene.add.text(0, 0, '0', style(38, '#fff6e6')).setOrigin(0, 0.5));
    this.dots = fixed(scene.add.graphics());
  }

  setTreats(total: number): void {
    this.treatCount.setText(String(total));
    this.place();
    this.bump(this.treatCount);
  }

  // Double jumps ready, and charges towards the next one.
  setDoubleJumps(jumps: number, progress: number): void {
    const text = String(jumps);
    if (text === this.jumpCount.text && progress === this.progress) return;
    const more = jumps > Number(this.jumpCount.text);
    this.jumpCount.setText(text);
    this.progress = progress;
    this.place();
    if (more) this.bump(this.jumpCount);
  }

  // Screen position just under the double-jump counter (for its pop-ups).
  get doubleJumpAnchor(): { x: number; y: number } {
    return { x: this.jumpIcon.x + 24, y: this.top + 90 };
  }

  // A message that rises and fades: in the world (scrolls with it) or on the screen.
  pop(x: number, y: number, text: string, color: string, onScreen: boolean): void {
    const t = this.scene.add.text(x, y, text, style(30, color)).setOrigin(0.5).setDepth(DEPTH + 1);
    if (onScreen) t.setScrollFactor(0);
    this.scene.tweens.add({ targets: t, y: y + (onScreen ? 40 : -60), alpha: 0, duration: RUN.popMs, ease: 'Sine.Out', onComplete: () => t.destroy() });
  }

  layout(width: number, top: number): void {
    this.centerX = width / 2;
    this.top = top;
    this.place();
  }

  private bump(text: Phaser.GameObjects.Text): void {
    this.scene.tweens.killTweensOf(text);
    text.setScale(1.25);
    this.scene.tweens.add({ targets: text, scale: 1, duration: 220, ease: 'Back.Out' });
  }

  // [treat icon] n    [double-jump icon] n, centred together; dots under the second.
  private place(): void {
    const gap = 10;
    const between = 36;
    const total = ICON + gap + this.treatCount.width + between + ICON + gap + this.jumpCount.width;
    let x = this.centerX - total / 2;
    const y = this.top + 30;
    this.treatIcon.setPosition(x + ICON / 2, y);
    x += ICON + gap;
    this.treatCount.setPosition(x, y);
    x += this.treatCount.width + between;
    this.jumpIcon.setPosition(x + ICON / 2, y);
    this.jumpCount.setPosition(x + ICON + gap, y);
    // One dot per charge towards the next double jump: filled green when earned,
    // a hollow ring while still to earn.
    const dots = this.dots.clear();
    const step = 13;
    const first = x + ICON / 2 + (ICON + gap + this.jumpCount.width) / 2 - ICON / 2 - ((this.chargesPerJump - 1) * step) / 2;
    for (let i = 0; i < this.chargesPerJump; i++) {
      const cx = first + i * step;
      if (i < this.progress) {
        dots.fillStyle(0x46c06e, 1).fillCircle(cx, y + 32, 5);
        dots.lineStyle(2, 0xffffff, 0.95).strokeCircle(cx, y + 32, 5);
      } else {
        dots.lineStyle(2, 0xffffff, 0.8).strokeCircle(cx, y + 32, 4);
      }
    }
  }
}
