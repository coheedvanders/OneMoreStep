import Phaser from 'phaser';
import { AMBIENT, EFFECT_DEPTH, type AmbientKindConfig } from '../config/effectsConfig';
import type { EffectPlayer } from '../effects/EffectPlayer';
import { worldEffects, type EffectId } from '../effects/effectSheets';
import type { Pet } from '../entities/Pet';

// Ambient objects for The Sprout Trail (owner, 2026-10-22): leaves falling from
// above and pollen motes rising from below, now and then. No physics bodies, never
// platforms, no effect on the pet's movement. When one touches the pet it is thrown
// away from it (AMBIENT.throw) while its reaction animation plays: a leaf tumbles on
// until it leaves the view, a mote bursts along its path and fades. Each object can
// be touched once; update() reports the touches, and the run turns each into mana
// (owner, 2026-10-23).
// A world without a sheet for one of them simply has none of that kind; without a
// reaction sheet, the thrown object keeps its own look (a mote fades at once).

type Kind = 'falling' | 'floating';

const REACTION: Record<Kind, EffectId> = { falling: 'fallingCollide', floating: 'floatingCollide' };
const FADE_IN_MS = 500;
const MOTE_FADE_MS = 160;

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
  // Set once the pet has thrown it: free flight from then on.
  thrown: { x: number; vx: number; vy: number; age: number; fading: boolean } | null;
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

  get thrownCount(): number {
    return this.objects.filter((o) => o.thrown).length;
  }

  // Call once per frame while the run is going; not calling it pauses everything.
  // Returns where the pet touched an object this frame (world coordinates).
  update(now: number, dt: number, view: ViewBand): { kind: Kind; x: number; y: number }[] {
    const touched: { kind: Kind; x: number; y: number }[] = [];
    for (const kind of ['falling', 'floating'] as const) {
      if (now >= this.nextSpawnAt[kind]) {
        this.trySpawn(kind, now, view);
        this.nextSpawnAt[kind] = now + this.between(AMBIENT[kind].intervalMs);
      }
    }

    const body = this.pet.body;
    for (let i = this.objects.length - 1; i >= 0; i--) {
      const o = this.objects[i];
      const age = now - o.bornAt;
      let gone: boolean;
      if (o.thrown) {
        gone = this.fly(o, dt, view);
      } else {
        o.y += (o.kind === 'falling' ? 1 : -1) * o.speed * dt;
        const x = o.baseX + Math.sin(o.phase + (age / 1000 / o.swayPeriodS) * Math.PI * 2) * o.swayPx;
        o.sprite.setPosition(x, o.y);
        if (circleTouchesRect(x, o.y, o.hitRadius, body.x, body.y, body.width, body.height)) {
          this.throwFrom(o, x);
          touched.push({ kind: o.kind, x, y: o.y });
          continue;
        }
        gone = o.y > view.bottom + AMBIENT.offscreenPx || o.y < view.top - AMBIENT.offscreenPx;
      }
      if (gone || age > AMBIENT.maxLifeMs) {
        this.effects.release(o.sprite);
        this.objects.splice(i, 1);
      }
    }
    return touched;
  }

  private trySpawn(kind: Kind, now: number, view: ViewBand): void {
    if (!this.effects.has(kind)) return;
    const cfg: AmbientKindConfig = AMBIENT[kind];
    if (this.objects.filter((o) => o.kind === kind && !o.thrown).length >= cfg.maxLive) return;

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
    this.add(kind, x, y, now);
  }

  // One shaken loose by a side anchor (owner, 2026-10-26) at (x, y): it then drifts like
  // any other, worth mana when touched. False when the world has no such object.
  spawnAt(kind: Kind, x: number, y: number): boolean {
    if (!this.effects.has(kind)) return false;
    this.add(kind, Phaser.Math.Clamp(x, AMBIENT.sideMarginPx, this.worldWidth - AMBIENT.sideMarginPx), y, this.scene.time.now);
    return true;
  }

  private add(kind: Kind, x: number, y: number, now: number): void {
    const cfg: AmbientKindConfig = AMBIENT[kind];
    const sprite = this.effects.playLoop(kind, x, y, { depth: EFFECT_DEPTH.ambient, flipX: Math.random() < 0.5 });
    if (kind === 'floating') {
      sprite.setAlpha(0);
      this.scene.tweens.add({ targets: sprite, alpha: worldEffects().floating!.alpha, duration: FADE_IN_MS });
    }
    const visual = this.effects.visuals[kind]!;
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
      thrown: null,
    });
  }

  // The pet touched it: push it away from the pet's centre, adding part of the pet's
  // own velocity, and play the reaction on the same sprite while it flies.
  private throwFrom(o: AmbientObject, x: number): void {
    const t = AMBIENT.throw[o.kind];
    const body = this.pet.body;
    let nx = x - body.center.x;
    let ny = o.y - body.center.y;
    const len = Math.hypot(nx, ny);
    if (len < 1) {
      nx = 0;
      ny = -1;
    } else {
      nx /= len;
      ny /= len;
    }
    let vx = nx * t.speed + body.velocity.x * t.carry;
    let vy = ny * t.speed + body.velocity.y * t.carry;
    const speed = Math.hypot(vx, vy);
    if (speed > AMBIENT.throw.maxSpeed) {
      vx *= AMBIENT.throw.maxSpeed / speed;
      vy *= AMBIENT.throw.maxSpeed / speed;
    }
    o.thrown = { x, vx, vy, age: 0, fading: false };
    this.scene.tweens.killTweensOf(o.sprite);
    o.sprite.setDepth(EFFECT_DEPTH.collide);
    const fadeMote = () => {
      if (!o.thrown || !o.sprite.active) return;
      o.thrown.fading = true;
      this.scene.tweens.add({ targets: o.sprite, alpha: 0, duration: MOTE_FADE_MS });
    };
    if (!this.effects.has(REACTION[o.kind])) {
      if (o.kind === 'floating') fadeMote();
      return;
    }
    // The reaction art moves left in its frames; mirror it when thrown right.
    o.sprite.setFlipX(vx > 0);
    this.effects.switchTo(o.sprite, REACTION[o.kind], false);
    o.sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      if (!o.thrown || !o.sprite.active) return;
      // The leaf reaction ends on a whole leaf: it keeps tumbling as a falling leaf.
      if (o.kind === 'falling') this.effects.switchTo(o.sprite, 'falling');
      else fadeMote();
    });
  }

  // One step of free flight; returns true once the object should be removed.
  private fly(o: AmbientObject, dt: number, view: ViewBand): boolean {
    const t = AMBIENT.throw[o.kind];
    const f = o.thrown!;
    f.vy += t.gravity * dt;
    const keep = Math.exp(-t.drag * dt);
    f.vx *= keep;
    f.vy *= keep;
    f.x += f.vx * dt;
    o.y += f.vy * dt;
    f.age += dt;
    let x = f.x;
    if (o.kind === 'falling') {
      // Spin with sideways speed; once the throw is spent and it's coming down, it
      // sways like a free leaf again and slowly straightens.
      o.sprite.angle += f.vx * t.spinPerPx * dt;
      if (f.vy > 0) {
        const settle = Math.min(1, f.vy / 200);
        o.sprite.angle -= o.sprite.angle * AMBIENT.throw.straightenPerS * settle * dt;
        x += Math.sin(o.phase + (f.age / o.swayPeriodS) * Math.PI * 2) * o.swayPx * settle;
      }
    }
    o.sprite.setPosition(x, o.y);
    const m = AMBIENT.throw.offscreenPx;
    const outside = x < -m || x > this.worldWidth + m || o.y > view.bottom + m || o.y < view.top - m;
    return outside || (f.fading && o.sprite.alpha <= 0.01);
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
