import Phaser from 'phaser';
import { OPENING } from '../config/openingConfig';
import { RUN } from '../config/runConfig';
import { ensureHudFont, hudText } from './hudFont';

// On-screen buttons: < and > lower-left, JUMP lower-right (GAME_DESIGN.md §4; mirrored
// for left-handed play, owner 2026-10-24: < > lower-right, JUMP lower-left). JUMP
// turns green while a double jump can be used (owner, 2026-10-23). A pet with an
// active skill also gets a skill button just left of JUMP, lit while the skill can
// fire. The lightning button, for fast play (owner, 2026-10-24), sits at the edge on
// JUMP's side, just above the SHOP button's height (the scene passes its centre): hidden until the first charge, then a meter of its
// charges, gold when ready (with TAP TO DASH for 3 s, a notice only), blue and draining
// while it runs, fading out when it ends. Purely visual plus hit-testing;
// InputController decides what is pressed.

export type TouchButtonId = 'left' | 'right' | 'jump' | 'skill' | 'fast';

// What the lightning button shows (FastPlay's phase and meter).
export interface FastButtonState {
  phase: 'charging' | 'ready' | 'active' | 'exhausted';
  fraction: number;
  charges: number;
  chargesToFill: number;
}

export const TOUCH_LAYOUT = {
  size: 128, // game px, square buttons
  jumpWidth: 168,
  gap: 20,
  margin: 28,
  hitSlop: 12, // extra touch area around each button
  skillGap: 32, // left of JUMP; more than two hit slops, so the touch areas never overlap
  fastSize: 83, // the lightning button, round (104 until 2026-10-24: 20% smaller)
  fastAboveShop: 18, // its bottom this far above the SHOP button's top
  fastFadeInMs: 200,
  fastFadeOutMs: 550,
  fastPunch: { scale: 1.35, ms: 260 }, // on each new charge and when it turns ready
  // TAP TO DASH: a notice that fast play is ready, shown this long (fading out at the end)
  // or until the tap that starts it; the player may keep it for later (owner, 2026-10-24).
  tapLabel: { showMs: 3000, popMs: 220, pulseMs: 450, fadeMs: 400 },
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
  private fast: FastButtonState = { phase: 'charging', fraction: 0, charges: 0, chargesToFill: 3 };
  // Shown (and tappable) only with a charge, ready or running; a punch scales its radius.
  private fastShown = false;
  private fastPunch = 1;
  private readonly tapLabel: Phaser.GameObjects.BitmapText;
  private readonly scene: Phaser.Scene;

  // `skillLabel`: the active skill's button text (no skill button without one).
  constructor(scene: Phaser.Scene, options: { skillLabel?: string } = {}) {
    this.scene = scene;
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
    this.buttons = { left: make('<'), right: make('>'), jump: make('JUMP'), fast: make('') };
    this.buttons.jump.label.setFontSize(36);
    if (options.skillLabel) {
      this.buttons.skill = make(options.skillLabel);
      this.buttons.skill.label.setFontSize(28);
    }
    this.buttons.fast!.bg.setAlpha(0);
    ensureHudFont(scene);
    this.tapLabel = hudText(scene, RUN.copy.fastPlay.tapToDash, 30, '#ffd34d').setScrollFactor(0).setDepth(TOUCH_LAYOUT.depth + 1).setAlpha(0);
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

  // The lightning button's meter (redrawn only when it changes visibly).
  setFastState(state: FastButtonState): void {
    const f = this.fast;
    if (f.phase === state.phase && f.charges === state.charges && Math.abs(f.fraction - state.fraction) < 0.01) return;
    const visible = (s: FastButtonState) => s.phase === 'ready' || s.phase === 'active' || (s.phase === 'charging' && s.charges > 0);
    const turnedReady = state.phase === 'ready' && f.phase !== 'ready';
    const gained = turnedReady || (state.phase === 'charging' && state.charges > f.charges);
    this.fast = state;
    if (visible(state) !== this.fastShown) this.fadeFast(visible(state));
    if (gained && this.fastShown) this.punchFast();
    if (turnedReady) this.showTapLabel(true);
    else if (f.phase === 'ready' && state.phase !== 'ready') this.showTapLabel(false);
    this.redraw('fast');
  }

  // Fade the lightning button in (a charge came) or out (fast play is over). Hidden, it
  // takes no taps at once.
  private fadeFast(on: boolean): void {
    this.fastShown = on;
    const bg = this.buttons.fast!.bg;
    this.scene.tweens.killTweensOf(bg);
    this.scene.tweens.add({ targets: bg, alpha: on ? 1 : 0, duration: on ? TOUCH_LAYOUT.fastFadeInMs : TOUCH_LAYOUT.fastFadeOutMs, ease: on ? 'Quad.Out' : 'Quad.In' });
  }

  private punchFast(): void {
    const p = TOUCH_LAYOUT.fastPunch;
    this.scene.tweens.addCounter({
      from: p.scale,
      to: 1,
      duration: p.ms,
      ease: 'Back.Out',
      onUpdate: (tween) => {
        this.fastPunch = tween.getValue() ?? 1;
        this.redraw('fast');
      },
    });
  }

  // TAP TO DASH beside the button when it turns ready: pops in, pulses twice, holds, and
  // fades out by TOUCH_LAYOUT.tapLabel.showMs; gone sooner at the tap that starts it.
  private showTapLabel(on: boolean): void {
    const label = this.tapLabel;
    this.scene.tweens.killTweensOf(label);
    if (!on) {
      if (label.alpha > 0) this.scene.tweens.add({ targets: label, alpha: 0, duration: 200 });
      return;
    }
    const t = TOUCH_LAYOUT.tapLabel;
    label.setAlpha(1).setScale(1.3);
    this.scene.tweens.chain({
      targets: label,
      tweens: [
        { scale: 1, duration: t.popMs, ease: 'Back.Out' },
        { alpha: 0.45, duration: t.pulseMs, yoyo: true, repeat: 1 },
        { alpha: 1, duration: Math.max(0, t.showMs - t.popMs - t.pulseMs * 4 - t.fadeMs) },
        { alpha: 0, duration: t.fadeMs },
      ],
    });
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
  // Left-handed mirrors the row: < > on the right, JUMP and the skill on the left.
  // `fastCenterY`: the lightning button's centre (just above SHOP's height).
  layout(width: number, height: number, insets: { bottom: number }, options: { leftHanded?: boolean; fastCenterY?: number } = {}): void {
    const { size, jumpWidth, gap, margin, skillGap } = TOUCH_LAYOUT;
    const left = !!options.leftHanded;
    const y = height - insets.bottom - margin - size;
    if (left) {
      this.buttons.left.rect.setTo(width - margin - size * 2 - gap, y, size, size);
      this.buttons.right.rect.setTo(width - margin - size, y, size, size);
      this.buttons.jump.rect.setTo(margin, y, jumpWidth, size);
      this.buttons.skill?.rect.setTo(margin + jumpWidth + skillGap, y, size, size);
    } else {
      this.buttons.left.rect.setTo(margin, y, size, size);
      this.buttons.right.rect.setTo(margin + size + gap, y, size, size);
      this.buttons.jump.rect.setTo(width - margin - jumpWidth, y, jumpWidth, size);
      this.buttons.skill?.rect.setTo(width - margin - jumpWidth - skillGap - size, y, size, size);
    }
    // The lightning button: at the screen's edge on JUMP's side, at `fastCenterY`.
    const fs = TOUCH_LAYOUT.fastSize;
    const cy = options.fastCenterY ?? height * 0.4;
    this.buttons.fast?.rect.setTo(left ? margin : width - margin - fs, cy - fs / 2, fs, fs);
    const r = this.buttons.fast!.rect;
    this.tapLabel.setOrigin(left ? 0 : 1, 0.5).setPosition(left ? r.right + 22 : r.left - 22, r.centerY);
    for (const id of this.ids) this.redraw(id);
  }

  hitTest(x: number, y: number): TouchButtonId | null {
    const s = TOUCH_LAYOUT.hitSlop;
    for (const id of this.ids) {
      if (id === 'fast' && !this.fastShown) continue;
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
    if (id === 'fast') return this.drawFast(bg, rect, pressed);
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

  // The lightning button: a round button with a bolt, and around it the meter: one arc per
  // charge while charging, full and gold when ready, a blue arc draining while fast play
  // runs, a grey one while exhausted.
  private drawFast(g: Phaser.GameObjects.Graphics, rect: Phaser.Geom.Rectangle, pressed: boolean): void {
    const f = this.fast;
    const cx = rect.centerX;
    const cy = rect.centerY;
    const r = (rect.width / 2) * this.fastPunch;
    const ready = f.phase === 'ready';
    const active = f.phase === 'active';
    const fill = ready ? 0xffc93c : active ? 0x6fd3ff : 0xffffff;
    g.fillStyle(fill, ready || active ? (pressed ? 0.95 : 0.8) : 0.18).fillCircle(cx, cy, r);
    g.lineStyle(4, 0xffffff, ready || active ? 0.95 : 0.4).strokeCircle(cx, cy, r);
    // The bolt.
    const s = r * 0.62;
    g.fillStyle(ready || active ? 0xffffff : 0xfff6e6, ready || active ? 1 : 0.6);
    g.fillPoints(
      [
        { x: cx + s * 0.15, y: cy - s },
        { x: cx - s * 0.5, y: cy + s * 0.12 },
        { x: cx - s * 0.02, y: cy + s * 0.12 },
        { x: cx - s * 0.2, y: cy + s },
        { x: cx + s * 0.55, y: cy - s * 0.2 },
        { x: cx + s * 0.05, y: cy - s * 0.2 },
      ].map((p) => new Phaser.Geom.Point(p.x, p.y)),
      true,
    );
    // The meter, a ring just outside the button.
    const ringR = r + 9;
    const start = -Math.PI / 2;
    g.lineStyle(7, 0x1d3a2b, 0.45).strokeCircle(cx, cy, ringR);
    if (f.phase === 'charging') {
      const gap = 0.18;
      const seg = (Math.PI * 2) / f.chargesToFill;
      for (let i = 0; i < f.charges; i++) {
        g.lineStyle(7, 0xffc93c, 1).beginPath();
        g.arc(cx, cy, ringR, start + i * seg + gap / 2, start + (i + 1) * seg - gap / 2);
        g.strokePath();
      }
    } else if (f.fraction > 0) {
      g.lineStyle(7, ready ? 0xffc93c : active ? 0x6fd3ff : 0x9a9a8c, 1).beginPath();
      g.arc(cx, cy, ringR, start, start + Math.PI * 2 * f.fraction);
      g.strokePath();
    }
  }
}
