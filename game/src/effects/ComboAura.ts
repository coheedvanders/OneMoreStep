import Phaser from 'phaser';
import { COMBO_FEEDBACK } from '../config/effectsConfig';
import { PET_BODY } from '../config/petConfig';
import { TEXTURE_BUDGET } from '../config/textureConfig';
import { GAME, loadImage, textureKey } from '../content/content';
import { AURA_STAGES, type AuraStageId } from '../../../shared/src/content/schema';
import type { ComboStage } from '../state/floorCombo';
import { bakeFrames } from '../ui/bakeFrames';

// The combo aura (owner, 2026-10-23; presentation only): a glow behind the pet that
// grows with the floor combo, in three stages (min, mid, max: content/game.json
// `aura`, art in assets/aura, each a six-pose loop). It follows the pet's body centre,
// the same size for every pet (they share the body), sized so the ring's hole is about
// the body's height. A stage change crossfades (the new one grows in), the shown stage
// breathes gently, reaching max swells once, and the end of a combo fades it out.
// Everything is driven from update() with no tweens or listeners, and the sprites
// belong to the scene, so a retry or restart leaves nothing behind. Without the art
// (left out of game.json, or a file failed to load) there is simply no aura.

const KEY = (stage: AuraStageId) => `aura:${stage}`;
const ANIM = (stage: AuraStageId) => `aura:${stage}-loop`;

// Queue the aura sheets for loading (skipped once baked, or without aura content).
export function loadAuraArt(scene: Phaser.Scene): void {
  const aura = GAME.aura;
  if (!aura) return;
  for (const stage of AURA_STAGES) if (!scene.textures.exists(KEY(stage))) loadImage(scene, aura[stage].image, TEXTURE_BUDGET.sheet);
}

export class ComboAura {
  private readonly sprites: Record<AuraStageId, Phaser.GameObjects.Sprite>;
  private readonly weight: Record<AuraStageId, number> = { min: 0, mid: 0, max: 0 };
  private readonly baseScale: number;
  private stage: ComboStage = 'none';
  private burstLeftMs = 0;

  // null when there is no aura art to show.
  static create(scene: Phaser.Scene): ComboAura | null {
    const aura = GAME.aura;
    if (!aura) return null;
    const cfg = COMBO_FEEDBACK.aura;
    // On screen, a source pixel is drawn at `scale`; baked at the largest steady size
    // (max stage) times the oversample, never above the source's own size.
    const scale = (PET_BODY.height * cfg.holeOfBody) / aura.ringHole;
    const bakeScale = Math.min(1, scale * cfg.stages.max.scale * cfg.bakeOversample);
    try {
      for (const stage of AURA_STAGES) {
        const sheet = aura[stage];
        const source = textureKey(sheet.image);
        if (!scene.textures.exists(KEY(stage)) && !scene.textures.exists(source)) return null;
        const cellH = Math.max(...sheet.frames.map((r) => r[3] - r[1]));
        // A fresh bake replaces any animation left pointing at an older texture.
        if (!scene.textures.exists(KEY(stage))) scene.anims.remove(ANIM(stage));
        const baked = bakeFrames(scene, source, sheet.frames, KEY(stage), cellH * bakeScale, true, cfg.edgeFade);
        if (!scene.anims.exists(ANIM(stage))) {
          scene.anims.create({ key: ANIM(stage), frames: baked.frames.map((frame) => ({ key: baked.key, frame })), frameRate: sheet.fps, repeat: -1 });
        }
      }
    } catch (error) {
      console.warn('Combo aura art could not be prepared; playing without it.', error);
      return null;
    }
    return new ComboAura(scene, scale / bakeScale);
  }

  private constructor(scene: Phaser.Scene, baseScale: number) {
    this.baseScale = baseScale;
    const make = (stage: AuraStageId) =>
      scene.add.sprite(0, 0, KEY(stage), '0').setDepth(COMBO_FEEDBACK.aura.depth).setVisible(false).setAlpha(0);
    this.sprites = { min: make('min'), mid: make('mid'), max: make('max') };
  }

  get shownStage(): ComboStage {
    return this.stage;
  }

  // Every frame: the combo's stage and the pet body's centre (world px).
  update(stage: ComboStage, x: number, y: number, now: number, dtMs: number): void {
    const cfg = COMBO_FEEDBACK.aura;
    if (stage !== this.stage) {
      if (stage === 'max') this.burstLeftMs = cfg.maxBurst.ms;
      this.stage = stage;
    }
    this.burstLeftMs = Math.max(0, this.burstLeftMs - dtMs);
    const pulseAmount = stage === 'max' ? cfg.pulse.maxAmount : cfg.pulse.amount;
    const pulse = 1 + pulseAmount * Math.sin((now / cfg.pulse.periodMs) * Math.PI * 2);
    const burstT = this.burstLeftMs > 0 ? 1 - this.burstLeftMs / cfg.maxBurst.ms : 1;
    const burst = 1 + (cfg.maxBurst.scale - 1) * Math.sin(burstT * Math.PI);
    for (const s of AURA_STAGES) {
      const target = s === stage ? 1 : 0;
      const ms = stage === 'none' ? cfg.fadeOutMs : cfg.transitionMs;
      const step = dtMs / Math.max(1, ms);
      const w = (this.weight[s] = target > this.weight[s] ? Math.min(1, this.weight[s] + step) : Math.max(0, this.weight[s] - step));
      const sprite = this.sprites[s];
      if (w <= 0) {
        if (sprite.visible) sprite.setVisible(false).stop();
        continue;
      }
      if (!sprite.visible) sprite.setVisible(true).play(ANIM(s));
      const look = cfg.stages[s];
      const grow = cfg.enterScale + (1 - cfg.enterScale) * (1 - (1 - w) * (1 - w)); // ease out
      sprite
        .setPosition(x, y)
        .setAlpha(look.alpha * w)
        .setScale(this.baseScale * look.scale * grow * pulse * (s === 'max' ? burst : 1));
    }
  }
}
