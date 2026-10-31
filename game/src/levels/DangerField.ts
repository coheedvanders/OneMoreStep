import type Phaser from 'phaser';
import type { Pet } from '../entities/Pet';
import { SleepZs } from '../effects/SleepZs';
import { WallPusher, type PusherArt } from '../platforms/WallPusher';
import { PLACEMENT } from '../../../shared/src/config/placementConfig';
import { DANGERS } from '../../../shared/src/config/dangerConfig';
import { currentWorld } from '../content/content';
import type { ClimbPlatform } from '../../../shared/src/levels/climb';
import { dangerBox, dangerSpot, isPusher, pusherArm, pusherSweeps, triggerFires, type ClimbDanger } from '../../../shared/src/levels/dangers';
import { pusherRulesFor } from '../../../shared/src/levels/pushers';

// The dangers placed in a climb (owner, 2026-10-28; shared/src/levels/dangers.ts) in the
// run: each waits idle (a small storm cloud or a hovering bee by its platform, a pusher in
// its wall at its height, owner 2026-10-31) while it is near the view, and once its trigger fires does its own
// thing, through the scene: the storm cloud gathers over the platform and strikes it once,
// the bee flies out and chases the pet once, the pusher's arm starts and keeps pushing.
// What fired stays fired for the run (a pusher keeps going when it comes back in view).

export interface DangerLooks {
  pusher: PusherArt | null;
  // A small cloud and a hovering bee at a spot (world x, y); null without their art.
  cloud: ((x: number, y: number, width: number) => Phaser.GameObjects.GameObject & { destroy(): void }) | null;
  bee: ((x: number, y: number) => (Phaser.GameObjects.GameObject & { destroy(): void }) | null) | null;
}

export interface DangerActions {
  storm(platform: number): void; // the cloud gathers over platform n and strikes it
  bees(x: number, y: number): void; // a bee leaves (x, y) and chases the pet
}

// What the run saw this frame.
export interface DangerRunFrame {
  dtMs: number;
  view: Phaser.Geom.Rectangle;
  pet: Pet;
  standing: number;
  landedOn: number | null;
  standingOn: number | null; // the platform the grounded pet stands on now
}

interface Live {
  idle?: Phaser.GameObjects.GameObject & { destroy(): void };
  pusher?: WallPusher;
  sleep?: SleepZs; // z's over a cloud or bee while it waits
}

export class DangerField {
  // The climb's dangers, then the Peak's as it is generated (index stays its id).
  readonly list: ClimbDanger[];
  private readonly live = new Map<number, Live>();
  private readonly seenMs = new Map<number, number>();
  private readonly fired = new Map<number, number>(); // index → the run clock when it fired
  private clock = 0;
  // The pusher's arm, fully out, is its art's own length (owner, 2026-10-31).
  private readonly pusherRules = pusherRulesFor(PLACEMENT.rules.pushers, currentWorld().pusher);

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly baseY: number,
    dangers: readonly ClimbDanger[],
    private readonly platforms: readonly ClimbPlatform[],
    private readonly looks: DangerLooks,
    private readonly actions: DangerActions,
  ) {
    this.list = dangers.map((d) => ({ ...d, trigger: { ...d.trigger } }));
  }

  add(dangers: readonly ClimbDanger[]): void {
    this.list.push(...dangers.map((d) => ({ ...d, trigger: { ...d.trigger } })));
  }

  // Build the idle ones whose platform (a pusher, or a cloud or bees set anywhere: its own
  // height) lies within [bottomH, topH], drop the ones below.
  stream(topH: number, bottomH: number): void {
    this.list.forEach((d, i) => {
      const p = this.platformOf(d);
      const h = isPusher(d) ? d.h : d.side === 'anywhere' && d.h !== undefined ? d.h : p?.h;
      const live = this.live.get(i);
      const near = h !== undefined && h - 200 <= topH && h + 400 >= bottomH;
      if (near && !live) this.spawn(i, d, p);
      else if (!near && live) this.drop(i);
    });
  }

  // Each frame the run moves (it pauses with the run): triggers, then what fired acts.
  update(f: DangerRunFrame): void {
    this.clock += f.dtMs;
    const b = f.pet.body;
    const feetH = this.baseY - b.bottom;
    const headH = this.baseY - b.top;
    for (const [i, live] of this.live) {
      const d = this.list[i];
      live.pusher?.update(this.clock, f.pet);
      live.sleep?.update(f.dtMs);
      if (this.fired.has(i)) continue;
      const spot = dangerSpot(d, this.platformOf(d));
      const box = dangerBox(d, this.platformOf(d));
      if (!spot || !box) continue;
      const y = this.baseY - spot.h;
      const visible = spot.x >= f.view.left && spot.x <= f.view.right && y >= f.view.top && y <= f.view.bottom;
      const touching = b.right > box.left && b.left < box.right && headH > box.bottomH && feetH < box.topH;
      const seen = this.seenMs.get(i) ?? 0;
      const standingOn = f.standingOn === null ? undefined : this.platforms[f.standingOn - 1];
      // A pusher's "its platform": any its arm sweeps fully out (owner, 2026-10-31).
      const onPlatform = isPusher(d) ? !!standingOn && pusherSweeps(pusherArm(d, this.pusherRules.armLength, 0), standingOn, this.pusherRules.halfBand, b.height) : f.standingOn === d.platform;
      const fires = triggerFires(d, seen, { dtMs: f.dtMs, visible, standing: f.standing, landedOn: f.landedOn, onPlatform, touching, feetH });
      if (visible) this.seenMs.set(i, seen + f.dtMs);
      if (fires) this.fire(i, d, live, spot.x, y);
    }
  }

  destroyAll(): void {
    for (const i of [...this.live.keys()]) this.drop(i);
  }

  private fire(i: number, d: ClimbDanger, live: Live, x: number, y: number): void {
    this.fired.set(i, this.clock);
    if (isPusher(d)) {
      live.pusher?.start(this.clock);
      return;
    }
    live.idle?.destroy();
    live.idle = undefined;
    live.sleep?.destroy();
    live.sleep = undefined;
    if (d.kind === 'punisher') this.actions.storm(d.platform);
    else this.actions.bees(x, y);
  }

  // A platform danger's platform (undefined for a pusher, or a platform not there).
  private platformOf(d: ClimbDanger): ClimbPlatform | undefined {
    return isPusher(d) ? undefined : this.platforms[d.platform - 1];
  }

  private spawn(i: number, d: ClimbDanger, p: ClimbPlatform | undefined): void {
    const spot = dangerSpot(d, p);
    if (!spot) return;
    const y = this.baseY - spot.h;
    const live: Live = {};
    if (isPusher(d)) {
      if (this.looks.pusher) {
        const r = this.pusherRules;
        // Its own pace, the same every run (from its height).
        const waitMs = r.waitMs[0] + (((d.h / 10) * 0.618) % 1) * (r.waitMs[1] - r.waitMs[0]);
        live.pusher = new WallPusher(this.scene, this.looks.pusher, pusherArm(d, r.armLength, Math.round(waitMs)), this.baseY);
        const at = this.fired.get(i);
        if (at !== undefined) live.pusher.start(at);
      }
    } else if (!this.fired.has(i)) {
      live.idle = (d.kind === 'punisher' ? this.looks.cloud?.(spot.x, y, DANGERS.spot.punisher.width) : this.looks.bee?.(spot.x, y)) ?? undefined;
      // Asleep until its trigger fires (owner, 2026-10-30).
      if (live.idle) live.sleep = new SleepZs(this.scene, spot.x, y - spot.height / 2);
    }
    this.live.set(i, live);
  }

  private drop(i: number): void {
    const live = this.live.get(i);
    live?.idle?.destroy();
    live?.pusher?.destroy();
    live?.sleep?.destroy();
    this.live.delete(i);
  }
}
