import Phaser from 'phaser';
import { OPENING } from '../config/openingConfig';

// On-screen buttons: < and > lower-left, JUMP lower-right (GAME_DESIGN.md §4).
// Purely visual plus hit-testing; InputController decides what is pressed.

export type TouchButtonId = 'left' | 'right' | 'jump';

export const TOUCH_LAYOUT = {
  size: 128, // game px, square buttons
  jumpWidth: 168,
  gap: 20,
  margin: 28,
  hitSlop: 12, // extra touch area around each button
  depth: 100,
} as const;

interface Button {
  rect: Phaser.Geom.Rectangle;
  bg: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
  pressed: boolean;
}

export class TouchControls {
  private readonly buttons: Record<TouchButtonId, Button>;

  constructor(scene: Phaser.Scene) {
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
  }

  // Lay out against the screen (not the world); insets are device safe areas in game px.
  layout(width: number, height: number, insets: { bottom: number }): void {
    const { size, jumpWidth, gap, margin } = TOUCH_LAYOUT;
    const y = height - insets.bottom - margin - size;
    this.buttons.left.rect.setTo(margin, y, size, size);
    this.buttons.right.rect.setTo(margin + size + gap, y, size, size);
    this.buttons.jump.rect.setTo(width - margin - jumpWidth, y, jumpWidth, size);
    for (const id of Object.keys(this.buttons) as TouchButtonId[]) this.redraw(id);
  }

  hitTest(x: number, y: number): TouchButtonId | null {
    const s = TOUCH_LAYOUT.hitSlop;
    for (const id of Object.keys(this.buttons) as TouchButtonId[]) {
      const r = this.buttons[id].rect;
      if (x >= r.left - s && x <= r.right + s && y >= r.top - s && y <= r.bottom + s) return id;
    }
    return null;
  }

  setPressed(state: Record<TouchButtonId, boolean>): void {
    for (const id of Object.keys(this.buttons) as TouchButtonId[]) {
      if (this.buttons[id].pressed !== state[id]) {
        this.buttons[id].pressed = state[id];
        this.redraw(id);
      }
    }
  }

  private redraw(id: TouchButtonId): void {
    const { rect, bg, label, pressed } = this.buttons[id];
    bg.clear();
    bg.fillStyle(pressed ? 0x3f7a5a : 0xffffff, pressed ? 0.55 : 0.32);
    bg.fillRoundedRect(rect.x, rect.y, rect.width, rect.height, 28);
    bg.lineStyle(4, 0xffffff, 0.7);
    bg.strokeRoundedRect(rect.x, rect.y, rect.width, rect.height, 28);
    label.setPosition(rect.centerX, rect.centerY);
  }
}
