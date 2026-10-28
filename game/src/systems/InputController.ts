import Phaser from 'phaser';
import type { TouchButtonId, TouchControls } from '../ui/TouchControls';

// Turns keyboard and touch into one movement intent (TECH_STACK.md §7).
//
// Touch state is recomputed every frame from the pointers that are down right now,
// so a release anywhere, a cancelled touch, or a thumb sliding off a button can
// never leave movement stuck.
//
// Lost releases (found on an iPhone, 2026-10-23): Safari sometimes never delivers a
// finger's touchend (Control Center, a notification, the toolbar), so Phaser keeps
// that pointer down: the pet ran on by itself, and a few such fingers filled every
// touch slot. Every touch event lists all the fingers really down (`touches`), so a
// pointer missing from the latest list is released. Losing focus releases every touch
// at once (it used to ignore touches until all were up, which never happened when a
// release was lost, and input stayed dead for the rest of the run).
//
// Taps during a slow frame (found on an iPhone, 2026-10-23): buttons are read once per
// frame, so a quick tap that began and ended inside one long frame was never seen. A
// press on JUMP or the skill button is also latched the moment the finger lands (the
// touchstart handler hit-tests it) and counts on the next frame, even if the finger
// has already lifted.
//
// Keyboard (desktop testing): Left/Right or A/D move; Space, Up or W jump (in midair:
// the earned double jump); X or Shift is the skill button (Boba's Nitro Pounce).

const TOUCH_EVENTS = ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const;

export interface MoveIntent {
  move: -1 | 0 | 1;
  jumpHeld: boolean;
  // True only on the frame the jump input goes down.
  jumpPressed: boolean;
  // True only on the frame the skill input goes down (a separate button and keys, so
  // one press can never be both a jump and a skill).
  skillPressed: boolean;
  // The ultimate button, or F.
  ultimatePressed: boolean;
}

export class InputController {
  private readonly keys: Record<'left' | 'right' | 'a' | 'd' | 'up' | 'w' | 'space' | 'x' | 'shift' | 'f', Phaser.Input.Keyboard.Key> | null;
  private wasJumpHeld = false;
  private wasSkillHeld = false;
  private wasUltimateHeld = false;
  // Identifiers of the fingers really down, from the latest touch event.
  private liveTouches: Set<number> | null = null;
  // JUMP and skill presses seen at touchstart, not yet read by update().
  private latchedJump = false;
  private latchedSkill = false;
  private latchedUltimate = false;
  private readonly onTouchEvent = (event: TouchEvent) => {
    this.liveTouches = new Set(Array.from(event.touches, (t) => t.identifier));
    if (event.type !== 'touchstart') return;
    const scale = this.scene.scale;
    for (const t of Array.from(event.changedTouches)) {
      const id = this.touch.hitTest(scale.transformX(t.pageX), scale.transformY(t.pageY));
      if (id === 'jump') this.latchedJump = true;
      if (id === 'skill') this.latchedSkill = true;
      if (id === 'ultimate') this.latchedUltimate = true;
    }
  };
  private readonly onFocusLost = () => {
    this.scene.input.keyboard?.resetKeys();
    this.liveTouches = new Set();
    this.releaseLostTouches();
  };

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly touch: TouchControls,
  ) {
    const kb = scene.input.keyboard;
    this.keys = kb
      ? (kb.addKeys({
          left: Phaser.Input.Keyboard.KeyCodes.LEFT,
          right: Phaser.Input.Keyboard.KeyCodes.RIGHT,
          a: Phaser.Input.Keyboard.KeyCodes.A,
          d: Phaser.Input.Keyboard.KeyCodes.D,
          up: Phaser.Input.Keyboard.KeyCodes.UP,
          w: Phaser.Input.Keyboard.KeyCodes.W,
          space: Phaser.Input.Keyboard.KeyCodes.SPACE,
          x: Phaser.Input.Keyboard.KeyCodes.X,
          shift: Phaser.Input.Keyboard.KeyCodes.SHIFT,
          f: Phaser.Input.Keyboard.KeyCodes.F,
        }) as InputController['keys'])
      : null;
    // The ultimate is tapped as fast as possible: a quick F press between two frames still counts.
    this.keys?.f.on('down', () => (this.latchedUltimate = true));

    scene.game.events.on(Phaser.Core.Events.BLUR, this.onFocusLost);
    scene.game.events.on(Phaser.Core.Events.HIDDEN, this.onFocusLost);
    for (const type of TOUCH_EVENTS) window.addEventListener(type, this.onTouchEvent, { capture: true, passive: true });
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
  }

  // The World Builder's live editor uses Shift to pick a second platform (owner,
  // 2026-10-27), so there it isn't the skill key (X still is).
  setShiftIsSkill(on: boolean): void {
    if (this.keys) this.keys.shift.enabled = on;
  }

  update(): MoveIntent {
    const touched: Record<TouchButtonId, boolean> = { left: false, right: false, jump: false, skill: false, ultimate: false };
    this.releaseLostTouches();
    for (const p of this.scene.input.manager.pointers) {
      if (!p.isDown) continue;
      const id = this.touch.hitTest(p.x, p.y);
      if (id) touched[id] = true;
    }
    this.touch.setPressed(touched);

    const k = this.keys;
    const left = touched.left || !!(k && (k.left.isDown || k.a.isDown));
    const right = touched.right || !!(k && (k.right.isDown || k.d.isDown));
    const jumpHeld = touched.jump || !!(k && (k.space.isDown || k.up.isDown || k.w.isDown));
    // A latched press counts even if the finger already lifted; held, it is the same press.
    const jumpPressed = (jumpHeld && !this.wasJumpHeld) || this.latchedJump;
    this.wasJumpHeld = jumpHeld || this.latchedJump;
    const skillHeld = touched.skill || !!(k && (k.x.isDown || k.shift.isDown));
    const skillPressed = (skillHeld && !this.wasSkillHeld) || this.latchedSkill;
    this.wasSkillHeld = skillHeld || this.latchedSkill;
    const ultimateHeld = touched.ultimate || !!(k && k.f.isDown);
    const ultimatePressed = (ultimateHeld && !this.wasUltimateHeld) || this.latchedUltimate;
    this.wasUltimateHeld = ultimateHeld || this.latchedUltimate;
    this.latchedJump = false;
    this.latchedSkill = false;
    this.latchedUltimate = false;

    return { move: left === right ? 0 : left ? -1 : 1, jumpHeld, jumpPressed, skillPressed, ultimatePressed };
  }

  // Free every touch pointer the browser no longer lists as down (pointer 0 is the
  // mouse). Reset also frees its slot for the next finger.
  private releaseLostTouches(): void {
    const live = this.liveTouches;
    if (!live) return;
    for (const p of this.scene.input.manager.pointers) {
      if (p.id > 0 && p.active && !live.has(p.identifier)) p.reset();
    }
  }

  destroy(): void {
    this.scene.game.events.off(Phaser.Core.Events.BLUR, this.onFocusLost);
    this.scene.game.events.off(Phaser.Core.Events.HIDDEN, this.onFocusLost);
    for (const type of TOUCH_EVENTS) window.removeEventListener(type, this.onTouchEvent, { capture: true });
  }
}
