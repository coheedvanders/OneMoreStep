import Phaser from 'phaser';
import { DEV_FLAGS } from '../config/devFlags';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from '../config/gameConfig';
import { OPENING } from '../config/openingConfig';
import { MOVEMENT } from '../config/petConfig';
import { MUSHROOM, ONE_WAY } from '../config/platformConfig';
import { RUN } from '../config/runConfig';
import { SCENE_KEYS } from '../config/sceneKeys';
import { loadEffectSources } from '../effects/effectAtlas';
import { EffectPlayer } from '../effects/EffectPlayer';
import { loadPetAbilityArt } from '../pets/index';
import { Pet, type GroundSupport } from '../entities/Pet';
import { reportLoadErrors, showLoading } from '../loading';
import { loadPetSources, preparePetVisuals } from '../pets/petAtlas';
import { petName } from '../pets/petIds';
import { BouncyMushroom } from '../platforms/BouncyMushroom';
import { loadPlatformArt } from '../platforms/platformArt';
import { MovingPlatform } from '../platforms/MovingPlatform';
import { addStandardPlatformArt, addSurfaceBody, standardPlatformDepth } from '../platforms/StandardPlatform';
import { TemporaryLeaf } from '../platforms/TemporaryLeaf';
import { WallBounceSurface } from '../platforms/WallBounceSurface';
import { getSelectedPet } from '../state/petSelectionStore';
import { BackgroundController, loadBackgrounds } from '../systems/BackgroundController';
import { CameraController } from '../systems/CameraController';
import { InputController } from '../systems/InputController';
import { PetEffects } from '../systems/PetEffects';
import { WallBounce } from '../systems/WallBounce';
import { TouchControls } from '../ui/TouchControls';
import { mountTuningPanel } from '../ui/TuningPanel';
import { fitCamera } from '../ui/coverImage';
import { safeAreaInsets } from '../ui/safeArea';
import { FLOOR_FROM_BOTTOM, ROOMS } from './playgroundRooms';

// TEMPORARY development playground: test rooms (playgroundRooms.ts), one per
// platform type, for testing pet rendering, input, movement, and every platform
// prototype. Opened with ?room=N. The game itself runs in ClimbScene.
// Dev buttons/keys: next room (N), reset room (R). Resetting is a test tool only;
// it is not a gameplay respawn. The pet is chosen on the pet-selection screen (or
// with ?pet= when opening a room directly).

// The ?room= flag if valid, else the first room.
function initialRoom(): number {
  const n = Number(DEV_FLAGS.roomOverride);
  return Number.isInteger(n) && n >= 1 && n <= ROOMS.length ? n - 1 : 0;
}

export class PlaygroundScene extends Phaser.Scene {
  private roomIndex = initialRoom();
  private worldHeight = LOGICAL_HEIGHT;
  private backgrounds!: BackgroundController;
  private level?: { bottomY: number; topY: number; standingY: number };
  private cameraController!: CameraController;
  private pet!: Pet;
  private touch!: TouchControls;
  private controls!: InputController;
  private wallBounce!: WallBounce;
  private dust!: PetEffects;
  private skillFx!: EffectPlayer;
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
    showLoading(this);
    loadBackgrounds(this);
    loadPlatformArt(this);
    // Only the selected pet is needed. Usually its atlas already exists (built on
    // the pet-selection screen); this covers opening a test room directly.
    loadPetSources(this, [getSelectedPet()]);
    loadPetAbilityArt(this, getSelectedPet());
    loadEffectSources(this);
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

    preparePetVisuals(this, [getSelectedPet()]);
    this.pet = new Pet(this, room.spawnX, room.spawnY ?? floorY, getSelectedPet());
    this.dust = new PetEffects(new EffectPlayer(this), this.pet);
    this.skillFx = new EffectPlayer(this);

    // Level progress for the background tiers: from the spawn height (0) up to the
    // highest platform (1).
    const spawnY = room.spawnY ?? floorY;
    const topY = Math.min(...room.ledges.map((l) => l.topY), ...room.leaves.map((l) => l.topY), ...room.movers.map((m) => m.topY), spawnY);
    this.level = room.backgroundProgress && topY < spawnY ? { bottomY: spawnY, topY, standingY: spawnY } : undefined;
    this.backgrounds.reset(0);

    this.physics.add.collider(this.pet.collider, [
      ...solids,
      ...walls.map((w) => w.zone),
      ...this.mushrooms.map((m) => m.mushroom.zone),
      ...this.leaves.map((l) => l.zone),
      ...this.movers.map((m) => m.zone),
    ]);

    this.cameraController = new CameraController(this.cameras.main, this.pet.collider, this.worldHeight);
    const skill = this.pet.petSkill;
    this.touch = new TouchControls(this, { skillLabel: skill ? RUN.copy.skillButton[skill] : undefined });
    this.controls = new InputController(this, this.touch);

    this.devButtons = [];
    if (DEV_FLAGS.devTools) {
      this.devButtons.push(this.addDevButton(() => this.goToRoom(this.roomIndex + 1)));
      this.devButtons.push(this.addDevButton(() => this.goToRoom(this.roomIndex)));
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

    // Dust reads the landing before the pet's move clears how its jump began.
    this.dust.update(now, dt);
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
    // Skills are free here (no mana); their look as in a run.
    if (this.pet.events.skill) this.pet.signatureSkill?.effect({ scene: this, fx: this.skillFx, x: this.pet.body.center.x, feetY: this.pet.body.bottom, facing: this.pet.facingDirection });
    this.touch.setSkillReady(this.pet.skillUsable);
    this.pet.syncVisual();
    for (const mover of this.movers) mover.syncArt();

    // Background tiers follow the pet's vertical world-space progress through the
    // room, never screen coordinates. Only the height it last stood at counts, so a
    // jump in place doesn't nudge the background.
    if (this.level) {
      if (this.pet.grounded) this.level.standingY = this.pet.body.bottom;
      const { bottomY, topY, standingY } = this.level;
      this.backgrounds.follow((bottomY - standingY) / (bottomY - topY), dt);
    }
    this.cameraController.update();

    if (this.readout) {
      const b = this.pet.body;
      const notes = [this.wallBounce.clinging && 'on wall', support && 'riding'].filter(Boolean).join(', ');
      const tiers = this.backgrounds.visibleTiers.map((v) => `${v.tier} ${v.alpha.toFixed(2)}`).join(' + ');
      this.readout.setText(
        `${petName(this.pet.petId)}  ${this.pet.currentAnimState}${notes ? `  (${notes})` : ''}\n` +
          `grounded ${this.pet.grounded}  vx ${b.velocity.x.toFixed(0)}  vy ${b.velocity.y.toFixed(0)}  momentum ${Math.round(this.pet.momentumLevel * 100)}%\n` +
          `bg: ${tiers}  (${Math.round(this.backgrounds.shownProgress * 100)}%)`,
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

  private goToRoom(index: number): void {
    this.scene.restart({ room: ((index % ROOMS.length) + ROOMS.length) % ROOMS.length });
  }

  private updateDevButtons(): void {
    const [room, reset] = this.devButtons;
    room?.setText(`DEV  room ${this.roomIndex + 1}/${ROOMS.length}: ${ROOMS[this.roomIndex].name}  ⇄`);
    reset?.setText('DEV  reset room  ↺');
  }

  private layout(): void {
    const { width, height } = this.scale;
    fitCamera(this);
    this.cameraController.layout(width, height);
    this.backgrounds.layout(width, height);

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
