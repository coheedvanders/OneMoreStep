import Phaser from 'phaser';
import { GAME, loadImage, textureKey } from '../content/content';
import { bakeFrames, type BakedFrames } from './bakeFrames';

// The shared item art (content/game.json items, assets/item; owner 2026-10-23): the
// treat's spin and the mana-flask and double-jump icons, baked small once and reused
// by the run, the HUD, and the store.

const BAKED = { treat: 'item:treat', manaFlask: 'item:mana-flask', doubleJump: 'item:double-jump' } as const;
const TREAT_ANIM = 'item:treat-spin';
const BAKE_HEIGHT = 96; // px: twice the largest size any of them is drawn

export function loadItemArt(scene: Phaser.Scene): void {
  if (!scene.textures.exists(BAKED.treat)) loadImage(scene, GAME.items.treat.image);
  if (!scene.textures.exists(BAKED.manaFlask)) loadImage(scene, GAME.items.manaFlask.image);
  if (!scene.textures.exists(BAKED.doubleJump)) loadImage(scene, GAME.items.doubleJump.image);
}

export interface ItemArt {
  treat: BakedFrames & { anim: string };
  manaFlask: BakedFrames;
  doubleJump: BakedFrames;
}

// Bake the item art (once per game) and register the treat's spin animation.
export function prepareItemArt(scene: Phaser.Scene): ItemArt {
  const { treat, manaFlask, doubleJump } = GAME.items;
  const treatFrames = bakeFrames(scene, textureKey(treat.image), treat.frames, BAKED.treat, BAKE_HEIGHT, true);
  if (!scene.anims.exists(TREAT_ANIM)) {
    scene.anims.create({ key: TREAT_ANIM, frames: treatFrames.frames.map((frame) => ({ key: BAKED.treat, frame })), frameRate: treat.fps, repeat: -1 });
  }
  return {
    treat: { ...treatFrames, anim: TREAT_ANIM },
    manaFlask: bakeFrames(scene, textureKey(manaFlask.image), [manaFlask.visibleBox], BAKED.manaFlask, BAKE_HEIGHT, true),
    doubleJump: bakeFrames(scene, textureKey(doubleJump.image), [doubleJump.visibleBox], BAKED.doubleJump, BAKE_HEIGHT, true),
  };
}
