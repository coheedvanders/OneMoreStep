import Phaser from 'phaser';
import { RUN } from '../config/runConfig';
import type { BakedFrames } from './bakeFrames';
import { colorOf, ensureHudFont, hudText } from './hudFont';
import type { ItemArt } from './itemArt';

// Run UI for treats, double jumps and mana (owner, 2026-10-22/23), with the item art
// (assets/item). The treat balance sits at the top centre. The double jumps ready
// (with a row of dots under it for the charges towards the next one: filled = earned,
// hollow = still to earn) sit just above JUMP, and the mana (with a bar under it) just
// above the skill button (owner, 2026-10-23: each reading over the button it is for,
// so the player doesn't look up before pressing). Short pop-ups: a treat's +1 where it
// was picked up, +1 or MAX over the double-jump counter, the mana spent (or NO MANA)
// over the mana counter. Visual only; it shows numbers the run gives it. Look and
// wording are TEMPORARY. Numbers and pop-ups are in the HUD font (hudFont.ts), and
// pop-ups come from a small pool, so nothing here sends a texture to the GPU during
// play (iPhone playtest, 2026-10-23).

const DEPTH = 120;
const ICON = 44;
const GAP = 8; // icon to number
const ABOVE_BUTTON = 64; // counter row's centre above the button's top edge
const UNDER_ROW = 32; // dots and bar under the row's centre
const MANA_BAR = { width: 64, height: 9, fill: 0x6fb7ff, empty: 0x1d3550 } as const;

export function addIcon(scene: Phaser.Scene, art: BakedFrames, size: number): Phaser.GameObjects.Image {
  return scene.add.image(0, 0, art.key, art.frames[0]).setScale(size / Math.max(art.width, art.height));
}

// Where the counters go: the top of the screen for the treats, and the screen
// rectangles of JUMP and the skill button (no skill button: mana sits by the treats).
export interface HudAnchors {
  top: number;
  jump: Phaser.Geom.Rectangle;
  skill?: Phaser.Geom.Rectangle;
}

export class AbilityHud {
  private readonly treatIcon: Phaser.GameObjects.Image;
  private readonly treatCount: Phaser.GameObjects.BitmapText;
  private readonly jumpIcon: Phaser.GameObjects.Image;
  private readonly jumpCount: Phaser.GameObjects.BitmapText;
  private readonly manaIcon: Phaser.GameObjects.Image;
  private readonly manaCount: Phaser.GameObjects.BitmapText;
  // Pop-up texts not in use (reused, never destroyed during a run).
  private readonly popPool: Phaser.GameObjects.BitmapText[] = [];
  private readonly dots: Phaser.GameObjects.Graphics;
  private progress = 0;
  private mana: number;
  private centerX = 0;
  private anchors?: HudAnchors;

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
    ensureHudFont(scene);
    this.treatCount = fixed(hudText(scene, String(treats), 38, '#fff6e6').setOrigin(0, 0.5));
    this.jumpIcon = fixed(addIcon(scene, art.doubleJump, ICON));
    this.jumpCount = fixed(hudText(scene, '0', 38, '#fff6e6').setOrigin(0, 0.5));
    this.manaIcon = fixed(addIcon(scene, art.manaFlask, ICON));
    this.manaCount = fixed(hudText(scene, String(mana), 38, '#fff6e6').setOrigin(0, 0.5));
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
    if (more) {
      // The bump stops a NO MANA flash early, so put its colours back here too.
      this.bump(this.manaCount);
      this.manaCount.setTint(colorOf('#fff6e6'));
      this.manaIcon.clearTint();
    }
  }

  // A skill pressed without enough mana: the counter flashes red and shakes.
  flashNoMana(): void {
    const at = this.manaAnchor;
    this.pop(at.x, at.y, RUN.copy.noMana, '#ff8a80', true);
    this.scene.tweens.killTweensOf([this.manaIcon, this.manaCount]);
    this.place();
    this.manaCount.setTint(colorOf('#ff8a80'));
    this.manaIcon.setTint(0xff8a80);
    const x = this.manaCount.x;
    this.scene.tweens.add({
      targets: this.manaCount,
      x: x + 6,
      duration: 50,
      yoyo: true,
      repeat: 3,
      onComplete: () => {
        this.manaCount.setX(x).setTint(colorOf('#fff6e6'));
        this.manaIcon.clearTint();
      },
    });
  }

  // Screen positions just above the double-jump and mana counters (for their pop-ups).
  get doubleJumpAnchor(): { x: number; y: number } {
    return { x: this.jumpIcon.x + 24, y: this.jumpIcon.y - ICON };
  }

  get manaAnchor(): { x: number; y: number } {
    return { x: this.manaIcon.x + 30, y: this.manaIcon.y - ICON };
  }

  // A message that rises and fades: in the world (scrolls with it) or on the screen.
  // `keepWithin`: the x range the whole text stays inside (a cast's name near an edge);
  // `ms` and `fadeEase`: how long it takes, and how its fade goes (a cast's name holds,
  // then fades: 'Quad.In'); `rise`: how far it drifts up (a cast's name stays put: 0).
  pop(x: number, y: number, text: string, color: string, onScreen: boolean, size = 30, options: { keepWithin?: [number, number]; ms?: number; fadeEase?: string; rise?: number } = {}): void {
    const t = this.popPool.pop() ?? hudText(this.scene, '', size).setOrigin(0.5).setDepth(DEPTH + 1);
    t.setText(text).setFontSize(size).setTint(colorOf(color)).setPosition(x, y).setAlpha(1).setScale(1).setVisible(true).setScrollFactor(onScreen ? 0 : 1);
    const within = options.keepWithin;
    if (within) t.setX(Math.min(within[1] - t.width / 2, Math.max(within[0] + t.width / 2, x)));
    const ms = options.ms ?? RUN.popMs;
    this.scene.tweens.add({ targets: t, alpha: 0, duration: ms, ease: options.fadeEase ?? 'Sine.Out' });
    this.scene.tweens.add({
      targets: t,
      y: y - (options.rise ?? (onScreen ? 40 : 60)),
      duration: ms,
      ease: 'Sine.Out',
      onComplete: () => {
        t.setVisible(false);
        this.popPool.push(t);
      },
    });
  }

  setVisible(on: boolean): void {
    for (const o of [this.treatIcon, this.treatCount, this.jumpIcon, this.jumpCount, this.manaIcon, this.manaCount, this.dots]) o.setVisible(on);
  }

  layout(width: number, anchors: HudAnchors): void {
    this.centerX = width / 2;
    this.anchors = anchors;
    this.place();
  }

  private bump(text: Phaser.GameObjects.BitmapText): void {
    this.scene.tweens.killTweensOf(text);
    text.setScale(1.25);
    this.scene.tweens.add({ targets: text, scale: 1, duration: 220, ease: 'Back.Out' });
  }

  // [icon] n, centred on x at row y; returns where the number starts and the group's width.
  private placeGroup(icon: Phaser.GameObjects.Image, count: Phaser.GameObjects.BitmapText, centerX: number, y: number, minCountWidth = 0): { left: number; countX: number } {
    const width = ICON + GAP + Math.max(count.width, minCountWidth);
    const left = centerX - width / 2;
    icon.setPosition(left + ICON / 2, y);
    count.setPosition(left + ICON + GAP, y);
    return { left, countX: left + ICON + GAP };
  }

  private place(): void {
    const a = this.anchors;
    if (!a) return;
    const topY = a.top + 30;
    const g = this.dots.clear();

    // Treats at the top centre; mana beside them only for a pet without a skill button.
    if (a.skill) this.placeGroup(this.treatIcon, this.treatCount, this.centerX, topY);
    else {
      const between = 30;
      const total = ICON + GAP + this.treatCount.width + between + ICON + GAP + Math.max(this.manaCount.width, MANA_BAR.width);
      const left = this.centerX - total / 2;
      this.placeGroup(this.treatIcon, this.treatCount, left + (ICON + GAP + this.treatCount.width) / 2, topY);
      const manaLeft = left + ICON + GAP + this.treatCount.width + between;
      this.placeGroup(this.manaIcon, this.manaCount, manaLeft + (ICON + GAP + Math.max(this.manaCount.width, MANA_BAR.width)) / 2, topY, MANA_BAR.width);
    }

    // Double jumps above JUMP, with one dot per charge towards the next double jump:
    // filled green when earned, a hollow ring while still to earn.
    const jumpY = a.jump.top - ABOVE_BUTTON;
    this.placeGroup(this.jumpIcon, this.jumpCount, a.jump.centerX, jumpY);
    const step = 13;
    const first = a.jump.centerX - ((this.chargesPerJump - 1) * step) / 2;
    for (let i = 0; i < this.chargesPerJump; i++) {
      const cx = first + i * step;
      if (i < this.progress) {
        g.fillStyle(0x46c06e, 1).fillCircle(cx, jumpY + UNDER_ROW, 5);
        g.lineStyle(2, 0xffffff, 0.95).strokeCircle(cx, jumpY + UNDER_ROW, 5);
      } else {
        g.lineStyle(2, 0xffffff, 0.8).strokeCircle(cx, jumpY + UNDER_ROW, 4);
      }
    }

    // Mana above the skill button (or by the treats), with its bar under it.
    let barLeft: number;
    let barY: number;
    if (a.skill) {
      const manaY = a.skill.top - ABOVE_BUTTON;
      this.placeGroup(this.manaIcon, this.manaCount, a.skill.centerX, manaY);
      barLeft = a.skill.centerX - MANA_BAR.width / 2;
      barY = manaY + UNDER_ROW - MANA_BAR.height / 2;
    } else {
      barLeft = this.manaCount.x;
      barY = topY + 27;
    }
    const fill = this.manaMax > 0 ? Math.max(0, Math.min(1, this.mana / this.manaMax)) : 0;
    g.fillStyle(MANA_BAR.empty, 0.85).fillRoundedRect(barLeft, barY, MANA_BAR.width, MANA_BAR.height, 4);
    if (fill > 0) g.fillStyle(MANA_BAR.fill, 1).fillRoundedRect(barLeft, barY, Math.max(MANA_BAR.height, MANA_BAR.width * fill), MANA_BAR.height, 4);
    g.lineStyle(2, 0xffffff, 0.9).strokeRoundedRect(barLeft, barY, MANA_BAR.width, MANA_BAR.height, 4);
  }
}
