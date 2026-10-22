import Phaser from 'phaser';
import { OPENING } from '../config/openingConfig';

// On-screen buttons: < and > lower-left, JUMP lower-right (GAME_DESIGN.md §4). JUMP
// turns green while a double jump can be used (owner, 2026-10-23). A pet with an
// active skill also gets a skill button just left of JUMP, lit while the skill can
// fire. Purely visual plus hit-testing; InputController decides what is pressed.

export type TouchButtonId = 'left' | 'right' | 'jump' | 'skill';

export const TOUCH_LAYOUT = {
  size: 128, // game px, square buttons
  jumpWidth: 168,
  gap: 20,
  margin: 28,
  hitSlop: 12, // extra touch area around each button
  skillGap: 32, // left of JUMP; more than two hit slops, so the touch areas never overlap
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
  private skillReady = false;
  private jumpBoost = false;

  // `skillLabel`: the active skill's button text (no skill button without one).
  constructor(scene: Phaser.Scene, options: { skillLabel?: string } = {}) {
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
    if (options.skillLabel) {
      this.buttons.skill = make(options.skillLabel);
      this.buttons.skill.label.setFontSize(28);
    }
  }

  private get ids(): TouchButtonId[] {
    return Object.keys(this.buttons) as TouchButtonId[];
  }

  // Whether the skill can fire right now (lights the skill button).
  setSkillReady(ready: boolean): void {
    if (!this.buttons.skill || ready === this.skillReady) return;
    this.skillReady = ready;
    this.redraw('skill');
  }

  // Whether JUMP would be a double jump right now (turns JUMP green).
  setJumpBoost(on: boolean): void {
    if (on === this.jumpBoost) return;
    this.jumpBoost = on;
    this.redraw('jump');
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
    this.buttons.skill?.rect.setTo(width - margin - jumpWidth - TOUCH_LAYOUT.skillGap - size, y, size, size);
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
    if (id === 'skill' || (id === 'jump' && this.jumpBoost)) {
      // Skill: coral when it can fire, faded when not. JUMP: green while a double jump
      // can be used.
      const on = id === 'jump' || this.skillReady;
      const color = id === 'jump' ? (pressed ? 0x2e9e57 : 0x46c06e) : pressed ? 0xc8574a : 0xf08a7a;
      bg.fillStyle(on ? color : 0xffffff, on ? 0.78 : 0.18);
      bg.fillRoundedRect(rect.x, rect.y, rect.width, rect.height, 28);
      bg.lineStyle(4, 0xffffff, on ? 0.95 : 0.35);
      bg.strokeRoundedRect(rect.x, rect.y, rect.width, rect.height, 28);
      label.setPosition(rect.centerX, rect.centerY).setAlpha(on ? 1 : 0.45);
      return;
    }
    label.setAlpha(1);
    bg.fillStyle(pressed ? 0x3f7a5a : 0xffffff, pressed ? 0.55 : 0.32);
    bg.fillRoundedRect(rect.x, rect.y, rect.width, rect.height, 28);
    bg.lineStyle(4, 0xffffff, 0.7);
    bg.strokeRoundedRect(rect.x, rect.y, rect.width, rect.height, 28);
    label.setPosition(rect.centerX, rect.centerY);
  }
}
