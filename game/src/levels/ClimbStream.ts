import type Phaser from 'phaser';
import { COLLAPSE_WAVE, MUSHROOM, ONE_WAY, SIDE_ANCHOR } from '../config/platformConfig';
import { currentWorld } from '../content/content';
import type { GroundSupport, Pet } from '../entities/Pet';
import { FadingPlatform, FallingPlatform } from '../platforms/BehaviorPlatforms';
import { BouncyMushroom } from '../platforms/BouncyMushroom';
import { MovingPlatform } from '../platforms/MovingPlatform';
import { addSideAnchorArt, addSideAnchorRoot, addStandardPlatformArt, addSurfaceBody, standardPlatformDepth } from '../platforms/StandardPlatform';
import { StoreStall, type StallArt } from '../platforms/StoreStall';
import { TemporaryLeaf } from '../platforms/TemporaryLeaf';
import { DangerField, type DangerActions, type DangerLooks } from './DangerField';
import { WallBounceSurface } from '../platforms/WallBounceSurface';
import { restsOn } from '../platforms/contact';
import { anchorSolid, growsFromWorldEdge } from '../../../shared/src/levels/sideAnchor';
import type { MoveIntent } from '../systems/InputController';
import { WallBounce } from '../systems/WallBounce';
import { WORLD_WIDTH, type Climb, type ClimbMushroom, type ClimbPlatform, type ClimbWall } from '../../../shared/src/levels/climb';
import type { ClimbDanger } from '../../../shared/src/levels/dangers';
import { heightRange, leafPlacement, ledgePlacement, moverPlacement, wallPlacement } from './climbPlacements';
import { worldContent } from '../content/content';
import { multiply, stageTints, type WorldStages } from '../../../shared/src/levels/stages';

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

// What a collapse moves.
type Visual = Phaser.GameObjects.Image | Phaser.GameObjects.Sprite | Phaser.GameObjects.Graphics | Phaser.GameObjects.Text;

interface Spawned {
  index: number;
  top: number; // highest walkable height along its path (for despawning)
  surface(): { left: number; right: number; top: number };
  // A side anchor's collision reaches past its surface (shared/src/levels/sideAnchor.ts).
  solid?: { left: number; right: number };
  root?: Phaser.GameObjects.Image; // and its wood runs on past its cut end
  mushroom?: BouncyMushroom;
  stall?: StoreStall;
  label?: Phaser.GameObjects.Text;
  destroy(): void;
  // The collapse wave (levels/collapse.ts): what a collapse moves, its colliders (the
  // platform's first, then its mushroom's), its body (which sinks with the art, so it
  // can still be stood on), and how it stops the platform's own behaviour (timers,
  // movement, launches).
  visuals(): Visual[];
  colliders: Phaser.Physics.Arcade.Collider[];
  zone: Phaser.GameObjects.Zone;
  // A mover's surface follows its body; the others' is fixed, so `sink` is added.
  followsBody?: boolean;
  sink?: number;
  freeze(): void;
  // Already gone by itself (a collapsed leaf, a dropped falling platform).
  gone?(): boolean;
  collapsed?: boolean; // shaking or dropping
  dropped?: boolean; // dropping (still solid: it sinks with the pet on it)
}

interface Collapsing {
  s: Spawned;
  parts: { o: Visual; x: number; y: number }[];
  top: number; // world y of its highest drawn part when it started
  t: number; // ms since it started
  shakeMs: number;
  gravity: number;
  speed: number;
  drop: number;
}

function remove<T>(list: T[], item: T): void {
  const i = list.indexOf(item);
  if (i >= 0) list.splice(i, 1);
}

export interface ClimbStreamOptions {
  // Show each platform's number beside it (test-play from the World Generator).
  showNumbers?: boolean;
  // The world's shop stall art; without it store platforms are plain platforms.
  stall?: StallArt | null;
  // The placed dangers' looks and what they do once triggered (DangerField); without it
  // none are shown.
  dangers?: { looks: DangerLooks; actions: DangerActions };
  // Makes the endless part (the Peak, generated during the run by the placement rules):
  // `count` platforms after `context`, and any new trunks and dangers; `first` is
  // true for the first chunk (it opens with the Peak's store).
  generateEndless?: (context: ClimbPlatform[], count: number) => { platforms: ClimbPlatform[]; walls: ClimbWall[]; dangers?: ClimbDanger[] };
}

const NUMBER_DEPTH = 6; // above the pet, so numbers stay readable
const STATIC_BODY = 1; // Phaser.Physics.Arcade.STATIC_BODY (Phaser is imported for types only)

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
  // A mushroom's host: a mover, or a fixed surface that may sink with the collapse wave.
  private readonly mushrooms: { mushroom: BouncyMushroom; mover?: MovingPlatform; at: number; host: { left: number; right: number; top: number }; sink: number }[] = [];
  private readonly collapsing: Collapsing[] = [];
  private viewBottomY = Infinity; // world y of the view's bottom edge
  private next = 0; // first platform index not spawned yet
  // The world's visual sub-stages: each platform's art takes its floor's tint.
  private readonly stages: WorldStages | undefined;
  private peakGenerated = 0;
  // The climb's trunks followed by the Peak's (a copy, so the saved climb is untouched).
  private readonly trunks: ClimbWall[];
  get allTrunks(): readonly ClimbWall[] {
    return this.trunks;
  }
  // The dangers placed by platforms (owner, 2026-10-28): shown near the view, triggered
  // and played by DangerField (the scene runs its update with the run's frame).
  readonly dangers: DangerField | null;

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
    const d = this.options.dangers;
    this.dangers = d ? new DangerField(scene, baseY, climb.dangers ?? [], this.platforms, d.looks, d.actions) : null;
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
    this.viewBottomY = this.baseY - viewBottomH;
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

    this.dangers?.stream(topLimit, bottomLimit);
  }

  // Per frame, after the physics step and before the pet moves (same order as the
  // dev playground): movers move, the pet may ride one, mushrooms and leaves react,
  // then wall bounce. Returns the mover the pet stands on, if any.
  updatePlatforms(intent: MoveIntent, now: number, dt: number): GroundSupport | null {
    for (const mover of this.movers) mover.update(now);
    this.updateCollapses(dt);
    let support: GroundSupport | null = null;
    for (const mover of this.movers) support ??= mover.supportFor(this.pet);
    support ??= this.collapseSupport();
    this.pet.setSupport(support);
    for (const { mushroom, mover, at, host, sink } of this.mushrooms) {
      if (mover) {
        const s = mover.surface;
        mushroom.setBase(s.left + at * (s.right - s.left), s.top);
      } else if (sink) {
        // Sinking with its platform (the collapse wave moves its art): the pet landed on
        // it where the physics step left it, so check that first; then its body follows,
        // so it still launches (owner, 2026-10-27).
        mushroom.update(this.pet, now);
        mushroom.setBase(host.left + at * (host.right - host.left), host.top + sink, false);
        continue;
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
      if (!s.label || s.collapsed) continue;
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
    this.dangers?.destroyAll();
  }

  // The platform number the grounded pet stands on (its host's number when on a
  // mushroom), or null if none (the starting ground, a trunk top, or in the air).
  standingNumber(): number | null {
    const b = this.pet.body;
    for (const s of this.spawned.values()) {
      for (const top of [this.surfaceOf(s), s.mushroom?.surface]) {
        if (top && Math.abs(top.top - b.bottom) < 3 && b.right > top.left && b.left < top.right) return s.index + 1;
      }
    }
    return null;
  }

  // Whether platform n can start collapsing: built, not already going or gone, and on
  // screen (it, or what stands on it, reaches above the view's bottom edge, world y).
  canCollapse(n: number, viewBottomY: number): boolean {
    const s = this.spawned.get(n - 1);
    if (!s || s.collapsed || s.gone?.()) return false;
    return this.drawnTop(s) < viewBottomY;
  }

  // World y of the highest thing drawn for a platform (its top, or a stall or mushroom).
  private drawnTop(s: Spawned): number {
    let top = s.surface().top;
    for (const o of s.visuals()) if ('getBounds' in o && typeof o.getBounds === 'function') top = Math.min(top, o.getBounds().top);
    return top;
  }

  // Start platform n's collapse: a quick shake, then the drop (COLLAPSE_WAVE).
  collapse(n: number, shakeMs: number, gravity: number): void {
    const s = this.spawned.get(n - 1);
    if (!s || s.collapsed) return;
    s.collapsed = true;
    s.freeze();
    const objects: Visual[] = [...s.visuals(), ...(s.label ? [s.label] : [])];
    this.collapsing.push({ s, parts: objects.map((o) => ({ o, x: o.x, y: o.y })), top: this.drawnTop(s), t: 0, shakeMs, gravity, speed: COLLAPSE_WAVE.dropStartSpeed, drop: 0 });
  }

  private updateCollapses(dt: number): void {
    const cfg = COLLAPSE_WAVE;
    for (const c of [...this.collapsing]) {
      c.t += dt * 1000;
      if (c.t < c.shakeMs) {
        const dx = Math.sin((c.t / 1000) * Math.PI * 2 * cfg.shakeHz) * cfg.shakePx;
        for (const p of c.parts) p.o.x = p.x + dx;
        continue;
      }
      // Dropping, it stays solid and its mushroom keeps launching (owner, 2026-10-27: a
      // mushroom on a falling platform used to stop bouncing).
      c.s.dropped = true;
      c.speed += c.gravity * dt;
      const step = c.speed * dt;
      c.drop += step;
      for (const p of c.parts) {
        p.o.x = p.x;
        p.o.y = p.y + c.drop;
      }
      // The body sinks with the art, so the pet can still stand on it and ride it down.
      this.sinkBody(c.s.zone, step);
      c.s.sink = c.drop;
      const entry = c.s.mushroom && this.mushrooms.find((m) => m.mushroom === c.s.mushroom);
      if (entry) entry.sink = c.drop;
      // Gone below the screen: destroyed (the camera never comes back down).
      if (c.top + c.drop > this.viewBottomY) this.despawn(c.s.index);
    }
  }

  // Move a platform's body down by `dy`: a static body follows its zone, a mover's
  // (dynamic) body is moved itself.
  private sinkBody(zone: Phaser.GameObjects.Zone, dy: number): void {
    const body = zone.body as Phaser.Physics.Arcade.Body | Phaser.Physics.Arcade.StaticBody | null;
    if (!body) return;
    if (body.physicsType === STATIC_BODY) {
      zone.y += dy;
      (body as Phaser.Physics.Arcade.StaticBody).updateFromGameObject();
    } else {
      (body as Phaser.Physics.Arcade.Body).position.y += dy;
      (body as Phaser.Physics.Arcade.Body).updateCenter();
    }
  }

  // A platform's current surface, a collapsing one where it has sunk to.
  private surfaceOf(s: Spawned): { left: number; right: number; top: number } {
    const top = { ...s.surface(), ...s.solid };
    return s.followsBody || !s.sink ? top : { ...top, top: top.top + s.sink };
  }

  // The pet standing on a sinking platform rides it down (like a mover): it matches the
  // platform's speed and sits on its top, unless it is jumping off.
  private collapseSupport(): GroundSupport | null {
    const pet = this.pet;
    for (const c of this.collapsing) {
      if (!c.s.dropped) continue;
      const s = this.surfaceOf(c.s);
      if (pet.body.velocity.y < c.speed - 300 || !restsOn(pet, s.left, s.right, s.top)) continue;
      return { vx: 0, vy: c.speed, top: s.top };
    }
    return null;
  }

  // Fast play: the next platform above `after` the pet can be put on (built, not
  // collapsing, not gone, solid now: a fading one that has faded is passed over), with
  // its number and surface.
  dashTarget(after: number): { n: number; left: number; right: number; top: number } | null {
    for (let n = after + 1; n <= after + 12; n++) {
      const s = this.spawned.get(n - 1);
      if (!s || s.collapsed || s.gone?.()) continue;
      const body = s.zone.body as Phaser.Physics.Arcade.Body | Phaser.Physics.Arcade.StaticBody | null;
      if (body && !body.enable) continue;
      // On the collision top (a leaf's sits a little off its drawn walkable top).
      const surface = s.surface();
      return { n, ...surface, top: body ? body.top : surface.top };
    }
    return null;
  }

  // What the pet can stand on of platform n, if it is built and not collapsing: a side
  // anchor's solid stretch, otherwise its surface.
  liveStandable(n: number): { left: number; right: number; top: number } | null {
    const s = this.spawned.get(n - 1);
    return s && !s.collapsed ? this.surfaceOf(s) : null;
  }

  // Platform n's surface (world coordinates) if it is built and not collapsing.
  liveSurface(n: number): { left: number; right: number; top: number } | null {
    const s = this.spawned.get(n - 1);
    return s && !s.collapsed ? s.surface() : null;
  }

  // Tint platform n's art (the storm cloud's mark and trap): its stage tint multiplied
  // by `tint`, or back to its stage tint (null).
  setHighlight(n: number, tint: number | null): void {
    const s = this.spawned.get(n - 1);
    const art = s && !s.collapsed ? s.visuals()[0] : undefined;
    if (!art || !('setTint' in art)) return;
    const base = this.tintFor(n - 1);
    art.setTint(tint === null ? base : multiply(base, tint));
    s?.root?.setTint(tint === null ? base : multiply(base, tint));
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
    const made = this.options.generateEndless(context, STREAM.peakChunk);
    this.platforms.push(...made.platforms);
    this.trunks.push(...made.walls);
    this.dangers?.add(made.dangers ?? []);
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
        visuals: () => leaf.visuals,
        colliders: [collider],
        zone: leaf.zone,
        freeze: () => remove(this.leaves, leaf),
        gone: () => leaf.state === 'collapsing' || leaf.state === 'gone',
        destroy: () => {
          collider.destroy();
          leaf.destroy();
          remove(this.leaves, leaf);
        },
      });
      return;
    }
    if (p.kind === 'mover' && p.mover) {
      const mover = new MovingPlatform(scene, moverPlacement(p, baseY));
      mover.setTint(this.tintFor(index));
      const collider = this.collide(mover.zone);
      const mushroom = p.mushroom ? this.addMushroom(mover.surface, p.mushroom, mover) : undefined;
      this.movers.push(mover);
      this.spawned.set(index, {
        index,
        top,
        surface: () => mover.surface,
        mushroom: mushroom?.mushroom,
        visuals: () => [...mover.visuals, ...(mushroom?.mushroom.visuals ?? [])],
        colliders: [collider, ...(mushroom ? [mushroom.collider] : [])],
        zone: mover.zone,
        followsBody: true,
        // Its mushroom rides it down (it follows the mover's sinking body).
        freeze: () => {
          remove(this.movers, mover);
          mover.freeze();
        },
        destroy: () => {
          collider.destroy();
          mover.destroy();
          mushroom?.destroy();
          remove(this.movers, mover);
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
        visuals: () => platform.visuals,
        colliders: [collider],
        zone: platform.zone,
        freeze: () => remove(list, platform),
        gone: () => platform instanceof FallingPlatform && platform.isGone,
        destroy: () => {
          collider.destroy();
          platform.destroy();
          remove(list, platform);
        },
      });
      return;
    }
    // A side anchor draws its branch (the standard art without the world's branch art).
    const art = ((p.anchor && addSideAnchorArt(scene, placement, p.anchor)) || addStandardPlatformArt(scene, placement)).setTint(this.tintFor(index));
    // Collision is the branch's solid stretch; the climb's surface still places everything else.
    const anchorArt = currentWorld().platforms.sideAnchor;
    const solid = p.anchor && anchorArt ? anchorSolid({ left: p.left, right: p.right, anchor: p.anchor }, anchorArt) : undefined;
    const root = p.anchor && anchorArt ? addSideAnchorRoot(scene, placement, p.anchor, growsFromWorldEdge({ left: p.left, right: p.right, anchor: p.anchor }, anchorArt, WORLD_WIDTH) ? SIDE_ANCHOR.rootPastEdgePx : SIDE_ANCHOR.rootPastTrunkPx)?.setTint(this.tintFor(index)) : undefined;
    const zone = addSurfaceBody(scene, solid?.left ?? p.left, solid?.right ?? p.right, placement.topY, standardPlatformDepth(placement.surfaceWidth), ONE_WAY.standard);
    const collider = this.collide(zone);
    const surface = { left: p.left, right: p.right, top: placement.topY };
    const mushroom = p.mushroom ? this.addMushroom(surface, p.mushroom) : undefined;
    const stall = p.store && this.options.stall ? new StoreStall(scene, this.options.stall, placement.centerX, placement.topY, placement.surfaceWidth) : undefined;
    this.spawned.set(index, {
      index,
      top,
      surface: () => surface,
      solid,
      mushroom: mushroom?.mushroom,
      stall,
      visuals: () => [art, ...(root ? [root] : []), ...(mushroom?.mushroom.visuals ?? []), ...(stall?.visuals ?? [])],
      root: root ?? undefined,
      colliders: [collider, ...(mushroom ? [mushroom.collider] : [])],
      zone,
      // Its mushroom keeps launching while the platform sinks (see updateCollapses).
      freeze: () => undefined,
      destroy: () => {
        collider.destroy();
        art.destroy();
        root?.destroy();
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

  // Mushrooms stand on their host, sized from its surface width (Confirmed), or their own
  // cap width when resized in the World Builder (owner, 2026-10-28).
  private addMushroom(host: { left: number; right: number; top: number }, placed: ClimbMushroom, mover?: MovingPlatform) {
    const { at } = placed;
    const width = host.right - host.left;
    const cap = placed.width && placed.width > 0 ? placed.width : width * MUSHROOM.capOfHostSurface;
    const mushroom = new BouncyMushroom(this.scene, host.left + at * width, host.top, cap);
    const collider = this.collide(mushroom.zone);
    const entry = { mushroom, mover, at, host: { ...host }, sink: 0 };
    this.mushrooms.push(entry);
    return {
      mushroom,
      collider,
      destroy: () => {
        collider.destroy();
        mushroom.destroy();
        remove(this.mushrooms, entry);
      },
    };
  }

  private despawn(index: number): void {
    const s = this.spawned.get(index);
    const going = this.collapsing.find((c) => c.s === s);
    if (going) remove(this.collapsing, going);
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
