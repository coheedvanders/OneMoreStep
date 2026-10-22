import Phaser from 'phaser';
import { DEV_FLAGS } from '../config/devFlags';
import { LOGICAL_WIDTH } from '../config/gameConfig';
import { OPENING } from '../config/openingConfig';
import { MOVEMENT } from '../config/petConfig';
import { RUN } from '../config/runConfig';
import { SCENE_KEYS } from '../config/sceneKeys';
import { currentWorld, GAME, setActiveWorld } from '../content/content';
import { loadEffectSources } from '../effects/effectAtlas';
import { EffectPlayer } from '../effects/EffectPlayer';
import { Pet } from '../entities/Pet';
import { centerOf, defaultPlan, progressForPlatform, tierIndexOf, tierOf, type Climb } from '../levels/climb';
import { climbsFor } from '../levels/climbLibrary';
import { ClimbStream } from '../levels/ClimbStream';
import { generateClimbPlatforms } from '../levels/generator';
import { reachParamsFromConfig } from '../levels/reachConfig';
import { reportLoadErrors } from '../loading';
import { loadPetSources, preparePetVisuals } from '../pets/petAtlas';
import { petName } from '../pets/petIds';
import { loadPlatformArt } from '../platforms/platformArt';
import { addStandardPlatformArt, addSurfaceBody, standardPlatformDepth } from '../platforms/StandardPlatform';
import { loadBestPlatform, saveBestPlatform } from '../state/bestPlatformStore';
import { getSelectedWorld } from '../state/worldSelectionStore';
import { getSelectedPet } from '../state/petSelectionStore';
import { RunState } from '../state/runState';
import { AmbientLife } from '../systems/AmbientLife';
import { BackgroundController, loadBackgrounds } from '../systems/BackgroundController';
import { CameraController } from '../systems/CameraController';
import { InputController } from '../systems/InputController';
import { PetEffects } from '../systems/PetEffects';
import { RunHud } from '../ui/RunHud';
import { TouchControls } from '../ui/TouchControls';
import { mountTuningPanel } from '../ui/TuningPanel';
import { fitCamera } from '../ui/coverImage';
import { safeAreaInsets } from '../ui/safeArea';
import { FLOOR_FROM_BOTTOM } from './playgroundRooms';

// The run (GAME_DESIGN.md §2 Core loop and §6 "Climbs"): one of the current world's
// (content/game.json startWorld) saved climbs, picked at random each run (retries included), streamed in around the
// rising camera, then the endless generated Peak. A fall below the screen ends the
// run; the score is the highest platform number stood on. The World Generator's
// "Play from #N" opens this scene too, with its own climb and start platform.

// World y of the base (the starting ground). Large, so the endless climb stays at
// positive world y; the camera and physics only ever deal with the part in view.
const BASE_Y = 3_000_000;

export interface ClimbSceneData {
  climb?: Climb;
  startAt?: number; // platform number to start on (0 = the starting ground)
  playtest?: boolean; // started from the World Generator (dev only)
  // Dev only: the World Generator's in-play editing layer, attached once the scene is
  // built. Passed in (not imported) so editor code never reaches the game build.
  attach?: (scene: ClimbScene) => void;
}

// A saved climb at random; if none is saved yet, a freshly generated one.
function pickClimb(): Climb {
  const world = currentWorld();
  const saved = climbsFor(world.id);
  if (saved.length) return saved[Math.floor(Math.random() * saved.length)];
  const seed = Math.floor(Math.random() * 1_000_000_000);
  const plan = defaultPlan(world.tiers);
  const platforms = generateClimbPlatforms(plan, world.tiers, seed, reachParamsFromConfig());
  return { version: 1, world: world.id, id: 'generated', name: 'Generated climb', seed, plan, platforms, walls: [] };
}

export class ClimbScene extends Phaser.Scene {
  private data_: ClimbSceneData = {};
  private climb!: Climb;
  private stream!: ClimbStream;
  private pet!: Pet;
  private backgrounds!: BackgroundController;
  private cameraController!: CameraController;
  private touch!: TouchControls;
  private controls!: InputController;
  private run!: { state: RunState; hud: RunHud };
  private dust!: PetEffects;
  private ambient!: AmbientLife;
  private standing = 0; // platform number last stood on
  private bestLineDrawn = false;
  private devButtons: Phaser.GameObjects.Text[] = [];
  private readout?: Phaser.GameObjects.Text;

  // The world's tiers, in order (the last is endless).
  // Editing a test-play: the run is frozen (physics paused, no fall-out) while the
  // World Generator's play editor rearranges platforms.
  private editing = false;

  private get tiers() {
    return currentWorld().tiers;
  }

  constructor() {
    super({
      key: SCENE_KEYS.climb,
      physics: { default: 'arcade', arcade: { gravity: { x: 0, y: MOVEMENT.gravity }, debug: DEV_FLAGS.showBodies } },
    });
  }

  init(data: ClimbSceneData): void {
    this.data_ = data ?? {};
    // A run plays the selected world; a test-play plays its climb's world.
    setActiveWorld(this.data_.climb?.world ?? getSelectedWorld());
  }

  preload(): void {
    reportLoadErrors(this);
    loadBackgrounds(this);
    loadPlatformArt(this);
    loadPetSources(this, [getSelectedPet()]);
    loadEffectSources(this);
  }

  create(): void {
    this.climb = this.data_.climb ?? pickClimb();
    const startAt = Math.min(this.data_.startAt ?? 0, this.climb.platforms.length);
    const worldHeight = BASE_Y + FLOOR_FROM_BOTTOM;
    this.physics.world.setBounds(0, 0, LOGICAL_WIDTH, worldHeight);
    this.physics.world.gravity.y = MOVEMENT.gravity; // may have been changed in the tuning panel
    this.backgrounds = new BackgroundController(this);
    this.standing = startAt;
    this.bestLineDrawn = false;

    preparePetVisuals(this, [getSelectedPet()]);
    const start = startAt > 0 ? this.climb.platforms[startAt - 1] : undefined;
    this.pet = new Pet(this, start ? centerOf(start) : 110, BASE_Y - (start?.h ?? 0), getSelectedPet());
    // Dust and ambient objects get separate pools, so one can't crowd out the other.
    this.dust = new PetEffects(new EffectPlayer(this), this.pet);
    this.ambient = new AmbientLife(this, new EffectPlayer(this), this.pet, LOGICAL_WIDTH);

    // The starting ground: three platforms side by side, one continuous solid surface.
    const floorWidth = LOGICAL_WIDTH / 3 + 20;
    for (let i = 0; i < 3; i++) addStandardPlatformArt(this, { centerX: (i + 0.5) * (LOGICAL_WIDTH / 3), topY: BASE_Y, surfaceWidth: floorWidth });
    this.physics.add.collider(this.pet.collider, addSurfaceBody(this, 0, LOGICAL_WIDTH, BASE_Y, standardPlatformDepth(floorWidth)));

    // Starting mid-climb: begin with the platforms just below the start too (anything
    // far below is removed on the first update).
    this.stream = new ClimbStream(this, this.pet, this.climb, BASE_Y, Math.max(0, startAt - 15), { showNumbers: !!this.data_.playtest });

    const playtest = !!this.data_.playtest;
    const startTier = tierIndexOf(this.climb.plan, Math.max(1, startAt), this.tiers);
    this.run = { state: new RunState(playtest ? null : loadBestPlatform(currentWorld().id, GAME.startWorld), startAt > 0 ? startTier : 0), hud: new RunHud(this) };
    this.backgrounds.reset(this.progressFor(startAt));

    this.cameraController = new CameraController(this.cameras.main, this.pet.collider, worldHeight, true);
    this.touch = new TouchControls(this);
    this.controls = new InputController(this, this.touch);

    this.devButtons = [];
    if (DEV_FLAGS.devTools) {
      if (playtest) {
        this.devButtons.push(this.addDevButton(() => this.scene.start(SCENE_KEYS.editor)));
        this.input.keyboard?.on('keydown-ESC', () => this.scene.start(SCENE_KEYS.editor));
      }
      this.devButtons.push(this.addDevButton(() => this.restartRun()));
      this.input.keyboard?.on('keydown-R', () => this.restartRun());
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
    this.cameraController.snapToTarget();
    this.streamToView();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this));

    this.exposeForChecks();
    this.editing = false;
    // Test-play from the World Generator: its play editor (dev only) attaches here.
    this.data_.attach?.(this);
  }

  update(_time: number, delta: number): void {
    const now = this.time.now;
    const dt = delta / 1000;
    const intent = this.controls.update();
    // A finished run freezes the world until the player retries.
    if (this.editing || this.run.state.status !== 'running') return;

    // Dust reads the landing before the pet's move clears how its jump began.
    this.dust.update(now, dt);
    const support = this.stream.updatePlatforms(intent, now, dt);
    this.pet.move(intent, dt);
    this.pet.syncVisual();
    this.stream.syncArt();
    this.cameraController.update();
    this.streamToView();
    const view = this.cameras.main.worldView;
    this.ambient.update(now, dt, { top: view.y, bottom: view.bottom });

    // Score, tiers, and backgrounds follow the platform the pet stands on.
    if (this.pet.grounded) {
      const n = this.stream.standingNumber();
      if (n !== null) this.standing = n;
      const newTier = this.run.state.stand(this.standing, this.tierIndex(this.standing));
      if (newTier !== null) this.run.hud.showBanner(this.tiers[newTier].name);
    }
    this.backgrounds.follow(this.progressFor(this.standing), dt);
    this.drawBestLine();
    if (this.pet.body.top > this.cameraController.viewBottom + RUN.fallOutMargin) this.endRun();

    if (this.readout) {
      const b = this.pet.body;
      const notes = [this.stream.wallBounce.clinging && 'on wall', support && 'riding'].filter(Boolean).join(', ');
      this.readout.setText(
        `${petName(this.pet.petId)}  ${this.pet.currentAnimState}${notes ? `  (${notes})` : ''}\n` +
          `#${this.standing} (best this run #${this.run.state.platform})  ${tierOf(this.climb.plan, Math.max(1, this.standing), this.tiers)}  momentum ${Math.round(this.pet.momentumLevel * 100)}%  jump ×${this.pet.lastJump.multiplier.toFixed(2)} chain ${this.pet.lastJump.chain}\n` +
          `vx ${b.velocity.x.toFixed(0)}  vy ${b.velocity.y.toFixed(0)}  climb ${this.climb.id}  live ${this.stream.spawnedCount}  peak ${this.stream.peakCount}  ambient ${this.ambient.liveCount}`,
      );
    }
  }

  // ---- Editing a test-play (World Generator, dev only) ----

  get baseY(): number {
    return BASE_Y;
  }

  get climbStream(): ClimbStream {
    return this.stream;
  }

  get isEditing(): boolean {
    return this.editing;
  }

  // Freeze the run for editing (physics paused, free camera), or carry on playing.
  setEditing(on: boolean): void {
    if (on === this.editing) return;
    this.editing = on;
    if (on) {
      this.physics.pause();
      this.cameraController.setFree(true);
    } else {
      this.cameraController.setFree(false);
      if (this.run.state.status === 'running') this.physics.resume();
    }
  }

  // Rebuild the level from an edited climb around the paused pet. Retries use it too.
  reloadClimb(climb: Climb): void {
    this.stream.destroyAll();
    this.climb = climb;
    this.data_ = { ...this.data_, climb };
    const viewBottomH = BASE_Y - (this.cameras.main.scrollY + this.scale.height);
    let first = 0;
    while (first < climb.platforms.length - 1 && climb.platforms[first].h < viewBottomH - 600) first++;
    this.stream = new ClimbStream(this, this.pet, climb, BASE_Y, first, { showNumbers: !!this.data_.playtest });
    this.streamToView();
    this.stream.syncArt();
    this.exposeForChecks();
  }

  private exposeForChecks(): void {
    // Dev-server-only hook for automated checks in the browser (never in builds).
    if (import.meta.env.DEV) (window as unknown as { __climb?: unknown }).__climb = { scene: this, pet: this.pet, stream: this.stream, climb: this.climb, baseY: BASE_Y, ambient: this.ambient, dust: this.dust };
  }

  private streamToView(): void {
    const cam = this.cameras.main;
    const viewTopH = BASE_Y - cam.scrollY;
    this.stream.update(viewTopH - this.scale.height, viewTopH);
  }

  private tierIndex(n: number): number {
    return tierIndexOf(this.climb.plan, n, this.tiers);
  }

  private progressFor(n: number): number {
    return progressForPlatform(this.climb.plan, n, this.tiers);
  }

  // The BEST line sits at the record platform's height in this climb (or in this
  // run's Peak, once it has been generated that far).
  private drawBestLine(): void {
    const best = this.run.state.bestAtStart;
    if (this.bestLineDrawn || !best) return;
    const h = this.stream.heightOf(best);
    if (h === undefined) return;
    this.run.hud.addBestLine(BASE_Y - h);
    this.bestLineDrawn = true;
  }

  private endRun(): void {
    const { state, hud } = this.run;
    if (state.status !== 'running') return;
    state.end();
    this.physics.world.pause();
    if (state.isNewBest && !this.data_.playtest) saveBestPlatform(currentWorld().id, state.platform, GAME.startWorld);
    this.time.delayedCall(RUN.endScreenDelayMs, () => {
      hud.showSummary({
        title: RUN.copy.gameOver,
        platform: state.platform,
        best: Math.max(state.platform, state.bestAtStart ?? 0),
        newBest: state.isNewBest,
        tierName: this.tiers[state.furthestTier].name,
      });
      // One tap (or Space/Enter) starts a new run.
      this.time.delayedCall(RUN.retryGuardMs, () => {
        const retry = () => this.restartRun();
        this.input.once(Phaser.Input.Events.POINTER_DOWN, retry);
        this.input.keyboard?.once('keydown-SPACE', retry);
        this.input.keyboard?.once('keydown-ENTER', retry);
      });
    });
  }

  // A new run: a fresh random climb (Confirmed), or the same climb and start for a
  // World Generator test-play.
  private restartRun(): void {
    this.scene.restart(this.data_.playtest ? this.data_ : {});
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

  private updateDevButtons(): void {
    const label = `${this.climb.name}${this.data_.startAt ? ` from #${this.data_.startAt}` : ''}`;
    const [first, second] = this.devButtons;
    if (this.data_.playtest) {
      first?.setText(`◀ EDITOR (Esc)   ${label}`);
      second?.setText('DEV  restart  ↺');
    } else {
      first?.setText(`DEV  new run  ↺   ${label}`);
    }
  }

  private layout(): void {
    const { width, height } = this.scale;
    fitCamera(this);
    this.cameraController.layout(width, height);
    this.backgrounds.layout(width, height);
    this.run.hud.layout(width, height);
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
