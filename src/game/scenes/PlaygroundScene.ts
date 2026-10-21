import Phaser from 'phaser';
import { ASSETS, TEXTURE_KEYS } from '../assets';
import { DEV_FLAGS } from '../config/devFlags';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from '../config/gameConfig';
import { OPENING } from '../config/openingConfig';
import { MOVEMENT, PET_BODY } from '../config/petConfig';
import { SCENE_KEYS } from '../config/sceneKeys';
import { Pet } from '../entities/Pet';
import { reportLoadErrors } from '../loading';
import { hasPetVisual, petSourceKey } from '../pets/petAtlas';
import { PET_IDS, PET_NAMES, type PetId } from '../pets/petIds';
import type { PetSheetName } from '../pets/petSheets';
import { addStandardPlatformArt, addSurfaceBody, standardPlatformDepth } from '../platforms/StandardPlatform';
import { WallBounceSurface, type WallPlacement } from '../platforms/WallBounceSurface';
import { getSelectedPet, setSelectedPet } from '../state/petSelectionStore';
import { InputController } from '../systems/InputController';
import { WallBounce } from '../systems/WallBounce';
import { TouchControls } from '../ui/TouchControls';
import { coverImage, fitCamera } from '../ui/coverImage';
import { safeAreaInsets } from '../ui/safeArea';

// TEMPORARY development playground: a fixed 720 × 1280 world with a floor, two
// ledges, and a wall-bounce surface, for testing pet rendering, input, movement,
// and the wall-bounce prototype. Not the Sprout Trail level; replace it when level
// work starts.

const SHEETS: PetSheetName[] = ['idle', 'walk', 'midair'];

// World layout in logical px (ground sits above the touch buttons). Every ledge's
// underside clears the pet body standing on the floor, so ledges never act as a
// wall at head height; each is reachable with a normal jump (~186 px measured).
// The space in front of the wall is kept open so a bounce can arc up and land on
// ledge 1; ledge 2 is reached from ledge 1.
const GROUND_TOP = 1010;
const LEDGES = [
  { centerX: 350, topY: 840, surfaceWidth: 180 }, // 170 px above the floor
  { centerX: 120, topY: 670, surfaceWidth: 180 }, // 170 px above ledge 1
];
// Wall on the right with its bounce face pointing left into the play area.
const WALL: WallPlacement = { faceX: 600, faceDir: -1, topY: 420, bottomY: GROUND_TOP };

export class PlaygroundScene extends Phaser.Scene {
  private background!: Phaser.GameObjects.Image;
  private pet!: Pet;
  private touch!: TouchControls;
  private controls!: InputController;
  private wallBounce!: WallBounce;
  private devToggle?: Phaser.GameObjects.Text;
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

  preload(): void {
    reportLoadErrors(this);
    this.load.image(TEXTURE_KEYS.backgroundStarting, ASSETS.backgrounds.starting);
    this.load.image(TEXTURE_KEYS.platformStandard, ASSETS.platforms.standard);
    this.load.image(TEXTURE_KEYS.platformWallbounce, ASSETS.platforms.wallbounce);
    // Only the selected pet is needed in play; the dev toggle needs both.
    const pets: readonly PetId[] = DEV_FLAGS.petToggle ? PET_IDS : [getSelectedPet()];
    for (const pet of pets) {
      if (hasPetVisual(this, pet)) continue;
      for (const sheet of SHEETS) this.load.image(petSourceKey(pet, sheet), ASSETS.pets[pet][sheet]);
    }
  }

  create(): void {
    this.background = this.add.image(0, 0, TEXTURE_KEYS.backgroundStarting).setScrollFactor(0).setDepth(-10);

    this.physics.world.setBounds(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    const surfaces: Phaser.GameObjects.Zone[] = [];

    // Floor: three platforms side by side, one continuous collision surface.
    const floorWidth = LOGICAL_WIDTH / 3 + 20;
    for (let i = 0; i < 3; i++) {
      addStandardPlatformArt(this, { centerX: (i + 0.5) * (LOGICAL_WIDTH / 3), topY: GROUND_TOP, surfaceWidth: floorWidth });
    }
    surfaces.push(addSurfaceBody(this, 0, LOGICAL_WIDTH, GROUND_TOP, standardPlatformDepth(floorWidth)));

    for (const ledge of LEDGES) {
      addStandardPlatformArt(this, ledge);
      const half = ledge.surfaceWidth / 2;
      const depth = standardPlatformDepth(ledge.surfaceWidth);
      surfaces.push(addSurfaceBody(this, ledge.centerX - half, ledge.centerX + half, ledge.topY, depth));
      const headroom = GROUND_TOP - (ledge.topY + depth);
      if (import.meta.env.DEV && headroom > 0 && headroom < PET_BODY.height) {
        console.warn(`Ledge at y ${ledge.topY} leaves ${Math.round(headroom)} px under it; the pet body needs ${PET_BODY.height}`);
      }
    }

    const wall = new WallBounceSurface(this, WALL);
    this.wallBounce = new WallBounce([wall]);

    const t0 = performance.now();
    const pets: readonly PetId[] = DEV_FLAGS.petToggle ? PET_IDS : [getSelectedPet()];
    this.pet = new Pet(this, 520, GROUND_TOP, getSelectedPet());
    for (const pet of pets) this.pet.setPet(pet); // build every needed atlas up front
    this.pet.setPet(getSelectedPet());
    if (import.meta.env.DEV) console.info(`Pet atlases built in ${Math.round(performance.now() - t0)} ms`);
    // Source sheets are no longer needed once the atlases exist; free their GPU memory.
    for (const pet of pets) {
      for (const sheet of SHEETS) {
        const key = petSourceKey(pet, sheet);
        if (this.textures.exists(key)) this.textures.remove(key);
      }
    }

    this.physics.add.collider(this.pet.collider, [...surfaces, wall.zone]);

    this.touch = new TouchControls(this);
    this.controls = new InputController(this, this.touch);

    if (DEV_FLAGS.petToggle) {
      this.devToggle = this.addDevButton(() => this.togglePet());
      this.input.keyboard?.on('keydown-P', () => this.togglePet());
      this.updateDevToggle();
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
    const intent = this.controls.update();
    this.wallBounce.update(this.pet, intent, this.time.now, delta / 1000);
    this.pet.move(intent, delta / 1000);
    this.pet.syncVisual();
    if (this.readout) {
      const b = this.pet.body;
      this.readout.setText(
        `${PET_NAMES[this.pet.petId]}  ${this.pet.currentAnimState}${this.wallBounce.clinging ? '  (on wall)' : ''}\n` +
          `grounded ${this.pet.grounded}  vx ${b.velocity.x.toFixed(0)}  vy ${b.velocity.y.toFixed(0)}`,
      );
    }
  }

  private addDevButton(onPress: () => void): Phaser.GameObjects.Text {
    return this.add
      .text(0, 0, '', {
        fontFamily: OPENING.text.fontFamily,
        fontStyle: 'bold',
        fontSize: '28px',
        color: '#ffffff',
        backgroundColor: 'rgba(63, 122, 90, 0.75)',
        padding: { x: 14, y: 10 },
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
    this.updateDevToggle();
  }

  private updateDevToggle(): void {
    this.devToggle?.setText(`DEV  pet: ${PET_NAMES[this.pet.petId]}  ⇄`);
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
    const top = insets.top + 20;
    this.devToggle?.setPosition(20, top);
    this.readout?.setPosition(20, top + (this.devToggle ? 70 : 0));
  }
}
