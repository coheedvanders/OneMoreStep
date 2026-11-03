import Phaser from 'phaser';
import { OPENING } from '../config/openingConfig';
import type { PetUltimate } from '../../../shared/src/content/schema';
import { ensureHudFont, hudText } from './hudFont';
import { moveButtonSize } from './touchSize';
import { drawUltimateIcon } from './ultimateIcons';

// On-screen buttons: < and > lower-left, JUMP lower-right (GAME_DESIGN.md §4; mirrored
// for left-handed play, owner 2026-10-24: < > lower-right, JUMP lower-left). JUMP
// turns green while a double jump can be used (owner, 2026-10-23). A pet with an
// active skill also gets a skill button just left of JUMP, lit while the skill can
// fire. The ultimate button (owner, 2026-10-24 as fast play's lightning button; the
// pet's own icon since 2026-10-25: Choco's wind, Boba's rocket) sits at the edge on
// JUMP's side, just above the SHOP button's height (the scene passes its centre): hidden
// until the meter has some charge, then the meter around it, gold when full (with TAP TO
// DASH or TAP TO BOOST for 3 s, a notice only), blue and draining while it runs, fading
// out when it ends. Purely visual plus hit-testing; InputController decides what is
// pressed.

export type TouchButtonId = 'left' | 'right' | 'jump' | 'skill' | 'ultimate';

// What the ultimate button shows (the meter's phase and fill).
export interface UltimateButtonState {
  phase: 'charging' | 'ready' | 'active' | 'exhausted';
  fraction: number; // the charge while charging, the time left while active or exhausted
}

export const TOUCH_LAYOUT = {
  size: 128, // game px, square buttons (JUMP's height, the skill button)
  // < and > (owner, 2026-10-31: bigger; research in GAME_DESIGN.md §4): 16 mm tall on the
  // phone, as wide as 16 mm when the row has room (else its room: ~13 mm on a 6.1" phone),
  // never under `size`. TEMPORARY: cssPxPerMm, an assumed phone average (5.6-6.4).
  move: { mm: 16, cssPxPerMm: 6, minPx: 128 },
  jumpWidth: 168,
  gap: 20,
  margin: 28,
  hitSlop: 12, // extra touch area around each button
  skillGap: 32, // left of JUMP; more than two hit slops, so the touch areas never overlap
  ultimateSize: 83, // the ultimate button, round (104 until 2026-10-24: 20% smaller)
  ultimateAboveShop: 18, // its bottom this far above the SHOP button's top
  ultimateFadeInMs: 200,
  ultimateFadeOutMs: 550,
  ultimatePunch: { scale: 1.35, ms: 260 }, // on each gain of charge and when it turns ready
  // TAP TO DASH / BOOST: a notice that the ultimate is ready, shown this long (fading out
  // at the end) or until the tap that starts it; the player may keep it for later (owner,
  // 2026-10-24).
  tapLabel: { showMs: 3000, popMs: 220, pulseMs: 450, fadeMs: 400 },
  // TAP TAP! and a ring round the button while the ultimate runs untapped (owner, 2026-11-03).
  tapPrompt: { fontSize: 40, gap: 22, ringPad: 8, ringWidth: 7, ringColor: 0xffd34d, ringGrow: 1.35, pulseMs: 240 },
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
  private ult: UltimateButtonState = { phase: 'charging', fraction: 0 };
  // Shown (and tappable) only with some charge, ready or running; a punch scales its radius.
  private ultShown = false;
  private ultPunch = 1;
  private readonly ultIcon: PetUltimate | null;
  private readonly tapLabel: Phaser.GameObjects.BitmapText;
  private readonly tapPromptLabel: Phaser.GameObjects.BitmapText;
  private readonly tapPromptRing: Phaser.GameObjects.Graphics;
  private tapPromptOn = false;
  private readonly scene: Phaser.Scene;

  // `skillLabel`: the active skill's button text (no skill button without one).
  // `ultimate`: the pet's ultimate, for its icon (no ultimate button without one), and
  // `tapLabel` the notice shown when it turns ready.
  constructor(scene: Phaser.Scene, options: { skillLabel?: string; ultimate?: PetUltimate | null; tapLabel?: string; tapPrompt?: string } = {}) {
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
    this.buttons = { left: make('<'), right: make('>'), jump: make('JUMP') };
    this.ultIcon = options.ultimate ?? null;
    if (this.ultIcon) this.buttons.ultimate = make('');
    this.buttons.jump.label.setFontSize(36);
    if (options.skillLabel) {
      this.buttons.skill = make(options.skillLabel);
      this.buttons.skill.label.setFontSize(28);
    }
    this.buttons.ultimate?.bg.setAlpha(0);
    ensureHudFont(scene);
    this.tapLabel = hudText(scene, options.tapLabel ?? '', 30, '#ffd34d').setScrollFactor(0).setDepth(TOUCH_LAYOUT.depth + 1).setAlpha(0);
    const prompt = TOUCH_LAYOUT.tapPrompt;
    this.tapPromptLabel = hudText(scene, options.tapPrompt ?? '', prompt.fontSize, '#ffd34d').setScrollFactor(0).setDepth(TOUCH_LAYOUT.depth + 1).setVisible(false);
    this.tapPromptRing = scene.add.graphics().setScrollFactor(0).setDepth(TOUCH_LAYOUT.depth + 1).setVisible(false);
    this.tapPromptRing.lineStyle(prompt.ringWidth, prompt.ringColor, 1).strokeCircle(0, 0, TOUCH_LAYOUT.ultimateSize / 2 + prompt.ringPad);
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

  // The ultimate button's meter (redrawn only when it changes visibly).
  setUltimateState(state: UltimateButtonState): void {
    if (!this.buttons.ultimate) return;
    const f = this.ult;
    if (f.phase === state.phase && Math.abs(f.fraction - state.fraction) < 0.005) return;
    const visible = (s: UltimateButtonState) => s.phase === 'ready' || s.phase === 'active' || (s.phase === 'charging' && s.fraction > 0);
    const turnedReady = state.phase === 'ready' && f.phase !== 'ready';
    const gained = turnedReady || (state.phase === 'charging' && f.phase === 'charging' && state.fraction > f.fraction);
    this.ult = state;
    if (visible(state) !== this.ultShown) this.fadeUltimate(visible(state));
    if (gained && this.ultShown) this.punchUltimate();
    if (turnedReady) this.showTapLabel(true);
    else if (f.phase === 'ready' && state.phase !== 'ready') this.showTapLabel(false);
    this.redraw('ultimate');
  }

  // Fade the ultimate button in (charge came) or out (the ultimate is over). Hidden, it
  // takes no taps at once.
  private fadeUltimate(on: boolean): void {
    this.ultShown = on;
    const bg = this.buttons.ultimate!.bg;
    this.scene.tweens.killTweensOf(bg);
    this.scene.tweens.add({ targets: bg, alpha: on ? 1 : 0, duration: on ? TOUCH_LAYOUT.ultimateFadeInMs : TOUCH_LAYOUT.ultimateFadeOutMs, ease: on ? 'Quad.Out' : 'Quad.In' });
  }

  private punchUltimate(): void {
    const p = TOUCH_LAYOUT.ultimatePunch;
    this.scene.tweens.addCounter({
      from: p.scale,
      to: 1,
      duration: p.ms,
      ease: 'Back.Out',
      onUpdate: (tween) => {
        this.ultPunch = tween.getValue() ?? 1;
        this.redraw('ultimate');
      },
    });
  }

  // TAP TO DASH / BOOST beside the button when it turns ready: pops in, pulses twice, holds, and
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

  // TAP TAP! and the ring pulsing, while the player isn't tapping a running ultimate.
  setTapPrompt(on: boolean): void {
    if (on === this.tapPromptOn || !this.buttons.ultimate) return;
    this.tapPromptOn = on;
    const { tweens } = this.scene;
    const ring = this.tapPromptRing;
    const label = this.tapPromptLabel;
    tweens.killTweensOf([ring, label]);
    ring.setVisible(on).setScale(1).setAlpha(1);
    label.setVisible(on).setScale(1);
    if (!on) return;
    const p = TOUCH_LAYOUT.tapPrompt;
    tweens.add({ targets: ring, scale: p.ringGrow, alpha: 0.2, duration: p.pulseMs, repeat: -1, ease: 'Quad.Out' });
    tweens.add({ targets: label, scale: 1.18, duration: p.pulseMs, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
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
  // `ultimateCenterY`: the ultimate button's centre (just above SHOP's height).
  layout(width: number, height: number, insets: { bottom: number }, options: { leftHanded?: boolean; ultimateCenterY?: number } = {}): void {
    const { size, jumpWidth, gap, margin, skillGap, hitSlop } = TOUCH_LAYOUT;
    const left = !!options.leftHanded;
    const bottom = height - insets.bottom - margin;
    const y = bottom - size;
    // < and > in real mm, as wide as the row allows: the rest of it, plus room for both
    // hit slops between > and the skill button (or JUMP), so their touch areas never meet.
    const others = jumpWidth + (this.buttons.skill ? skillGap + size : 0);
    const room = (width - margin * 2 - gap - others - hitSlop * 2) / 2;
    const move = moveButtonSize(TOUCH_LAYOUT.move, this.scene.scale.displayScale.x, room);
    const my = bottom - move.height;
    if (left) {
      this.buttons.left.rect.setTo(width - margin - move.width * 2 - gap, my, move.width, move.height);
      this.buttons.right.rect.setTo(width - margin - move.width, my, move.width, move.height);
      this.buttons.jump.rect.setTo(margin, y, jumpWidth, size);
      this.buttons.skill?.rect.setTo(margin + jumpWidth + skillGap, y, size, size);
    } else {
      this.buttons.left.rect.setTo(margin, my, move.width, move.height);
      this.buttons.right.rect.setTo(margin + move.width + gap, my, move.width, move.height);
      this.buttons.jump.rect.setTo(width - margin - jumpWidth, y, jumpWidth, size);
      this.buttons.skill?.rect.setTo(width - margin - jumpWidth - skillGap - size, y, size, size);
    }
    // The ultimate button: at the screen's edge on JUMP's side, at `ultimateCenterY`.
    const us = TOUCH_LAYOUT.ultimateSize;
    const cy = options.ultimateCenterY ?? height * 0.4;
    const r = this.buttons.ultimate?.rect;
    if (r) {
      r.setTo(left ? margin : width - margin - us, cy - us / 2, us, us);
      this.tapLabel.setOrigin(left ? 0 : 1, 0.5).setPosition(left ? r.right + 22 : r.left - 22, r.centerY);
      this.tapPromptLabel.setOrigin(left ? 0 : 1, 0.5).setPosition(left ? r.right + TOUCH_LAYOUT.tapPrompt.gap : r.left - TOUCH_LAYOUT.tapPrompt.gap, r.centerY);
      this.tapPromptRing.setPosition(r.centerX, r.centerY);
    }
    for (const id of this.ids) this.redraw(id);
  }

  hitTest(x: number, y: number): TouchButtonId | null {
    const s = TOUCH_LAYOUT.hitSlop;
    for (const id of this.ids) {
      if (id === 'ultimate' && !this.ultShown) continue;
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
    if (id === 'ultimate') return this.drawUltimate(bg, rect, pressed);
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

  // The ultimate button: a round button with the pet's ultimate icon, and around it the
  // meter: filling gold while charging, full when ready, a blue arc draining while the
  // ultimate runs, a grey one while exhausted.
  private drawUltimate(g: Phaser.GameObjects.Graphics, rect: Phaser.Geom.Rectangle, pressed: boolean): void {
    const f = this.ult;
    const cx = rect.centerX;
    const cy = rect.centerY;
    const r = (rect.width / 2) * this.ultPunch;
    const ready = f.phase === 'ready';
    const active = f.phase === 'active';
    const fill = ready ? 0xffc93c : active ? 0x6fd3ff : 0xffffff;
    g.fillStyle(fill, ready || active ? (pressed ? 0.95 : 0.8) : 0.18).fillCircle(cx, cy, r);
    g.lineStyle(4, 0xffffff, ready || active ? 0.95 : 0.4).strokeCircle(cx, cy, r);
    // The pet's icon.
    if (this.ultIcon) drawUltimateIcon(g, this.ultIcon, cx, cy, r * 0.62, ready || active ? 0xffffff : 0xfff6e6, ready || active ? 1 : 0.6);
    // The meter, a ring just outside the button.
    const ringR = r + 9;
    const start = -Math.PI / 2;
    g.lineStyle(7, 0x1d3a2b, 0.45).strokeCircle(cx, cy, ringR);
    if (f.fraction > 0) {
      g.lineStyle(7, ready || f.phase === 'charging' ? 0xffc93c : active ? 0x6fd3ff : 0x9a9a8c, 1).beginPath();
      g.arc(cx, cy, ringR, start, start + Math.PI * 2 * f.fraction);
      g.strokePath();
    }
  }
}
