import Phaser from 'phaser';
import { OPENING } from '../config/openingConfig';
import { RUN } from '../config/runConfig';
import type { BakedFrames } from './bakeFrames';
import type { ItemArt } from './itemArt';

// Run UI for treats, double jumps and mana (owner, 2026-10-22/23), at the top centre
// (clear of the corner buttons), with the item art (assets/item): the treat balance;
// the double jumps ready with a row of dots under it for the charges towards the next
// one (filled = earned, hollow = still to earn); the mana with a bar under it. Short
// pop-ups: a treat's +1 where it was picked up, +1 or MAX by the double-jump counter,
// the mana spent (or NO MANA) by the mana counter. Visual only; it shows numbers the
// run gives it. Look and wording are TEMPORARY.

const DEPTH = 120;
const ICON = 44;
const MANA_BAR = { width: 64, height: 9, fill: 0x6fb7ff, empty: 0x1d3550 } as const;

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

export function addIcon(scene: Phaser.Scene, art: BakedFrames, size: number): Phaser.GameObjects.Image {
  return scene.add.image(0, 0, art.key, art.frames[0]).setScale(size / Math.max(art.width, art.height));
}

export class AbilityHud {
  private readonly treatIcon: Phaser.GameObjects.Image;
  private readonly treatCount: Phaser.GameObjects.Text;
  private readonly jumpIcon: Phaser.GameObjects.Image;
  private readonly jumpCount: Phaser.GameObjects.Text;
  private readonly manaIcon: Phaser.GameObjects.Image;
  private readonly manaCount: Phaser.GameObjects.Text;
  private readonly dots: Phaser.GameObjects.Graphics;
  private progress = 0;
  private mana: number;
  private centerX = 0;
  private top = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    art: ItemArt,
    treats: number,
    private readonly chargesPerJump: number,
    mana: number,
    private readonly manaMax: number,
  ) {
    const fixed = <T extends Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth>(o: T) => o.setScrollFactor(0).setDepth(DEPTH);
    this.mana = mana;
    this.treatIcon = fixed(addIcon(scene, art.treat, ICON));
    this.treatCount = fixed(scene.add.text(0, 0, String(treats), style(38, '#fff6e6')).setOrigin(0, 0.5));
    this.jumpIcon = fixed(addIcon(scene, art.doubleJump, ICON));
    this.jumpCount = fixed(scene.add.text(0, 0, '0', style(38, '#fff6e6')).setOrigin(0, 0.5));
    this.manaIcon = fixed(addIcon(scene, art.manaFlask, ICON));
    this.manaCount = fixed(scene.add.text(0, 0, String(mana), style(38, '#fff6e6')).setOrigin(0, 0.5));
    this.dots = fixed(scene.add.graphics());
  }

  setTreats(total: number): void {
    if (String(total) === this.treatCount.text) return;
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

  setMana(value: number): void {
    if (value === this.mana) return;
    const more = value > this.mana;
    this.mana = value;
    this.manaCount.setText(String(value));
    this.place();
    if (more) this.bump(this.manaCount);
  }

  // A skill pressed without enough mana: the counter flashes red and shakes.
  flashNoMana(): void {
    const at = this.manaAnchor;
    this.pop(at.x, at.y, RUN.copy.noMana, '#ff8a80', true);
    this.scene.tweens.killTweensOf([this.manaIcon, this.manaCount]);
    this.manaCount.setColor('#ff8a80');
    this.manaIcon.setTint(0xff8a80);
    const x = this.manaCount.x;
    this.scene.tweens.add({
      targets: this.manaCount,
      x: x + 6,
      duration: 50,
      yoyo: true,
      repeat: 3,
      onComplete: () => {
        this.manaCount.setX(x).setColor('#fff6e6');
        this.manaIcon.clearTint();
      },
    });
  }

  // Screen position just under the double-jump counter (for its pop-ups).
  get doubleJumpAnchor(): { x: number; y: number } {
    return { x: this.jumpIcon.x + 24, y: this.top + 90 };
  }

  get manaAnchor(): { x: number; y: number } {
    return { x: this.manaIcon.x + 30, y: this.top + 90 };
  }

  // A message that rises and fades: in the world (scrolls with it) or on the screen.
  pop(x: number, y: number, text: string, color: string, onScreen: boolean): void {
    const t = this.scene.add.text(x, y, text, style(30, color)).setOrigin(0.5).setDepth(DEPTH + 1);
    if (onScreen) t.setScrollFactor(0);
    this.scene.tweens.add({ targets: t, y: y + (onScreen ? 40 : -60), alpha: 0, duration: RUN.popMs, ease: 'Sine.Out', onComplete: () => t.destroy() });
  }

  setVisible(on: boolean): void {
    for (const o of [this.treatIcon, this.treatCount, this.jumpIcon, this.jumpCount, this.manaIcon, this.manaCount, this.dots]) o.setVisible(on);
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

  // [treat] n   [double jump] n   [mana] n, centred together; charge dots under the
  // double-jump count, the mana bar under the mana count.
  private place(): void {
    const gap = 8;
    const between = 30;
    const manaW = Math.max(this.manaCount.width, MANA_BAR.width);
    const total = 3 * (ICON + gap) + this.treatCount.width + between + this.jumpCount.width + between + manaW;
    let x = this.centerX - total / 2;
    const y = this.top + 30;
    this.treatIcon.setPosition(x + ICON / 2, y);
    x += ICON + gap;
    this.treatCount.setPosition(x, y);
    x += this.treatCount.width + between;
    const jumpX = x;
    this.jumpIcon.setPosition(x + ICON / 2, y);
    x += ICON + gap;
    this.jumpCount.setPosition(x, y);
    x += this.jumpCount.width + between;
    this.manaIcon.setPosition(x + ICON / 2, y);
    x += ICON + gap;
    this.manaCount.setPosition(x, y);

    const g = this.dots.clear();
    // One dot per charge towards the next double jump: filled green when earned,
    // a hollow ring while still to earn.
    const step = 13;
    const first = jumpX + (ICON + gap + this.jumpCount.width) / 2 - ((this.chargesPerJump - 1) * step) / 2;
    for (let i = 0; i < this.chargesPerJump; i++) {
      const cx = first + i * step;
      if (i < this.progress) {
        g.fillStyle(0x46c06e, 1).fillCircle(cx, y + 32, 5);
        g.lineStyle(2, 0xffffff, 0.95).strokeCircle(cx, y + 32, 5);
      } else {
        g.lineStyle(2, 0xffffff, 0.8).strokeCircle(cx, y + 32, 4);
      }
    }
    // The mana bar, its fill proportional to mana / max.
    const bx = x;
    const by = y + 27;
    const fill = this.manaMax > 0 ? Math.max(0, Math.min(1, this.mana / this.manaMax)) : 0;
    g.fillStyle(MANA_BAR.empty, 0.85).fillRoundedRect(bx, by, MANA_BAR.width, MANA_BAR.height, 4);
    if (fill > 0) g.fillStyle(MANA_BAR.fill, 1).fillRoundedRect(bx, by, Math.max(MANA_BAR.height, MANA_BAR.width * fill), MANA_BAR.height, 4);
    g.lineStyle(2, 0xffffff, 0.9).strokeRoundedRect(bx, by, MANA_BAR.width, MANA_BAR.height, 4);
  }
}
