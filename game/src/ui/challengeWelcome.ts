import Phaser from 'phaser';
import { playSound } from '../audio/gameAudio';
import { CUSTOM_CLIMBS } from '../config/customClimbConfig';
import { LOGICAL_WIDTH } from '../config/gameConfig';
import { OPENING } from '../config/openingConfig';
import { getPetVisual, petAnimKey } from '../pets/petAtlas';
import { getSelectedPet } from '../state/petSelectionStore';

// Arriving on the challenge screen (owner, 2026-12-11: uplifting and encouraging, nothing dark or
// frightening for a child, and not a win either): a warm light, grassy ledges popping up one by
// one to a shining flag, the player's pet hopping up the first few and looking on up, and a cheer
// to go. Takes no taps. Drawn in code, with the pet's own art.

export function challengeWelcome(scene: Phaser.Scene): void {
  const { width, height } = scene.scale;
  const s = Math.min(width, (height * 9) / 16) / LOGICAL_WIDTH;
  const { tweens, time } = scene;
  const cfg = CUSTOM_CLIMBS.welcome;
  const root = scene.add.container(0, 0).setDepth(50);
  const add = <T extends Phaser.GameObjects.GameObject>(piece: T): T => {
    root.add(piece);
    return piece;
  };
  const later = (ms: number, act: () => void) =>
    time.delayedCall(ms, () => {
      if (root.active) act();
    });

  // Morning light over the screen.
  const light = add(scene.add.graphics().setAlpha(0));
  light.fillGradientStyle(0xbfe9ff, 0xbfe9ff, 0xfff0c2, 0xfff0c2, 1).fillRect(0, 0, width, height);
  tweens.add({ targets: light, alpha: 0.88, duration: 220 });

  // The way up, ledge by ledge.
  const ledges = 6;
  const at = (i: number) => ({ x: width / 2 + (i % 2 ? 1 : -1) * 130 * s, y: height * 0.84 - i * 128 * s });
  for (let i = 0; i < ledges; i++) {
    const { x, y } = at(i);
    const w = 190 * s;
    const ledge = add(scene.add.graphics().setPosition(x, y).setScale(0));
    ledge.fillStyle(0x9a6a43, 1).fillRoundedRect(-w / 2, 0, w, 34 * s, 16 * s);
    ledge.fillStyle(0x6fbf5a, 1).fillRoundedRect(-w / 2, -4 * s, w, 18 * s, 9 * s);
    tweens.add({ targets: ledge, scale: 1, duration: 260, delay: 80 + i * 90, ease: 'Back.Out' });
  }

  // The flag to reach, shining softly.
  const goal = at(ledges - 1);
  const glow = add(scene.add.circle(goal.x, goal.y - 60 * s, 90 * s, 0xffe27a, 0.55).setScale(0));
  tweens.add({ targets: glow, scale: 1, duration: 360, delay: 80 + ledges * 90, ease: 'Back.Out' });
  tweens.add({ targets: glow, alpha: 0.25, duration: 420, delay: 600 + ledges * 90, yoyo: true, repeat: -1 });
  const flag = add(scene.add.graphics().setPosition(goal.x, goal.y).setScale(0));
  flag.fillStyle(0x7a5a3a, 1).fillRect(-4 * s, -110 * s, 8 * s, 110 * s);
  flag.fillStyle(0xff8a3d, 1).fillTriangle(4 * s, -110 * s, 76 * s, -88 * s, 4 * s, -66 * s);
  tweens.add({ targets: flag, scale: 1, duration: 320, delay: 80 + ledges * 90, ease: 'Back.Out' });

  // The pet hops up the first ledges, then looks on up.
  const pet = getSelectedPet();
  const visual = getPetVisual(scene, pet);
  const start = at(0);
  const friend = add(
    scene.add
      .sprite(start.x, start.y, visual.textureKey)
      .setOrigin(visual.originX, visual.originY)
      .setScale(visual.spriteScale * cfg.petScale * s)
      .setAlpha(0),
  );
  friend.play(petAnimKey(pet, 'idle'));
  tweens.add({ targets: friend, alpha: 1, duration: 160, delay: 300 });
  for (let i = 1; i <= cfg.hops; i++) {
    later(cfg.firstHopMs + (i - 1) * cfg.hopEveryMs, () => {
      const from = at(i - 1);
      const to = at(i);
      friend.setFlipX(to.x < from.x);
      friend.play(petAnimKey(pet, 'rise'));
      playSound(scene, 'jump', 1 + i * 0.08);
      tweens.add({ targets: friend, x: to.x, duration: cfg.hopMs });
      tweens.chain({
        targets: friend,
        tweens: [
          { y: to.y - 70 * s, duration: cfg.hopMs * 0.6, ease: 'Quad.Out' },
          { y: to.y, duration: cfg.hopMs * 0.4, ease: 'Quad.In' },
        ],
        onComplete: () => {
          if (root.active) friend.play(petAnimKey(pet, 'idle'));
        },
      });
    });
  }

  // The cheer, under the top of the screen.
  later(cfg.wordsMs, () => {
    playSound(scene, 'ultimateOrb');
    const words = add(
      scene.add
        .text(width / 2, Math.max(height * 0.14, goal.y - 240 * s), CUSTOM_CLIMBS.copy.welcome, { fontFamily: OPENING.text.fontFamily, fontStyle: 'bold', fontSize: `${Math.round(cfg.fontSize * s)}px`, color: '#2f7d4a', stroke: '#fff6e6', strokeThickness: Math.round(16 * s), align: 'center' })
        .setOrigin(0.5)
        .setScale(0),
    );
    tweens.add({ targets: words, scale: 1, duration: 420, ease: 'Back.Out' });
  });

  tweens.add({ targets: root, alpha: 0, delay: cfg.leaveMs, duration: 360 });
  time.delayedCall(cfg.leaveMs + 400, () => root.destroy());
}
