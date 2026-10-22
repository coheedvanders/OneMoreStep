import Phaser from 'phaser';
import type { TouchButtonId, TouchControls } from '../ui/TouchControls';

// Turns keyboard and touch into one movement intent (TECH_STACK.md §7).
//
// Touch state is recomputed every frame from the pointers that are down right now,
// so a release anywhere, a cancelled touch, or a thumb sliding off a button can
// never leave movement stuck. After the page loses focus, touches are ignored until
// every pointer is up, in case the browser never delivered their release.
//
// Keyboard (desktop testing): Left/Right or A/D move; Space, Up or W jump; X or Shift
// uses a Nitro charge (the midair action button, owner 2026-10-22).

export interface MoveIntent {
  move: -1 | 0 | 1;
  jumpHeld: boolean;
  // True only on the frame the jump input goes down.
  jumpPressed: boolean;
  // True only on the frame the Nitro (midair action) input goes down. A separate
  // button and keys, so one press can never be both a jump and a Nitro.
  nitroPressed: boolean;
}

export class InputController {
  private readonly keys: Record<'left' | 'right' | 'a' | 'd' | 'up' | 'w' | 'space' | 'x' | 'shift', Phaser.Input.Keyboard.Key> | null;
  private wasJumpHeld = false;
  private wasNitroHeld = false;
  private ignorePointersUntilReleased = false;
  private readonly onFocusLost = () => {
    this.scene.input.keyboard?.resetKeys();
    this.ignorePointersUntilReleased = true;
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
        }) as InputController['keys'])
      : null;

    scene.game.events.on(Phaser.Core.Events.BLUR, this.onFocusLost);
    scene.game.events.on(Phaser.Core.Events.HIDDEN, this.onFocusLost);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
  }

  update(): MoveIntent {
    const touched: Record<TouchButtonId, boolean> = { left: false, right: false, jump: false, nitro: false };
    const pointers = this.scene.input.manager.pointers;
    const anyDown = pointers.some((p) => p.isDown);
    if (this.ignorePointersUntilReleased && !anyDown) this.ignorePointersUntilReleased = false;
    if (!this.ignorePointersUntilReleased) {
      for (const p of pointers) {
        if (!p.isDown) continue;
        const id = this.touch.hitTest(p.x, p.y);
        if (id) touched[id] = true;
      }
    }
    this.touch.setPressed(touched);

    const k = this.keys;
    const left = touched.left || !!(k && (k.left.isDown || k.a.isDown));
    const right = touched.right || !!(k && (k.right.isDown || k.d.isDown));
    const jumpHeld = touched.jump || !!(k && (k.space.isDown || k.up.isDown || k.w.isDown));
    const jumpPressed = jumpHeld && !this.wasJumpHeld;
    this.wasJumpHeld = jumpHeld;
    const nitroHeld = touched.nitro || !!(k && (k.x.isDown || k.shift.isDown));
    const nitroPressed = nitroHeld && !this.wasNitroHeld;
    this.wasNitroHeld = nitroHeld;

    return { move: left === right ? 0 : left ? -1 : 1, jumpHeld, jumpPressed, nitroPressed };
  }

  destroy(): void {
    this.scene.game.events.off(Phaser.Core.Events.BLUR, this.onFocusLost);
    this.scene.game.events.off(Phaser.Core.Events.HIDDEN, this.onFocusLost);
  }
}
