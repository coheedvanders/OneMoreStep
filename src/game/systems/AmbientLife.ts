import Phaser from 'phaser';
import { AMBIENT, EFFECT_DEPTH, EFFECT_LOOK, type AmbientKindConfig } from '../config/effectsConfig';
import type { EffectPlayer } from '../effects/EffectPlayer';
import type { EffectId } from '../effects/effectSheets';
import type { Pet } from '../entities/Pet';

// Ambient objects for The Sprout Trail (owner, 2026-10-22): leaves falling from
// above and pollen motes rising from below, now and then. Purely decorative: no
// physics bodies, never platforms, no effect on the pet. When one touches the pet
// it is replaced by its reaction animation at the same spot, played once.

type Kind = 'falling' | 'floating';

const REACTION: Record<Kind, EffectId> = { falling: 'fallingCollide', floating: 'floatingCollide' };
const FADE_IN_MS = 500;

interface AmbientObject {
  kind: Kind;
  sprite: Phaser.GameObjects.Sprite;
  baseX: number;
  y: number;
  speed: number; // px/s; falling objects move down, floating ones up
  swayPx: number;
  swayPeriodS: number;
  phase: number;
  bornAt: number;
  hitRadius: number;
}

export interface ViewBand {
  top: number; // world y of the view's top edge
  bottom: number; // world y of the view's bottom edge
}

export class AmbientLife {
  private readonly objects: AmbientObject[] = [];
  private readonly nextSpawnAt: Record<Kind, number>;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly effects: EffectPlayer,
    private readonly pet: Pet,
    private readonly worldWidth: number,
  ) {
    const now = scene.time.now;
    this.nextSpawnAt = {
      falling: now + AMBIENT.firstDelayMs + this.between(AMBIENT.falling.intervalMs),
      floating: now + AMBIENT.firstDelayMs + this.between(AMBIENT.floating.intervalMs),
    };
  }

  get liveCount(): number {
    return this.objects.length;
  }

  // Call once per frame while the run is going; not calling it pauses everything.
  update(now: number, dt: number, view: ViewBand): void {
    for (const kind of ['falling', 'floating'] as const) {
      if (now >= this.nextSpawnAt[kind]) {
        this.trySpawn(kind, now, view);
        this.nextSpawnAt[kind] = now + this.between(AMBIENT[kind].intervalMs);
      }
    }

    const body = this.pet.body;
    for (let i = this.objects.length - 1; i >= 0; i--) {
      const o = this.objects[i];
      o.y += (o.kind === 'falling' ? 1 : -1) * o.speed * dt;
      const age = now - o.bornAt;
      const x = o.baseX + Math.sin(o.phase + (age / 1000 / o.swayPeriodS) * Math.PI * 2) * o.swayPx;
      o.sprite.setPosition(x, o.y);

      if (circleTouchesRect(x, o.y, o.hitRadius, body.x, body.y, body.width, body.height)) {
        this.react(o, x, body.center.x);
        this.objects.splice(i, 1);
        continue;
      }
      const gone =
        o.y > view.bottom + AMBIENT.offscreenPx ||
        o.y < view.top - AMBIENT.offscreenPx ||
        age > AMBIENT.maxLifeMs;
      if (gone) {
        this.effects.release(o.sprite);
        this.objects.splice(i, 1);
      }
    }
  }

  private trySpawn(kind: Kind, now: number, view: ViewBand): void {
    const cfg: AmbientKindConfig = AMBIENT[kind];
    if (this.objects.filter((o) => o.kind === kind).length >= cfg.maxLive) return;

    // A spot across the world, clear of the pet so nothing appears on top of it.
    const petX = this.pet.body.center.x;
    let x = -1;
    for (let tries = 0; tries < 6 && x < 0; tries++) {
      const candidate = Phaser.Math.FloatBetween(AMBIENT.sideMarginPx, this.worldWidth - AMBIENT.sideMarginPx);
      if (Math.abs(candidate - petX) >= AMBIENT.clearOfPetPx) x = candidate;
    }
    if (x < 0) return;

    // Leaves drift in from above the view. Motes appear just inside its bottom edge
    // and fade in: spawned below it, they would fall behind a rising camera.
    const y = kind === 'falling' ? view.top - AMBIENT.offscreenPx / 2 : view.bottom - AMBIENT.offscreenPx;
    const sprite = this.effects.playLoop(kind, x, y, { depth: EFFECT_DEPTH.ambient, flipX: Math.random() < 0.5 });
    if (kind === 'floating') {
      sprite.setAlpha(0);
      this.scene.tweens.add({ targets: sprite, alpha: EFFECT_LOOK.floating.alpha, duration: FADE_IN_MS });
    }
    const visual = this.effects.visuals[kind];
    this.objects.push({
      kind,
      sprite,
      baseX: x,
      y,
      speed: this.between(cfg.speed),
      swayPx: cfg.swayPx,
      swayPeriodS: this.between(cfg.swayPeriodS),
      phase: Math.random() * Math.PI * 2,
      bornAt: now,
      hitRadius: ((visual.displayWidth + visual.displayHeight) / 2) * AMBIENT.hitRadiusOfSize,
    });
  }

  // Swap the object for its reaction at the same spot, drifting a little away from
  // the pet while it plays, so it reads as the same object bouncing off.
  private react(o: AmbientObject, x: number, petX: number): void {
    const flipX = o.sprite.flipX;
    this.effects.release(o.sprite);
    const reaction = this.effects.playOnce(REACTION[o.kind], x, o.y, { depth: EFFECT_DEPTH.collide, flipX });
    const away = x >= petX ? 1 : -1;
    this.scene.tweens.add({ targets: reaction, x: x + away * 24, y: o.y + (o.kind === 'falling' ? -10 : 10), duration: 350, ease: 'Quad.easeOut' });
  }

  private between(range: readonly [number, number]): number {
    return Phaser.Math.FloatBetween(range[0], range[1]);
  }
}

function circleTouchesRect(cx: number, cy: number, r: number, x: number, y: number, w: number, h: number): boolean {
  const nx = Math.max(x, Math.min(cx, x + w));
  const ny = Math.max(y, Math.min(cy, y + h));
  return (cx - nx) ** 2 + (cy - ny) ** 2 <= r * r;
}
