import Phaser from 'phaser';
import { ASSETS, TEXTURE_KEYS } from '../assets';
import { DEV_FLAGS } from '../config/devFlags';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from '../config/gameConfig';
import { OPENING } from '../config/openingConfig';
import { MOVEMENT } from '../config/petConfig';
import { MUSHROOM, ONE_WAY } from '../config/platformConfig';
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
import { getSelectedPet, setSelectedPet } from '../state/petSelectionStore';
import { InputController } from '../systems/InputController';
import { WallBounce } from '../systems/WallBounce';
import { TouchControls } from '../ui/TouchControls';
import { mountTuningPanel } from '../ui/TuningPanel';
import { coverImage, fitCamera } from '../ui/coverImage';
import { safeAreaInsets } from '../ui/safeArea';
import { GROUND_TOP, ROOMS } from './playgroundRooms';

// TEMPORARY development playground: test rooms (playgroundRooms.ts), one per
// platform type, for testing pet rendering, input, movement, and every platform
// prototype. Not the Sprout Trail level; replace it when level work starts.
// Dev buttons/keys: pet (P), next room (N), reset room (R). Resetting is a test
// tool only; it is not a gameplay respawn.

const SHEETS: PetSheetName[] = ['idle', 'walk', 'midair'];

function initialRoom(): number {
  const n = Number(DEV_FLAGS.roomOverride);
  return Number.isInteger(n) && n >= 1 && n <= ROOMS.length ? n - 1 : 0;
}

export class PlaygroundScene extends Phaser.Scene {
  private roomIndex = initialRoom();
  private background!: Phaser.GameObjects.Image;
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
    this.load.image(TEXTURE_KEYS.backgroundStarting, ASSETS.backgrounds.starting);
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
    this.background = this.add.image(0, 0, TEXTURE_KEYS.backgroundStarting).setScrollFactor(0).setDepth(-10);
    this.physics.world.setBounds(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    this.physics.world.gravity.y = MOVEMENT.gravity; // may have been changed in the tuning panel
    const solids: Phaser.GameObjects.Zone[] = [];

    // Floor: three platforms side by side, one continuous collision surface. It
    // stays solid: it is only the test rooms' safety net.
    const floorWidth = LOGICAL_WIDTH / 3 + 20;
    for (let i = 0; i < 3; i++) {
      addStandardPlatformArt(this, { centerX: (i + 0.5) * (LOGICAL_WIDTH / 3), topY: GROUND_TOP, surfaceWidth: floorWidth });
    }
    solids.push(addSurfaceBody(this, 0, LOGICAL_WIDTH, GROUND_TOP, standardPlatformDepth(floorWidth)));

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
    this.pet = new Pet(this, room.spawnX, room.spawnY ?? GROUND_TOP, getSelectedPet());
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

    if (this.readout) {
      const b = this.pet.body;
      const notes = [this.wallBounce.clinging && 'on wall', support && 'riding'].filter(Boolean).join(', ');
      this.readout.setText(
        `${PET_NAMES[this.pet.petId]}  ${this.pet.currentAnimState}${notes ? `  (${notes})` : ''}\n` +
          `grounded ${this.pet.grounded}  vx ${b.velocity.x.toFixed(0)}  vy ${b.velocity.y.toFixed(0)}`,
      );
    }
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
    // The world keeps its bottom edge on the screen's bottom edge and is centred
    // horizontally; extra screen space (tall phones, tablets) shows more sky.
    this.cameras.main.setScroll(-(width - LOGICAL_WIDTH) / 2, -(height - LOGICAL_HEIGHT));
    coverImage(this.background, width, height);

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
