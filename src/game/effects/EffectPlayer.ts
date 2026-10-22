import Phaser from 'phaser';
import { prepareEffects, type EffectVisual } from './effectAtlas';
import { worldEffects, type EffectId } from './effectSheets';

export interface PlayOptions {
  depth: number;
  flipX?: boolean;
}

// Plays the world's effect animations at world positions, reusing a small pool of
// sprites per scene. One-shot effects play once (then fade if configured) and
// return to the pool; looping ones stay until released. Purely visual: no physics.
export class EffectPlayer {
  readonly visuals: Partial<Record<EffectId, EffectVisual>>;
  private readonly free: Phaser.GameObjects.Sprite[] = [];
  private readonly live = new Set<Phaser.GameObjects.Sprite>();

  constructor(private readonly scene: Phaser.Scene) {
    this.visuals = prepareEffects(scene);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.clear());
  }

  get liveCount(): number {
    return this.live.size;
  }

  // Whether the world has a sheet for this effect (a world may leave any out).
  has(id: EffectId): boolean {
    return this.visuals[id] !== undefined;
  }

  // Play a one-shot effect. Callers cap how many they start (see liveCount) and
  // check has() first.
  playOnce(id: EffectId, x: number, y: number, options: PlayOptions): Phaser.GameObjects.Sprite {
    const sprite = this.start(id, x, y, options);
    const fadeMs = worldEffects()[id]!.fadeOutMs;
    sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      if (fadeMs <= 0) {
        this.release(sprite);
        return;
      }
      this.scene.tweens.add({ targets: sprite, alpha: 0, duration: fadeMs, onComplete: () => this.release(sprite) });
    });
    return sprite;
  }

  // Start a looping effect (ambient objects); the caller moves it and releases it.
  playLoop(id: EffectId, x: number, y: number, options: PlayOptions): Phaser.GameObjects.Sprite {
    const sprite = this.start(id, x, y, options);
    // Start each loop on a random frame so several objects don't turn in step.
    const anim = this.scene.anims.get(this.visuals[id]!.animKey);
    if (anim) sprite.anims.setProgress(Math.random());
    return sprite;
  }

  // Turn a live sprite into another effect in place (an ambient object becoming its
  // reaction, and back), keeping its position, flip, and depth.
  switchTo(sprite: Phaser.GameObjects.Sprite, id: EffectId, keepAlpha = true): void {
    const visual = this.visuals[id]!;
    sprite.setTexture(visual.textureKey).setOrigin(visual.originX, visual.originY).setScale(visual.spriteScale);
    if (!keepAlpha) sprite.setAlpha(worldEffects()[id]!.alpha);
    sprite.play(visual.animKey);
  }

  release(sprite: Phaser.GameObjects.Sprite): void {
    if (!this.live.delete(sprite)) return;
    this.scene.tweens.killTweensOf(sprite);
    sprite.removeAllListeners(Phaser.Animations.Events.ANIMATION_COMPLETE);
    sprite.stop().setVisible(false).setActive(false);
    this.free.push(sprite);
  }

  private start(id: EffectId, x: number, y: number, options: PlayOptions): Phaser.GameObjects.Sprite {
    const visual = this.visuals[id]!;
    const sprite = this.free.pop() ?? this.scene.add.sprite(0, 0, visual.textureKey);
    sprite
      .setActive(true)
      .setVisible(true)
      .setTexture(visual.textureKey)
      .setOrigin(visual.originX, visual.originY)
      .setScale(visual.spriteScale)
      .setAlpha(worldEffects()[id]!.alpha)
      .setAngle(0)
      .setFlipX(options.flipX ?? false)
      .setDepth(options.depth)
      .setPosition(x, y);
    sprite.play(visual.animKey);
    this.live.add(sprite);
    return sprite;
  }

  // On scene shutdown Phaser has already destroyed the sprites and their tweens;
  // only drop the references (touching them would throw and break the restart).
  private clear(): void {
    this.live.clear();
    this.free.length = 0;
  }
}
