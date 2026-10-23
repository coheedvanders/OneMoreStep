import type Phaser from 'phaser';
import { MUSHROOM, ONE_WAY } from '../config/platformConfig';
import type { GroundSupport, Pet } from '../entities/Pet';
import { FadingPlatform, FallingPlatform } from '../platforms/BehaviorPlatforms';
import { BouncyMushroom } from '../platforms/BouncyMushroom';
import { MovingPlatform } from '../platforms/MovingPlatform';
import { addStandardPlatformArt, addSurfaceBody, standardPlatformDepth } from '../platforms/StandardPlatform';
import { StoreStall, type StallArt } from '../platforms/StoreStall';
import { TemporaryLeaf } from '../platforms/TemporaryLeaf';
import { WallBounceSurface } from '../platforms/WallBounceSurface';
import type { MoveIntent } from '../systems/InputController';
import { WallBounce } from '../systems/WallBounce';
import type { Climb, ClimbPlatform, ClimbWall } from './climb';
import { heightRange, leafPlacement, ledgePlacement, moverPlacement, wallPlacement } from './climbPlacements';
import { worldContent } from '../content/content';
import { stageTints, type WorldStages } from './stages';

// Plays a climb (GAME_DESIGN.md §6, "Climbs"): platforms are created as they come
// into view above the camera and destroyed once they are well below it. The camera
// only rises during a run, so a platform that has gone never comes back. Past the
// climb's last platform the endless Peak is generated a chunk at a time.

// How far beyond the screen (px) platforms are created above and destroyed below.
const STREAM = {
  spawnAbove: 700,
  despawnBelow: 500,
  // Generate more Peak when fewer than this many platforms remain unspawned.
  peakAhead: 40,
  peakChunk: 50,
  // Platforms of context passed to the generator.
  peakContext: 20,
} as const;

interface Spawned {
  index: number;
  top: number; // highest walkable height along its path (for despawning)
  surface(): { left: number; right: number; top: number };
  mushroom?: BouncyMushroom;
  stall?: StoreStall;
  label?: Phaser.GameObjects.Text;
  destroy(): void;
}

export interface ClimbStreamOptions {
  // Show each platform's number beside it (test-play from the World Generator).
  showNumbers?: boolean;
  // The world's shop stall art; without it store platforms are plain platforms.
  stall?: StallArt | null;
  // Makes the endless part (the Peak, generated during the run by the placement rules):
  // `count` platforms after `context`, and any new trunks; `first` is true for the
  // first chunk (it opens with the Peak's store).
  generateEndless?: (context: ClimbPlatform[], count: number, first: boolean) => { platforms: ClimbPlatform[]; walls: ClimbWall[] };
}

const NUMBER_DEPTH = 6; // above the pet, so numbers stay readable

export class ClimbStream {
  // The climb's platforms followed by the Peak generated so far (index = number - 1).
  readonly platforms: ClimbPlatform[];
  readonly walls: WallBounceSurface[] = [];
  readonly wallBounce: WallBounce;
  private readonly spawned = new Map<number, Spawned>();
  private readonly wallSpawned = new Map<number, { wall: WallBounceSurface; collider: Phaser.Physics.Arcade.Collider }>();
  private readonly movers: MovingPlatform[] = [];
  private readonly leaves: TemporaryLeaf[] = [];
  private readonly falling: FallingPlatform[] = [];
  private readonly fading: FadingPlatform[] = [];
  private readonly mushrooms: { mushroom: BouncyMushroom; mover?: MovingPlatform; at: number }[] = [];
  private next = 0; // first platform index not spawned yet
  // The world's visual sub-stages: each platform's art takes its floor's tint.
  private readonly stages: WorldStages | undefined;
  private peakGenerated = 0;
  // The climb's trunks followed by the Peak's (a copy, so the saved climb is untouched).
  private readonly trunks: ClimbWall[];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly pet: Pet,
    climb: Climb,
    private readonly baseY: number,
    // First platform index that may be spawned (a test-play starting mid-climb skips
    // everything below its start).
    firstIndex = 0,
    private readonly options: ClimbStreamOptions = {},
  ) {
    this.platforms = climb.platforms.map((p) => structuredClone(p));
    this.trunks = climb.walls.map((w) => ({ ...w }));
    this.stages = worldContent(climb.world).stages;
    this.wallBounce = new WallBounce(this.walls);
    this.next = firstIndex;
  }

  get peakCount(): number {
    return this.peakGenerated;
  }

  get spawnedCount(): number {
    return this.spawned.size;
  }

  // Create and destroy platforms for the current view (heights above the base).
  update(viewBottomH: number, viewTopH: number): void {
    const topLimit = viewTopH + STREAM.spawnAbove;
    // Platforms climb in number order, so scan forward from the first unspawned one.
    while (this.next < this.platforms.length && heightRange(this.platforms[this.next])[0] <= topLimit) {
      this.spawn(this.next);
      this.addLabel(this.next);
      this.next++;
    }
    if (this.platforms.length - this.next < STREAM.peakAhead) this.generatePeak();
    const bottomLimit = viewBottomH - STREAM.despawnBelow;
    for (const s of [...this.spawned.values()]) if (s.top < bottomLimit) this.despawn(s.index);

    this.trunks.forEach((w, i) => {
      const live = this.wallSpawned.get(i);
      if (!live && w.bottomH <= topLimit && w.topH >= bottomLimit) this.spawnWall(i);
      else if (live && w.topH < bottomLimit) this.despawnWall(i);
    });
  }

  // Per frame, after the physics step and before the pet moves (same order as the
  // dev playground): movers move, the pet may ride one, mushrooms and leaves react,
  // then wall bounce. Returns the mover the pet stands on, if any.
  updatePlatforms(intent: MoveIntent, now: number, dt: number): GroundSupport | null {
    for (const mover of this.movers) mover.update(now);
    let support: GroundSupport | null = null;
    for (const mover of this.movers) support ??= mover.supportFor(this.pet);
    this.pet.setSupport(support);
    for (const { mushroom, mover, at } of this.mushrooms) {
      if (mover) {
        const s = mover.surface;
        mushroom.setBase(s.left + at * (s.right - s.left), s.top);
      }
      mushroom.update(this.pet, now);
    }
    for (const leaf of this.leaves) leaf.update(this.pet, now);
    for (const f of this.falling) f.update(this.pet, now, dt);
    for (const f of this.fading) f.update(now);
    this.wallBounce.update(this.pet, intent, now, dt);
    return support;
  }

  syncArt(): void {
    for (const mover of this.movers) mover.syncArt();
    for (const s of this.spawned.values()) {
      if (!s.label) continue;
      const top = s.surface();
      s.label.setPosition(top.left - 6, top.top - 4);
    }
  }

  // Every spawned platform's index and current surface (world coordinates).
  spawnedSurfaces(): { index: number; left: number; right: number; top: number }[] {
    return [...this.spawned.values()].map((s) => ({ index: s.index, ...s.surface() }));
  }

  // Remove every platform and trunk (before rebuilding from an edited climb).
  destroyAll(): void {
    for (const index of [...this.spawned.keys()]) this.despawn(index);
    for (const i of [...this.wallSpawned.keys()]) this.despawnWall(i);
  }

  // The platform number the grounded pet stands on (its host's number when on a
  // mushroom), or null if none (the starting ground, a trunk top, or in the air).
  standingNumber(): number | null {
    const b = this.pet.body;
    for (const s of this.spawned.values()) {
      for (const top of [s.surface(), s.mushroom?.surface]) {
        if (top && Math.abs(top.top - b.bottom) < 3 && b.right > top.left && b.left < top.right) return s.index + 1;
      }
    }
    return null;
  }

  heightOf(n: number): number | undefined {
    return this.platforms[n - 1]?.h;
  }

  // The number of the store platform the grounded pet stands on, or null (also in a
  // world without a store).
  storeUnderPet(): number | null {
    if (!this.options.stall || !this.pet.grounded) return null;
    const n = this.standingNumber();
    return n !== null && this.platforms[n - 1]?.store ? n : null;
  }

  // Open the stall on store platform n (null: close them all).
  setOpenStore(n: number | null): void {
    for (const s of this.spawned.values()) s.stall?.setOpen(s.index + 1 === n);
  }

  private generatePeak(): void {
    if (!this.options.generateEndless) return;
    const context = this.platforms.slice(-STREAM.peakContext);
    const made = this.options.generateEndless(context, STREAM.peakChunk, this.peakGenerated === 0);
    this.platforms.push(...made.platforms);
    this.trunks.push(...made.walls);
    this.peakGenerated += made.platforms.length;
  }

  private collide(zone: Phaser.GameObjects.Zone): Phaser.Physics.Arcade.Collider {
    return this.scene.physics.add.collider(this.pet.collider, zone);
  }

  private spawn(index: number): void {
    const p = this.platforms[index];
    const { scene, baseY } = this;
    const top = heightRange(p)[1];
    if (p.kind === 'leaf') {
      const leaf = new TemporaryLeaf(scene, leafPlacement(p, baseY));
      leaf.setTint(this.tintFor(index));
      const collider = this.collide(leaf.zone);
      this.leaves.push(leaf);
      const y = baseY - p.h;
      this.spawned.set(index, {
        index,
        top,
        surface: () => ({ left: p.left, right: p.right, top: y }),
        destroy: () => {
          collider.destroy();
          leaf.destroy();
          this.leaves.splice(this.leaves.indexOf(leaf), 1);
        },
      });
      return;
    }
    if (p.kind === 'mover' && p.mover) {
      const mover = new MovingPlatform(scene, moverPlacement(p, baseY));
      mover.setTint(this.tintFor(index));
      const collider = this.collide(mover.zone);
      const mushroom = p.mushroom ? this.addMushroom(mover.surface, p.mushroom.at, mover) : undefined;
      this.movers.push(mover);
      this.spawned.set(index, {
        index,
        top,
        surface: () => mover.surface,
        mushroom: mushroom?.mushroom,
        destroy: () => {
          collider.destroy();
          mover.destroy();
          mushroom?.destroy();
          this.movers.splice(this.movers.indexOf(mover), 1);
        },
      });
      return;
    }
    const placement = ledgePlacement(p, baseY);
    if (p.behavior) {
      // Falling or fading (phase B): their own art, body and timer.
      const list: (FallingPlatform | FadingPlatform)[] = p.behavior === 'falling' ? this.falling : this.fading;
      const platform = p.behavior === 'falling' ? new FallingPlatform(scene, placement, index + 1, this.tintFor(index)) : new FadingPlatform(scene, placement, index + 1, this.tintFor(index));
      const collider = this.collide(platform.zone);
      list.push(platform);
      this.spawned.set(index, {
        index,
        top,
        surface: () => platform.surface,
        destroy: () => {
          collider.destroy();
          platform.destroy();
          list.splice(list.indexOf(platform), 1);
        },
      });
      return;
    }
    const art = addStandardPlatformArt(scene, placement).setTint(this.tintFor(index));
    const zone = addSurfaceBody(scene, p.left, p.right, placement.topY, standardPlatformDepth(placement.surfaceWidth), ONE_WAY.standard);
    const collider = this.collide(zone);
    const surface = { left: p.left, right: p.right, top: placement.topY };
    const mushroom = p.mushroom ? this.addMushroom(surface, p.mushroom.at) : undefined;
    const stall = p.store && this.options.stall ? new StoreStall(scene, this.options.stall, placement.centerX, placement.topY, placement.surfaceWidth) : undefined;
    this.spawned.set(index, {
      index,
      top,
      surface: () => surface,
      mushroom: mushroom?.mushroom,
      stall,
      destroy: () => {
        collider.destroy();
        art.destroy();
        zone.destroy();
        mushroom?.destroy();
        stall?.destroy();
      },
    });
  }

  // Platform index → its floor's sub-stage tint (white without stages).
  private tintFor(index: number): number {
    return stageTints(index + 1, this.stages).platform;
  }

  // Mushrooms stand on their host, sized from its surface width (Confirmed).
  private addMushroom(host: { left: number; right: number; top: number }, at: number, mover?: MovingPlatform) {
    const width = host.right - host.left;
    const mushroom = new BouncyMushroom(this.scene, host.left + at * width, host.top, width * MUSHROOM.capOfHostSurface);
    const collider = this.collide(mushroom.zone);
    const entry = { mushroom, mover, at };
    this.mushrooms.push(entry);
    return {
      mushroom,
      destroy: () => {
        collider.destroy();
        mushroom.destroy();
        this.mushrooms.splice(this.mushrooms.indexOf(entry), 1);
      },
    };
  }

  private despawn(index: number): void {
    const s = this.spawned.get(index);
    s?.destroy();
    s?.label?.destroy();
    this.spawned.delete(index);
  }

  private addLabel(index: number): void {
    const s = this.spawned.get(index);
    if (!s || !this.options.showNumbers) return;
    const top = s.surface();
    s.label = this.scene.add
      .text(top.left - 6, top.top - 4, `#${index + 1}`, { fontFamily: 'system-ui, sans-serif', fontSize: '22px', fontStyle: 'bold', color: '#ffffff', backgroundColor: 'rgba(36,56,44,0.75)', padding: { x: 6, y: 2 } })
      .setOrigin(1, 1)
      .setDepth(NUMBER_DEPTH);
  }

  private spawnWall(i: number): void {
    const wall = new WallBounceSurface(this.scene, wallPlacement(this.trunks[i], this.baseY));
    this.walls.push(wall);
    this.wallSpawned.set(i, { wall, collider: this.collide(wall.zone) });
  }

  private despawnWall(i: number): void {
    const live = this.wallSpawned.get(i);
    if (!live) return;
    live.collider.destroy();
    live.wall.destroy();
    this.walls.splice(this.walls.indexOf(live.wall), 1);
    this.wallSpawned.delete(i);
  }
}
