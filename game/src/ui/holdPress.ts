import Phaser from 'phaser';
import { HOME } from '../config/homeConfig';

// A round Phaser button that opens only after being held (owner, 2026-12-11): a ring fills
// while it is held; letting go early cancels and calls onShort. Moving off, or the screen
// losing the touch, cancels too.
// onRelease: opened as the finger lifts after the hold, as a browser only lets a link open from
// a release.
export function holdToOpen(scene: Phaser.Scene, button: Phaser.GameObjects.Container, radius: number, onOpen: () => void, onShort: () => void, onRelease = false): void {
  let held = false;
  const ring = scene.add.graphics();
  button.add(ring);
  let tween: Phaser.Tweens.Tween | null = null;
  const stop = () => {
    held = false;
    tween?.remove();
    tween = null;
    if (ring.scene) ring.clear();
  };
  button.setSize(radius * 2, radius * 2).setInteractive({ useHandCursor: true });
  button.on(Phaser.Input.Events.POINTER_DOWN, () => {
    stop();
    tween = scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: HOME.holdMs,
      onUpdate: (counter) => {
        ring.clear().lineStyle(12, 0x46a566, 1);
        ring.beginPath().arc(0, 0, radius + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (counter.getValue() ?? 0)).strokePath();
      },
      onComplete: () => {
        tween = null;
        if (onRelease) {
          held = true;
          return;
        }
        stop();
        onOpen();
      },
    });
  });
  button.on(Phaser.Input.Events.POINTER_UP, () => {
    const opening = held;
    const early = !!tween;
    stop();
    if (opening) onOpen();
    else if (early) onShort();
  });
  button.on(Phaser.Input.Events.POINTER_OUT, stop);
  scene.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, stop);
  button.once(Phaser.GameObjects.Events.DESTROY, () => {
    tween?.remove();
    tween = null;
    scene.input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, stop);
  });
}

// The mark on a button that must be held (owner, 2026-12-11): an hourglass, about 100 px
// across at scale 1. Drawn in code (no art for it).
export function hourglass(scene: Phaser.Scene, x: number, y: number, scale: number): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics().setPosition(x, y).setScale(scale);
  g.fillStyle(0xfff6e6, 1).fillCircle(0, 0, 52).lineStyle(8, 0xe0a92e, 1).strokeCircle(0, 0, 52);
  g.fillStyle(0xe0a92e, 1).fillRoundedRect(-28, -36, 56, 9, 4).fillRoundedRect(-28, 27, 56, 9, 4);
  g.fillTriangle(-23, -27, 23, -27, 0, 0).fillTriangle(-23, 27, 23, 27, 0, 0);
  return g;
}
