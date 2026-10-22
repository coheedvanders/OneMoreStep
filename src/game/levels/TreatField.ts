import Phaser from 'phaser';
import { TREATS } from '../config/abilityConfig';
import { currentWorld, loadImage, textureKey } from '../content/content';
import type { Pet } from '../entities/Pet';
import type { Climb, ClimbTreat } from './climb';
import type { ClimbStream } from './ClimbStream';
import { mulberry32 } from './generator';
import { reachParamsFromConfig } from './reachConfig';
import { placeTreats } from './treats';

// Treats in the run (owner, 2026-10-22): the climb's treats plus treats for the Peak
// as it is generated, drawn near the view only, and collected when they touch the
// pet's body. Pickup is game logic (a circle against the body), never physics: treats
// don't collide. Each treat is collected once per run; `collected` (kept by the
// scene) survives rebuilding the level while editing a test-play.

const PLACEHOLDER_KEY = 'treat:placeholder';
const ART_FRAME = 'treat';
const STREAM = { spawnAbove: 700, despawnBelow: 500 } as const;

export function treatKey(t: ClimbTreat): string {
  return `${t.x},${t.h}`;
}

// Queue the world's treat art, if it has any (call in preload).
export function loadTreatArt(scene: Phaser.Scene): void {
  const art = currentWorld().treat;
  if (art) loadImage(scene, art.image);
}

// The texture and frame to draw a treat with: the world's art cut to its visible box,
// or a TEMPORARY placeholder biscuit with a paw print (no treat art exists yet).
export function treatTexture(scene: Phaser.Scene): { key: string; frame?: string; width: number } {
  const art = currentWorld().treat;
  if (art) {
    const key = textureKey(art.image);
    const texture = scene.textures.get(key);
    const [x0, y0, x1, y1] = art.visibleBox;
    if (!texture.has(ART_FRAME)) texture.add(ART_FRAME, 0, x0, y0, x1 - x0, y1 - y0);
    return { key, frame: ART_FRAME, width: x1 - x0 };
  }
  if (!scene.textures.exists(PLACEHOLDER_KEY)) {
    const s = 80; // drawn at 2× for sharpness
    const g = scene.make.graphics({}, false);
    g.fillStyle(0xf2c27b, 1).fillCircle(s / 2, s / 2, 34);
    g.fillStyle(0xf8dca8, 1).fillCircle(s / 2 - 6, s / 2 - 8, 20);
    g.lineStyle(5, 0x9a6430, 1).strokeCircle(s / 2, s / 2, 34);
    g.fillStyle(0x9a6430, 1);
    g.fillEllipse(s / 2, s / 2 + 9, 22, 17);
    for (const [dx, dy] of [[-13, -7], [0, -13], [13, -7]]) g.fillCircle(s / 2 + dx, s / 2 + dy, 5);
    g.generateTexture(PLACEHOLDER_KEY, s, s);
    g.destroy();
  }
  return { key: PLACEHOLDER_KEY, width: 80 };
}

export class TreatField {
  private readonly treats: ClimbTreat[];
  private readonly sprites = new Map<string, Phaser.GameObjects.Image>();
  private readonly look: { key: string; frame?: string; width: number };
  private placedUpTo: number;
  private readonly peakRng = mulberry32(Math.floor(Math.random() * 2 ** 31));

  constructor(
    private readonly scene: Phaser.Scene,
    climb: Climb,
    private readonly baseY: number,
    private readonly stream: ClimbStream,
    private readonly collected: Set<string>,
  ) {
    this.treats = (climb.treats ?? []).map((t) => ({ ...t }));
    this.placedUpTo = climb.platforms.length;
    this.look = treatTexture(scene);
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

  private makeSprite(t: ClimbTreat): Phaser.GameObjects.Image {
    return this.scene.add
      .image(t.x, this.baseY - t.h, this.look.key, this.look.frame)
      .setScale(TREATS.size / this.look.width)
      .setDepth(3)
      .setData('treat', t);
  }
}
