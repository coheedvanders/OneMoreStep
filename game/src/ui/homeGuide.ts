import Phaser from 'phaser';
import { HOME } from '../config/homeConfig';
import { OPENING } from '../config/openingConfig';
import { LOGICAL_WIDTH } from '../config/gameConfig';

// The wisp that shows a new player around the home screen (owner, 2026-12-11): a little light
// with a face flies to one thing at a time, which stays bright while the rest dims, and says a
// few words. A tap moves on; SKIP ends it. Drawn in code (no art for it).

export type GuideSpot = 'pet' | 'tiles' | 'treats' | 'swap' | 'menu' | 'play';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface GuideView {
  box: Box;
  text: string;
  // Where the wisp flies from.
  from: { x: number; y: number };
  columnHeight: number;
  // SKIP's place: under PLAY, clear of the other things.
  skipY: number;
  // A tap, at this point in the column's own px.
  onTap: (x: number, y: number) => void;
  onSkip: () => void;
}

// Draws one step into `root`; returns where the wisp ends up.
export function drawGuide(scene: Phaser.Scene, root: Phaser.GameObjects.Container, view: GuideView): { x: number; y: number } {
  const g = HOME.guide;
  const { box, columnHeight } = view;
  const left = box.x - box.w / 2 - g.pad;
  const top = box.y - box.h / 2 - g.pad;
  const right = box.x + box.w / 2 + g.pad;
  const bottom = box.y + box.h / 2 + g.pad;

  const dim = scene.add.graphics().fillStyle(0x10261b, g.dim);
  dim.fillRect(0, 0, LOGICAL_WIDTH, Math.max(0, top)).fillRect(0, bottom, LOGICAL_WIDTH, columnHeight - bottom);
  dim.fillRect(0, top, Math.max(0, left), bottom - top).fillRect(right, top, Math.max(0, LOGICAL_WIDTH - right), bottom - top);
  // Takes every tap, so nothing under it is pressed.
  const catcher = scene.add.rectangle(0, 0, LOGICAL_WIDTH, columnHeight, 0, 0).setOrigin(0).setInteractive();
  catcher.on(Phaser.Input.Events.POINTER_DOWN, (_p: unknown, localX: number, localY: number) => view.onTap(localX, localY));

  const ring = scene.add.graphics().lineStyle(9, 0xffd35c, 1).strokeRoundedRect(-(right - left) / 2, -(bottom - top) / 2, right - left, bottom - top, 34);
  ring.setPosition(box.x, box.y);
  scene.tweens.add({ targets: ring, scale: 1.05, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  root.add([catcher, dim, ring]);

  // The words go on whichever side of the thing has more room, the wisp between.
  const below = box.y < columnHeight / 2;
  const words = scene.add
    .text(0, 0, view.text, { fontFamily: OPENING.text.fontFamily, fontStyle: 'bold', fontSize: `${g.fontSize}px`, color: '#3f2a1a', align: 'center', wordWrap: { width: g.wrap } })
    .setOrigin(0.5);
  const hint = scene.add.text(0, 0, g.next, { fontFamily: OPENING.text.fontFamily, fontSize: '24px', color: '#7a6a55' }).setOrigin(0.5);
  const width = Math.max(words.width, hint.width) + 64;
  const height = words.height + 84;
  words.setY(-18);
  hint.setY(height / 2 - 30);
  const card = scene.add.graphics().fillStyle(0xfff6e6, 1).fillRoundedRect(-width / 2, -height / 2, width, height, 34).lineStyle(6, 0x3f7a5a, 1).strokeRoundedRect(-width / 2, -height / 2, width, height, 34);
  const sign = below ? 1 : -1;
  const edge = below ? bottom : top;
  const wispAt = { x: Phaser.Math.Clamp(box.x, 80, LOGICAL_WIDTH - 80), y: edge + sign * 66 };
  const bubble = scene.add.container(Phaser.Math.Clamp(box.x, width / 2 + 16, LOGICAL_WIDTH - width / 2 - 16), edge + sign * (132 + height / 2), [card, words, hint]);
  bubble.setScale(0.6).setAlpha(0);
  scene.tweens.add({ targets: bubble, scale: 1, alpha: 1, duration: 260, delay: 260, ease: 'Back.Out' });

  const wisp = drawWisp(scene);
  wisp.setPosition(view.from.x, view.from.y);
  scene.tweens.add({
    targets: wisp,
    x: wispAt.x,
    y: wispAt.y,
    duration: g.flyMs,
    ease: 'Cubic.InOut',
    onComplete: () => scene.tweens.add({ targets: wisp, y: wispAt.y + 14, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.InOut' }),
  });

  const skipWords = scene.add.text(0, 0, g.skip, { fontFamily: OPENING.text.fontFamily, fontStyle: 'bold', fontSize: '28px', color: '#fff6e6' }).setOrigin(0.5);
  const skipBack = scene.add.graphics().fillStyle(0x3f2a1a, 0.9).fillRoundedRect(-75, -26, 150, 52, 26);
  const skip = scene.add.container(LOGICAL_WIDTH / 2, view.skipY, [skipBack, skipWords]).setSize(150, 52).setInteractive();
  skip.on(Phaser.Input.Events.POINTER_DOWN, view.onSkip);
  root.add([bubble, wisp, skip]);
  return wispAt;
}

function drawWisp(scene: Phaser.Scene): Phaser.GameObjects.Container {
  const glow = scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
  for (let i = 4; i >= 1; i--) glow.fillStyle(0xffe28a, 0.16).fillCircle(0, 0, 22 + i * 12);
  const body = scene.add.graphics().fillStyle(0xfff6c9, 1).fillCircle(0, 0, 36);
  body.fillStyle(0x3f2a1a, 1).fillCircle(-12, -4, 6).fillCircle(12, -4, 6);
  body.lineStyle(5, 0x3f2a1a, 1).beginPath().arc(0, 6, 11, 0.25, Math.PI - 0.25).strokePath();
  body.fillStyle(0xffffff, 1).fillCircle(-10, -6, 2).fillCircle(14, -6, 2);
  scene.tweens.add({ targets: glow, scale: 1.25, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  const sparks = Array.from({ length: 3 }, (_, i) => {
    const spark = scene.add.graphics().fillStyle(0xffe28a, 1).fillCircle(0, 0, 6);
    scene.tweens.add({ targets: spark, x: { from: -20 + i * 20, to: -34 + i * 34 }, y: { from: 30, to: 76 }, alpha: { from: 1, to: 0 }, duration: 700, delay: i * 230, repeat: -1 });
    return spark;
  });
  return scene.add.container(0, 0, [glow, ...sparks, body]);
}
