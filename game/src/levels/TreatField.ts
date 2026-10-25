import Phaser from 'phaser';
import { TREATS } from '../config/abilityConfig';
import type { Pet } from '../entities/Pet';
import type { Climb, ClimbTreat } from '../../../shared/src/levels/climb';
import type { ClimbStream } from './ClimbStream';
import { mulberry32 } from '../../../shared/src/levels/generator';
import { reachParamsFromConfig } from './reachConfig';
import { placeTreats } from '../../../shared/src/levels/treats';
import type { ItemArt } from '../ui/itemArt';

// Treats in the run (owner, 2026-10-22): the climb's treats plus treats for the Peak
// as it is generated, drawn near the view only, and collected when they touch the
// pet's body. Pickup is game logic (a circle against the body), never physics: treats
// don't collide. Each treat is collected once per run; `collected` (kept by the
// scene) survives rebuilding the level while editing a test-play. They spin with the
// treat art (content/game.json items.treat), each starting at its own point.

const STREAM = { spawnAbove: 700, despawnBelow: 500 } as const;

export function treatKey(t: ClimbTreat): string {
  return `${t.x},${t.h}`;
}

export class TreatField {
  private readonly treats: ClimbTreat[];
  private readonly sprites = new Map<string, Phaser.GameObjects.Sprite>();
  private placedUpTo: number;
  private readonly peakRng = mulberry32(Math.floor(Math.random() * 2 ** 31));

  constructor(
    private readonly scene: Phaser.Scene,
    climb: Climb,
    private readonly baseY: number,
    private readonly stream: ClimbStream,
    private readonly collected: Set<string>,
    private readonly art: ItemArt['treat'],
  ) {
    this.treats = (climb.treats ?? []).map((t) => ({ ...t }));
    this.placedUpTo = climb.platforms.length;
  }

  get liveCount(): number {
    return this.sprites.size;
  }

  get totalCount(): number {
    return this.treats.length;
  }

  // Draw the treats near the view (heights above the base); add treats for any Peak
  // platforms generated since the last call.
  update(viewBottomH: number, viewTopH: number, now: number): void {
    const platforms = this.stream.platforms;
    if (platforms.length > this.placedUpTo) {
      this.treats.push(...placeTreats(platforms, this.placedUpTo, platforms.length, TREATS.placement, this.peakRng, reachParamsFromConfig()));
      this.placedUpTo = platforms.length;
    }
    const top = viewTopH + STREAM.spawnAbove;
    const bottom = viewBottomH - STREAM.despawnBelow;
    for (const t of this.treats) {
      const key = treatKey(t);
      const live = this.sprites.get(key);
      const inView = t.h <= top && t.h >= bottom && !this.collected.has(key);
      if (inView && !live) this.sprites.set(key, this.makeSprite(t));
      else if (!inView && live) {
        live.destroy();
        this.sprites.delete(key);
      }
    }
    // A gentle float, each treat a little out of step (visual only).
    for (const sprite of this.sprites.values()) {
      const t = sprite.getData('treat') as ClimbTreat;
      const phase = (t.x * 7 + t.h) % 1000;
      sprite.y = this.baseY - t.h + Math.sin(((now + phase) / TREATS.bobPeriodMs) * Math.PI * 2) * TREATS.bobPx;
    }
  }

  // Collect every treat touching the pet's body this frame; returns their positions
  // (world coordinates). Each treat can only be collected once per run.
  collect(pet: Pet): { x: number; y: number }[] {
    const b = pet.body;
    const got: { x: number; y: number }[] = [];
    for (const [key, sprite] of this.sprites) {
      const t = sprite.getData('treat') as ClimbTreat;
      const y = this.baseY - t.h;
      const dx = t.x - Math.max(b.left, Math.min(t.x, b.right));
      const dy = y - Math.max(b.top, Math.min(y, b.bottom));
      if (dx * dx + dy * dy > TREATS.hitRadius * TREATS.hitRadius) continue;
      this.collected.add(key);
      sprite.destroy();
      this.sprites.delete(key);
      got.push({ x: t.x, y });
    }
    return got;
  }

  destroyAll(): void {
    for (const sprite of this.sprites.values()) sprite.destroy();
    this.sprites.clear();
  }

  private makeSprite(t: ClimbTreat): Phaser.GameObjects.Sprite {
    const sprite = this.scene.add
      .sprite(t.x, this.baseY - t.h, this.art.key, this.art.frames[0])
      .setScale(TREATS.size / this.art.width)
      .setDepth(3)
      .setData('treat', t);
    sprite.play(this.art.anim);
    sprite.anims.setProgress(((t.x * 13 + t.h) % 997) / 997);
    return sprite;
  }
}
