import Phaser from 'phaser';
import { OPENING } from '../config/openingConfig';

// On-screen buttons: < and > lower-left, JUMP lower-right (GAME_DESIGN.md §4), and in
// the run a NITRO button above JUMP for the midair Nitro charge (owner, 2026-10-22),
// showing how many charges are held and dimmed when one can't be used.
// Purely visual plus hit-testing; InputController decides what is pressed.

export type TouchButtonId = 'left' | 'right' | 'jump' | 'nitro';

export const TOUCH_LAYOUT = {
  size: 128, // game px, square buttons
  jumpWidth: 168,
  gap: 20,
  margin: 28,
  hitSlop: 12, // extra touch area around each button
  nitroHeight: 112,
  nitroGap: 36, // above JUMP; more than two hit slops, so the touch areas never overlap
  depth: 100,
} as const;

interface Button {
  rect: Phaser.Geom.Rectangle;
  bg: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
  pressed: boolean;
}

export class TouchControls {
  private readonly buttons: Partial<Record<TouchButtonId, Button>> & Record<'left' | 'right' | 'jump', Button>;
  private nitro = { count: -1, available: false };

  constructor(scene: Phaser.Scene, options: { nitro?: boolean } = {}) {
    const make = (text: string): Button => ({
      rect: new Phaser.Geom.Rectangle(),
      bg: scene.add.graphics().setScrollFactor(0).setDepth(TOUCH_LAYOUT.depth),
      label: scene.add
        .text(0, 0, text, {
          fontFamily: OPENING.text.fontFamily,
          fontStyle: 'bold',
          fontSize: '44px',
          color: '#ffffff',
          stroke: '#3f7a5a',
          strokeThickness: 6,
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(TOUCH_LAYOUT.depth + 1),
      pressed: false,
    });
    this.buttons = { left: make('<'), right: make('>'), jump: make('JUMP') };
    this.buttons.jump.label.setFontSize(36);
    if (options.nitro) {
      this.buttons.nitro = make('NITRO');
      this.buttons.nitro.label.setFontSize(30).setAlign('center').setLineSpacing(-6);
    }
  }

  private get ids(): TouchButtonId[] {
    return Object.keys(this.buttons) as TouchButtonId[];
  }

  // The Nitro button's charge count and whether a charge can be used right now.
  setNitro(count: number, available: boolean): void {
    if (!this.buttons.nitro || (count === this.nitro.count && available === this.nitro.available)) return;
    this.nitro = { count, available };
    this.buttons.nitro.label.setText(`NITRO\n${count}`);
    this.redraw('nitro');
  }

  // Screen rectangle of a button (for feedback placed next to it).
  rectOf(id: TouchButtonId): Phaser.Geom.Rectangle | undefined {
    return this.buttons[id]?.rect;
  }

  // Lay out against the screen (not the world); insets are device safe areas in game px.
  layout(width: number, height: number, insets: { bottom: number }): void {
    const { size, jumpWidth, gap, margin } = TOUCH_LAYOUT;
    const y = height - insets.bottom - margin - size;
    this.buttons.left.rect.setTo(margin, y, size, size);
    this.buttons.right.rect.setTo(margin + size + gap, y, size, size);
    this.buttons.jump.rect.setTo(width - margin - jumpWidth, y, jumpWidth, size);
    this.buttons.nitro?.rect.setTo(width - margin - jumpWidth, y - TOUCH_LAYOUT.nitroGap - TOUCH_LAYOUT.nitroHeight, jumpWidth, TOUCH_LAYOUT.nitroHeight);
    for (const id of this.ids) this.redraw(id);
  }

  hitTest(x: number, y: number): TouchButtonId | null {
    const s = TOUCH_LAYOUT.hitSlop;
    for (const id of this.ids) {
      const r = this.buttons[id]!.rect;
      if (x >= r.left - s && x <= r.right + s && y >= r.top - s && y <= r.bottom + s) return id;
    }
    return null;
  }

  setPressed(state: Record<TouchButtonId, boolean>): void {
    for (const id of this.ids) {
      const button = this.buttons[id]!;
      if (button.pressed !== state[id]) {
        button.pressed = state[id];
        this.redraw(id);
      }
    }
  }

  private redraw(id: TouchButtonId): void {
    const { rect, bg, label, pressed } = this.buttons[id]!;
    bg.clear();
    if (id === 'nitro') {
      // Coral when a charge can be used, faded when not.
      const on = this.nitro.available;
      bg.fillStyle(on ? (pressed ? 0xc8574a : 0xf08a7a) : 0xffffff, on ? 0.75 : 0.18);
      bg.fillRoundedRect(rect.x, rect.y, rect.width, rect.height, 28);
      bg.lineStyle(4, 0xffffff, on ? 0.9 : 0.35);
      bg.strokeRoundedRect(rect.x, rect.y, rect.width, rect.height, 28);
      label.setPosition(rect.centerX, rect.centerY).setAlpha(on ? 1 : 0.45);
      return;
    }
    bg.fillStyle(pressed ? 0x3f7a5a : 0xffffff, pressed ? 0.55 : 0.32);
    bg.fillRoundedRect(rect.x, rect.y, rect.width, rect.height, 28);
    bg.lineStyle(4, 0xffffff, 0.7);
    bg.strokeRoundedRect(rect.x, rect.y, rect.width, rect.height, 28);
    label.setPosition(rect.centerX, rect.centerY);
  }
}
