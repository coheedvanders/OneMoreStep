import Phaser from 'phaser';
import { ASSETS, TEXTURE_KEYS } from '../assets';
import { DEV_FLAGS } from '../config/devFlags';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from '../config/gameConfig';
import { OPENING } from '../config/openingConfig';
import { MOVEMENT } from '../config/petConfig';
import { MUSHROOM, ONE_WAY } from '../config/platformConfig';
import { RUN } from '../config/runConfig';
import { SCENE_KEYS } from '../config/sceneKeys';
import { Pet, type GroundSupport } from '../entities/Pet';
import { reportLoadErrors } from '../loading';
import { hasPetVisual, petSourceKey } from '../pets/petAtlas';
import { PET_IDS, PET_NAMES, type PetId } from '../pets/petIds';
import type { PetSheetName } from '../pets/petSheets';
import { BouncyMushroom } from '../platforms/BouncyMushroom';
import { MovingPlatform } from '../platforms/MovingPlatform';
import { addStandardPlatformArt, addSurfaceBody, standardPlatformDepth } from '../platforms/StandardPlatform';
import { TemporaryLeaf } from '../platforms/TemporaryLeaf';
import { WallBounceSurface } from '../platforms/WallBounceSurface';
import { loadBestHeight, saveBestHeight } from '../state/bestHeightStore';
import { getSelectedPet, setSelectedPet } from '../state/petSelectionStore';
import { RunState } from '../state/runState';
import { BACKGROUND, BACKGROUND_TIERS, BackgroundController, loadBackgrounds } from '../systems/BackgroundController';
import { CameraController } from '../systems/CameraController';
import { InputController } from '../systems/InputController';
import { WallBounce } from '../systems/WallBounce';
import { RunHud } from '../ui/RunHud';
import { TouchControls } from '../ui/TouchControls';
import { mountTuningPanel } from '../ui/TuningPanel';
import { fitCamera } from '../ui/coverImage';
import { safeAreaInsets } from '../ui/safeArea';
import { FLOOR_FROM_BOTTOM, ROOMS } from './playgroundRooms';

// TEMPORARY development playground: test rooms (playgroundRooms.ts), one per
// platform type, for testing pet rendering, input, movement, and every platform
// prototype. Not the Sprout Trail level; replace it when level work starts.
// Dev buttons/keys: pet (P), next room (N), reset room (R). Resetting is a test
// tool only; it is not a gameplay respawn.

const SHEETS: PetSheetName[] = ['idle', 'walk', 'midair', 'wallgrab'];

// The ?room= flag if valid, else the start destination's room (OPENING.home.startRoom).
function initialRoom(): number {
  const valid = (n: number) => Number.isInteger(n) && n >= 1 && n <= ROOMS.length;
  const n = Number(DEV_FLAGS.roomOverride);
  if (DEV_FLAGS.roomOverride !== null && valid(n)) return n - 1;
  return valid(OPENING.home.startRoom) ? OPENING.home.startRoom - 1 : 0;
}

export class PlaygroundScene extends Phaser.Scene {
  private roomIndex = initialRoom();
  private worldHeight = LOGICAL_HEIGHT;
  private backgrounds!: BackgroundController;
  private level?: { bottomY: number; topY: number; standingY: number };
  // Run mode only (rooms with run: true).
  private run?: { state: RunState; hud: RunHud };
  private cameraController!: CameraController;
  private pet!: Pet;
  private touch!: TouchControls;
  private controls!: InputController;
  private wallBounce!: WallBounce;
  private mushrooms: { mushroom: BouncyMushroom; mover?: MovingPlatform; at: number }[] = [];
  private leaves: TemporaryLeaf[] = [];
  private movers: MovingPlatform[] = [];
  private devButtons: Phaser.GameObjects.Text[] = [];
  private readout?: Phaser.GameObjects.Text;

  constructor() {
    super({
      key: SCENE_KEYS.playground,
      physics: {
        default: 'arcade',
        arcade: { gravity: { x: 0, y: MOVEMENT.gravity }, debug: DEV_FLAGS.showBodies },
      },
    });
  }

  init(data: { room?: number }): void {
    if (typeof data.room === 'number') this.roomIndex = data.room;
  }

  preload(): void {
    reportLoadErrors(this);
    loadBackgrounds(this);
    this.load.image(TEXTURE_KEYS.platformStandard, ASSETS.platforms.standard);
    this.load.image(TEXTURE_KEYS.platformWallbounce, ASSETS.platforms.wallbounce);
    this.load.image(TEXTURE_KEYS.platformBouncy, ASSETS.platforms.bouncy);
    this.load.image(TEXTURE_KEYS.platformTemporary, ASSETS.platforms.temporary);
    this.load.image(TEXTURE_KEYS.platformMoving, ASSETS.platforms.moving);
    // Only the selected pet is needed in play; the dev pet toggle needs both.
    const pets: readonly PetId[] = DEV_FLAGS.devTools ? PET_IDS : [getSelectedPet()];
    for (const pet of pets) {
      if (hasPetVisual(this, pet)) continue;
      for (const sheet of SHEETS) this.load.image(petSourceKey(pet, sheet), ASSETS.pets[pet][sheet]);
    }
  }

  create(): void {
    const room = ROOMS[this.roomIndex];
    this.worldHeight = room.worldHeight ?? LOGICAL_HEIGHT;
    const floorY = this.worldHeight - FLOOR_FROM_BOTTOM;
    this.backgrounds = new BackgroundController(this);
    this.physics.world.setBounds(0, 0, LOGICAL_WIDTH, this.worldHeight);
    this.physics.world.gravity.y = MOVEMENT.gravity; // may have been changed in the tuning panel
    const solids: Phaser.GameObjects.Zone[] = [];

    // Floor: three platforms side by side, one continuous collision surface. It
    // stays solid: it is only the test rooms' safety net.
    const floorWidth = LOGICAL_WIDTH / 3 + 20;
    for (let i = 0; i < 3; i++) {
      addStandardPlatformArt(this, { centerX: (i + 0.5) * (LOGICAL_WIDTH / 3), topY: floorY, surfaceWidth: floorWidth });
    }
    solids.push(addSurfaceBody(this, 0, LOGICAL_WIDTH, floorY, standardPlatformDepth(floorWidth)));

    for (const ledge of room.ledges) {
      addStandardPlatformArt(this, ledge);
      const half = ledge.surfaceWidth / 2;
      const depth = standardPlatformDepth(ledge.surfaceWidth);
      solids.push(addSurfaceBody(this, ledge.centerX - half, ledge.centerX + half, ledge.topY, depth, ONE_WAY.standard));
    }

    const walls = room.walls.map((w) => new WallBounceSurface(this, w));
    this.wallBounce = new WallBounce(walls);
    this.leaves = room.leaves.map((l) => new TemporaryLeaf(this, l));
    this.movers = room.movers.map((m) => new MovingPlatform(this, m));

    // Mushrooms stand on a host platform, sized from its surface width.
    this.mushrooms = room.mushrooms.map((m) => {
      const at = m.at ?? 0.5;
      const mover = m.on.kind === 'mover' ? this.movers[m.on.index] : undefined;
      const ledge = room.ledges[m.on.index];
      const surface = mover
        ? mover.surface
        : { left: ledge.centerX - ledge.surfaceWidth / 2, right: ledge.centerX + ledge.surfaceWidth / 2, top: ledge.topY };
      const width = surface.right - surface.left;
      const mushroom = new BouncyMushroom(this, surface.left + at * width, surface.top, width * MUSHROOM.capOfHostSurface);
      return { mushroom, mover, at };
    });

    const t0 = performance.now();
    const pets: readonly PetId[] = DEV_FLAGS.devTools ? PET_IDS : [getSelectedPet()];
    this.pet = new Pet(this, room.spawnX, room.spawnY ?? floorY, getSelectedPet());

    // Level progress for the background tiers: from the spawn height (0) up to the
    // highest platform (1).
    const spawnY = room.spawnY ?? floorY;
    const topY = Math.min(...room.ledges.map((l) => l.topY), spawnY);
    this.level = room.backgroundProgress && topY < spawnY ? { bottomY: spawnY, topY, standingY: spawnY } : undefined;
    this.backgrounds.reset(0);
    for (const pet of pets) this.pet.setPet(pet); // build every needed atlas up front
    this.pet.setPet(getSelectedPet());
    if (import.meta.env.DEV) console.info(`Pet atlases ready in ${Math.round(performance.now() - t0)} ms`);
    // Source sheets are no longer needed once the atlases exist; free their GPU memory.
    for (const pet of pets) {
      for (const sheet of SHEETS) {
        const key = petSourceKey(pet, sheet);
        if (this.textures.exists(key)) this.textures.remove(key);
      }
    }

    this.physics.add.collider(this.pet.collider, [
      ...solids,
      ...walls.map((w) => w.zone),
      ...this.mushrooms.map((m) => m.mushroom.zone),
      ...this.leaves.map((l) => l.zone),
      ...this.movers.map((m) => m.zone),
    ]);

    this.run = undefined;
    if (room.run && this.level) {
      const best = loadBestHeight();
      const hud = new RunHud(this);
      if (best) hud.addBestLine(this.level.bottomY - best);
      this.run = { state: new RunState(best, BACKGROUND.tierStarts), hud };
    }
    this.cameraController = new CameraController(this.cameras.main, this.pet.collider, this.worldHeight, !!this.run);
    this.touch = new TouchControls(this);
    this.controls = new InputController(this, this.touch);

    this.devButtons = [];
    if (DEV_FLAGS.devTools) {
      this.devButtons.push(this.addDevButton(() => this.togglePet()));
      this.devButtons.push(this.addDevButton(() => this.goToRoom(this.roomIndex + 1)));
      this.devButtons.push(this.addDevButton(() => this.goToRoom(this.roomIndex)));
      this.input.keyboard?.on('keydown-P', () => this.togglePet());
      this.input.keyboard?.on('keydown-N', () => this.goToRoom(this.roomIndex + 1));
      this.input.keyboard?.on('keydown-R', () => this.goToRoom(this.roomIndex));
      this.updateDevButtons();
      mountTuningPanel(this);
    }
    if (DEV_FLAGS.showReadout) {
      this.readout = this.add
        .text(0, 0, '', { fontFamily: 'monospace', fontSize: '22px', color: '#ffffff', backgroundColor: 'rgba(0,0,0,0.55)', padding: { x: 8, y: 6 } })
        .setScrollFactor(0)
        .setDepth(110);
    }

    this.layout();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
    });

    // Dev-server-only hook for automated checks in the browser (never in builds).
    if (import.meta.env.DEV) (window as unknown as { __playground?: unknown }).__playground = { scene: this, pet: this.pet };
  }

  update(_time: number, delta: number): void {
    const now = this.time.now;
    const dt = delta / 1000;
    const intent = this.controls.update();
    // A finished run freezes the world until the player retries.
    if (this.run && this.run.state.status !== 'running') return;

    // Platforms react to the physics step that just ran, then the pet moves.
    for (const mover of this.movers) mover.update(now);
    let support: GroundSupport | null = null;
    for (const mover of this.movers) support ??= mover.supportFor(this.pet);
    this.pet.setSupport(support);
    for (const { mushroom, mover, at } of this.mushrooms) {
      if (mover) {
        // Ride along with a moving host.
        const s = mover.surface;
        mushroom.setBase(s.left + at * (s.right - s.left), s.top);
      }
      mushroom.update(this.pet, now);
    }
    for (const leaf of this.leaves) leaf.update(this.pet, now);
    this.wallBounce.update(this.pet, intent, now, dt);

    this.pet.move(intent, dt);
    this.pet.syncVisual();
    for (const mover of this.movers) mover.syncArt();

    // Background tiers follow the pet's vertical world-space progress through the
    // level, never screen coordinates. Only the height it last stood at counts, so a
    // jump in place doesn't nudge the background.
    if (this.level) {
      if (this.pet.grounded) this.level.standingY = this.pet.body.bottom;
      const { bottomY, topY, standingY } = this.level;
      this.backgrounds.follow((bottomY - standingY) / (bottomY - topY), dt);
    }
    this.cameraController.update();
    if (this.run && this.level) this.updateRun(this.run, this.level);

    if (this.readout) {
      const b = this.pet.body;
      const notes = [this.wallBounce.clinging && 'on wall', support && 'riding'].filter(Boolean).join(', ');
      const tiers = this.backgrounds.visibleTiers.map((v) => `${v.tier} ${v.alpha.toFixed(2)}`).join(' + ');
      this.readout.setText(
        `${PET_NAMES[this.pet.petId]}  ${this.pet.currentAnimState}${notes ? `  (${notes})` : ''}\n` +
          `grounded ${this.pet.grounded}  vx ${b.velocity.x.toFixed(0)}  vy ${b.velocity.y.toFixed(0)}\n` +
          `bg: ${tiers}  (${Math.round(this.backgrounds.shownProgress * 100)}%)`,
      );
    }
  }

  // Run loop (GAME_DESIGN.md §2 Core loop). Height and tiers come from the platform
  // the pet last stood on; the fall-out line is the screen's bottom edge, which the
  // rise-only camera never lowers.
  private updateRun(run: NonNullable<typeof this.run>, level: NonNullable<typeof this.level>): void {
    const { state, hud } = run;
    if (this.pet.grounded) {
      const { bottomY, topY, standingY } = level;
      const newTier = state.stand(bottomY - standingY, (bottomY - standingY) / (bottomY - topY));
      if (newTier !== null) hud.showBanner(RUN.tierNames[BACKGROUND_TIERS[newTier]]);
      // Standing on the highest platform completes the run.
      if (standingY <= topY + 1) return this.endRun('complete');
    }
    if (this.pet.body.top > this.cameraController.viewBottom + RUN.fallOutMargin) this.endRun('over');
  }

  private endRun(status: 'over' | 'complete'): void {
    const run = this.run;
    if (!run || run.state.status !== 'running') return;
    const { state, hud } = run;
    state.end(status);
    this.physics.world.pause();
    if (state.isNewBest) saveBestHeight(state.heightPx);
    const metres = (px: number) => Math.floor(px / RUN.pxPerMetre);
    this.time.delayedCall(RUN.endScreenDelayMs, () => {
      hud.showSummary({
        title: status === 'complete' ? RUN.copy.complete : RUN.copy.gameOver,
        heightM: metres(state.heightPx),
        bestM: metres(Math.max(state.heightPx, state.bestAtStartPx ?? 0)),
        newBest: state.isNewBest,
        tierName: RUN.tierNames[BACKGROUND_TIERS[state.furthestTier]],
      });
      // One tap (or Space/Enter) starts a new run; the level is rebuilt from scratch.
      this.time.delayedCall(RUN.retryGuardMs, () => {
        const retry = () => this.scene.restart({ room: this.roomIndex });
        this.input.once(Phaser.Input.Events.POINTER_DOWN, retry);
        this.input.keyboard?.once('keydown-SPACE', retry);
        this.input.keyboard?.once('keydown-ENTER', retry);
      });
    });
  }

  private addDevButton(onPress: () => void): Phaser.GameObjects.Text {
    return this.add
      .text(0, 0, '', {
        fontFamily: OPENING.text.fontFamily,
        fontStyle: 'bold',
        fontSize: '26px',
        color: '#ffffff',
        backgroundColor: 'rgba(63, 122, 90, 0.75)',
        padding: { x: 14, y: 9 },
      })
      .setScrollFactor(0)
      .setDepth(110)
      .setInteractive({ useHandCursor: true })
      .on(Phaser.Input.Events.POINTER_DOWN, onPress);
  }

  private togglePet(): void {
    const next: PetId = this.pet.petId === 'boba' ? 'choco' : 'boba';
    setSelectedPet(next);
    this.pet.setPet(next);
    this.updateDevButtons();
  }

  private goToRoom(index: number): void {
    this.scene.restart({ room: ((index % ROOMS.length) + ROOMS.length) % ROOMS.length });
  }

  private updateDevButtons(): void {
    const [pet, room, reset] = this.devButtons;
    pet?.setText(`DEV  pet: ${PET_NAMES[this.pet.petId]}  ⇄`);
    room?.setText(`DEV  room ${this.roomIndex + 1}/${ROOMS.length}: ${ROOMS[this.roomIndex].name}  ⇄`);
    reset?.setText('DEV  reset room  ↺');
  }

  private layout(): void {
    const { width, height } = this.scale;
    fitCamera(this);
    this.cameraController.layout(width, height);
    this.backgrounds.layout(width, height);
    this.run?.hud.layout(width, height);

    const insets = safeAreaInsets(this.scale);
    this.touch.layout(width, height, insets);
    let y = insets.top + 16;
    for (const button of this.devButtons) {
      button.setPosition(16, y);
      y += 60;
    }
    this.readout?.setPosition(16, y + 4);
  }
}
