import Phaser from 'phaser';
import { HOME } from '../config/homeConfig';
import { LOGICAL_WIDTH } from '../config/gameConfig';
import { playSound } from '../audio/gameAudio';
import { setting } from '../state/settingsStore';
import { TREAT_KEY } from '../loading';
import { getSelectedPet } from '../state/petSelectionStore';
import { getPetVisual, petAnimKey } from '../pets/petAtlas';

// The warp after PLAY (owner, 2026-12-11: something players look forward to). The screen dims
// and pulls away, sparks spiral into the crouching pet (the charge), then a flash: rings, treats
// and streaks burst out, the pet rockets up, and the screen turns to light. Its colours change
// from one climb to the next. Drawn in code.

// The warp on a screen that has no column of its own (the challenge list): a layer over it
// with the chosen pet in the middle.
export function playWarpOver(scene: Phaser.Scene, then: () => void): void {
  const { width, height } = scene.scale;
  const scale = Math.min(width, (height * 9) / 16) / LOGICAL_WIDTH;
  const root = scene.add.container((width - LOGICAL_WIDTH * scale) / 2, 0).setScale(scale).setDepth(100);
  const id = getSelectedPet();
  const main = getPetVisual(scene, id);
  const select = main.extra && scene.anims.exists(petAnimKey(id, 'select'));
  const visual = select ? main.extra! : main;
  const pet = scene.add.sprite(0, 0, visual.textureKey).setOrigin(visual.originX, visual.originY);
  pet.setScale(visual.spriteScale * Math.min(1, HOME.pet.max / (pet.height * visual.spriteScale)));
  pet.play(petAnimKey(id, select ? 'select' : 'idle'));
  root.add(pet);
  playWarp(scene, root, pet, height / scale, then);
}

export function playWarp(scene: Phaser.Scene, root: Phaser.GameObjects.Container, pet: Phaser.GameObjects.Sprite | null, height: number, then: () => void): void {
  const w = HOME.warp;
  const [main, second] = Phaser.Utils.Array.GetRandom([...w.palettes]);
  const x = LOGICAL_WIDTH / 2;
  const y = height * 0.48;
  const { tweens } = scene;
  tweens.killAll();
  // A whole-screen sheet: wider than the column, so a wide screen or the shake shows no edge.
  const sheet = (color: number) => scene.add.rectangle(-LOGICAL_WIDTH, -100, LOGICAL_WIDTH * 3, height + 200, color).setOrigin(0);

  // The screen's own things pull towards the pet and fade.
  for (const part of root.list as Phaser.GameObjects.Container[]) {
    if ((part as unknown) === pet) continue;
    tweens.add({ targets: part, x: Phaser.Math.Linear(part.x, x, 0.12), y: Phaser.Math.Linear(part.y, y, 0.12), alpha: 0, duration: w.chargeMs * 0.7, ease: 'Quad.In' });
  }
  const dim = sheet(w.night).setAlpha(0);
  const glow = scene.add.graphics().setPosition(x, y).setBlendMode(Phaser.BlendModes.ADD);
  for (let i = 5; i >= 1; i--) glow.fillStyle(main, 0.12).fillCircle(0, 0, 44 * i);
  glow.setScale(0.1);
  root.add([dim, glow]);
  tweens.add({ targets: dim, alpha: 0.82, duration: w.chargeMs * 0.6 });
  tweens.add({ targets: glow, scale: 1.2, duration: w.chargeMs, ease: 'Cubic.In' });

  // Sparks spiralling in.
  for (let i = 0; i < w.sparks; i++) {
    const spark = scene.add.graphics().fillStyle(i % 2 ? main : second, 1).fillCircle(0, 0, 6 + (i % 3) * 3).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    root.add(spark);
    const angle = (i / w.sparks) * Math.PI * 2 * 3;
    const from = 300 + (i % 5) * 60;
    tweens.addCounter({
      from: 0,
      to: 1,
      duration: w.chargeMs * 0.6,
      delay: (i / w.sparks) * w.chargeMs * 0.4,
      ease: 'Quad.In',
      onUpdate: (counter) => {
        const t = counter.getValue() ?? 0;
        const turn = angle + t * 3.4;
        spark.setPosition(x + Math.cos(turn) * from * (1 - t), y + Math.sin(turn) * from * (1 - t)).setAlpha(Math.min(1, t * 3) * (t < 0.95 ? 1 : 0));
      },
    });
  }

  let petScaleX = 1;
  let petScaleY = 1;
  if (pet) {
    root.bringToTop(pet);
    // About its middle from here, not its feet.
    pet.setOrigin(0.5).setPosition(x, y).setAlpha(1).setAngle(0);
    petScaleX = pet.scaleX;
    petScaleY = pet.scaleY;
    tweens.add({ targets: pet, scaleX: petScaleX * 1.2, scaleY: petScaleY * 0.78, duration: w.chargeMs, ease: 'Cubic.In' });
    tweens.add({ targets: pet, x: x + 7, duration: 35, delay: w.chargeMs * 0.45, yoyo: true, repeat: Math.floor((w.chargeMs * 0.55) / 70) - 1 });
  }
  playSound(scene, 'ultimateOrb');

  scene.time.delayedCall(w.chargeMs, () => {
    playSound(scene, 'skipFloors');
    if (setting('shake')) scene.cameras.main.shake(260, 0.012);
    tweens.add({ targets: glow, scale: 5, alpha: 0, duration: 420, ease: 'Quad.Out' });

    for (let i = 0; i < w.rings; i++) {
      const ring = scene.add.graphics().lineStyle(22 - i * 4, i % 2 ? second : main, 1).strokeCircle(0, 0, 200).setPosition(x, y).setScale(0.1);
      root.add(ring);
      tweens.add({ targets: ring, scale: 4.5, alpha: 0, duration: 520, delay: i * 80, ease: 'Cubic.Out' });
    }
    // Streaks rushing past, as if flying up.
    for (let i = 0; i < w.streaks; i++) {
      const length = Phaser.Math.Between(90, 260);
      const streak = scene.add.rectangle(Phaser.Math.Between(10, LOGICAL_WIDTH - 10), -length - Phaser.Math.Between(0, 500), Phaser.Math.Between(4, 10), length, i % 3 ? main : 0xffffff, 0.85);
      streak.setBlendMode(Phaser.BlendModes.ADD);
      root.add(streak);
      tweens.add({ targets: streak, y: height + length, duration: Phaser.Math.Between(260, 440), delay: Phaser.Math.Between(0, 160), repeat: 1, ease: 'Linear' });
    }
    if (scene.textures.exists(TREAT_KEY)) {
      for (let i = 0; i < w.treats; i++) {
        const treat = scene.add.image(x, y, TREAT_KEY);
        treat.setScale(56 / treat.width);
        root.add(treat);
        const angle = (i / w.treats) * Math.PI * 2 + 0.3;
        tweens.add({ targets: treat, x: x + Math.cos(angle) * 470, y: y + Math.sin(angle) * 470, angle: 360, alpha: 0, duration: 650, ease: 'Cubic.Out' });
      }
    }
    if (pet) {
      tweens.killTweensOf(pet);
      root.bringToTop(pet);
      pet.setPosition(x, y).setScale(petScaleX * 0.72, petScaleY * 1.45);
      tweens.add({ targets: pet, y: y + 60, duration: 90, ease: 'Quad.Out' });
      tweens.add({ targets: pet, y: -pet.displayHeight, duration: w.ms - w.chargeMs - 240, delay: 120, ease: 'Back.In' });
    }
    const flash = sheet(0xffffff).setAlpha(0.9);
    root.add(flash);
    tweens.add({ targets: flash, alpha: 0, duration: 220 });
  });

  scene.time.delayedCall(w.ms - w.fadeMs, () => {
    const light = sheet(w.light).setAlpha(0);
    root.add(light);
    tweens.add({ targets: light, alpha: 1, duration: w.fadeMs * 0.8 });
  });
  scene.time.delayedCall(w.ms, then);
}
