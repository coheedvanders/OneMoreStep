import { ClimbDrafts } from '../state/climbDrafts';
import Phaser from 'phaser';
import { DOUBLE_JUMP, MANA, SKIP_REWARDS, TREATS, ULTIMATE, ULTIMATE_TAP_PROMPT } from '../config/abilityConfig';
import { bigJump, skipRewards } from '../state/skipRewards';
import { adsEnabled, hideBanner, holdBanner, noteRunEnded, runEndVideoReady, showVideo } from '../ads/ads';
import { ADS } from '../config/adConfig';
import { loadRunSounds, playClimbMusic, playSkillSound, playSound, playSting } from '../audio/gameAudio';
import { auraRise, comboTickRate, StepTimer, type AuraLevel } from '../audio/soundRules';
import { AUDIO } from '../config/audioConfig';
import { PLACEMENT, RANDOM_RUN } from '../../../shared/src/config/placementConfig';
import { DEV_FLAGS } from '../config/devFlags';
import { COMBO_FEEDBACK, EFFECT_DEPTH, JUMP_TRAIL, LANDING_IMPACT, SKIP_FX } from '../config/effectsConfig';
import { LOGICAL_WIDTH } from '../config/gameConfig';
import { OPENING } from '../config/openingConfig';
import { COMBO_AIR_TURN, MOVEMENT, WALL_BOUNCE } from '../config/petConfig';
import { RUN } from '../config/runConfig';
import { SCENE_KEYS } from '../config/sceneKeys';
import { currentWorld, GAME, petContent, setActiveWorld } from '../content/content';
import { loadEffectSources } from '../effects/effectAtlas';
import { EffectPlayer } from '../effects/EffectPlayer';
import { ComboAura, loadAuraArt } from '../effects/ComboAura';
import { loadStormCloud, prepareStormCloud, StormCloud } from '../effects/StormCloud';
import { impactFor, LandingImpact } from '../effects/LandingImpact';
import { SkipEffects } from '../effects/SkipEffects';
import { SkipChainBanner } from '../effects/SkipChainBanner';
import { loadNpcArt, NpcField } from '../systems/NpcField';
import { SKIP_CHAIN } from '../config/skipChainConfig';
import { resolveSkipChain, SkipChain } from '../state/skipChain';
import { pickSkip, UltimateMeter } from '../state/ultimate';
import type { SkipTarget, UltimateHost, UltimateRun } from '../pets/ultimate';
import { loadPetAbilityArt } from '../pets/index';
import { DizzyStars } from '../effects/DizzyStars';
import { AtlasBook, AtlasFoundPanel, loadAtlasArt, prepareAtlasArt } from '../ui/AtlasBook';
import type { BakedFrames } from '../ui/bakeFrames';
import { hasAtlas, markAtlasFound } from '../state/atlasStore';
import { noteAtlasTime } from '../state/homeStore';
import { HELP } from '../config/helpConfig';
import { atlasFails, noteAtlasFail, setHelpClaim } from '../state/helpStore';
import { startHelpTimer } from '../ui/helpTimer';
import { HOME } from '../config/homeConfig';
import { AtlasTriumph } from '../ui/atlasTriumph';
import { TimeTriumph } from '../ui/timeTriumph';
import { formatRunTime } from '../state/runRecordsStore';
import { ChaserBees, loadChaserArt } from '../effects/ChaserBees';
import { UltimateOrb } from '../effects/UltimateOrb';
import { addClimbText } from '../levels/ClimbTexts';
import { chaserSpeed } from '../../../shared/src/levels/chaser';
import { spitFor } from '../../../shared/src/levels/sideAnchor';
import { ensureHudFont, hudText } from '../ui/hudFont';
import { DustTrail, type TrailLook } from '../effects/DustTrail';
import { Pet } from '../entities/Pet';
import { climbTypeOf, type ClimbType } from '../../../shared/src/levels/climb';
import { centerOf, climbStoreEvery, defaultPlan, progressForPlatform, tierIndexOf, tierOf, WORLD_WIDTH, type Climb, type ClimbPlatform, type ClimbWall } from '../../../shared/src/levels/climb';
import { mix, stageTints } from '../../../shared/src/levels/stages';
import { StormScheduler } from '../../../shared/src/levels/storm';
import type { ClimbDanger } from '../../../shared/src/levels/dangers';
import { CollapseWave, collapseGravity, collapseShakeMs } from '../../../shared/src/levels/collapse';
import { fallStretches, noticePassed, waveTakes, type FallStretch } from '../../../shared/src/levels/fallLines';
import { stageAt } from '../../../shared/src/levels/stageAllow';
import { CHASER, COLLAPSE_WAVE, SIDE_ANCHOR, STORM_CLOUD } from '../config/platformConfig';
import { climbsFor } from '../levels/climbLibrary';
import { ClimbStream } from '../levels/ClimbStream';
import { TreatField } from '../levels/TreatField';
import { endlessChunk, generateClimbPlatforms, mulberry32, randomClimb } from '../../../shared/src/levels/generator';
import { PlatformGenerator } from '../../../shared/src/levels/placement';
import { climbReach, placementReach, placementRules, reachParamsFromConfig } from '../levels/reachConfig';
import { placeTreats } from '../../../shared/src/levels/treats';
import { challengeTreats } from '../custom/challengeTreats';
import { reportLoadErrors, showLoading } from '../loading';
import { loadPetSources, preparePetVisuals } from '../pets/petAtlas';
import { petName } from '../pets/petIds';
import { loadPlatformArt } from '../platforms/platformArt';
import { addStandardPlatformArt, addSurfaceBody, standardPlatformDepth } from '../platforms/StandardPlatform';
import { loadStoreStall, prepareStoreStall, type StallArt } from '../platforms/StoreStall';
import { loadPusherArt, preparePusherArt, type PusherArt } from '../platforms/WallPusher';
import { loadBestPlatform, saveBestPlatform } from '../state/bestPlatformStore';
import { DoubleJumpCharges, HeightRecord, type DoubleJumpRules } from '../state/doubleJumpCharges';
import { ManaPool } from '../state/manaPool';
import { buyItem, type StoreBalances, type StoreItem } from '../state/store';
import { addTreats, spendTreats, treatBalance } from '../state/treatStore';
import { treatStats, type TreatSnapshot } from '../state/treatStats';
import type { CustomPlay, CustomReturn } from '../custom/customTypes';
import { getSelectedWorld } from '../state/worldSelectionStore';
import { getSelectedPet } from '../state/petSelectionStore';
import { RunState, floorNumber } from '../state/runState';
import { comboStage, comboTurnMultiplier, FloorCombo } from '../state/floorCombo';
import { markTipSeen, tipSeen, type TipId } from '../state/tipsStore';
import { TipBubble } from '../ui/TipBubble';
import { PauseMenu, type MenuAction } from '../ui/PauseMenu';
import { getSettings, setSetting, setting, type GameSettings, type SettingId } from '../state/settingsStore';
import { WarnBubble } from '../ui/WarnBubble';
import { HudWarnings, type WarningId } from '../state/hudWarnings';
import { BestBadge } from '../ui/BestBadge';
import { loadRunRecord, recordRun } from '../state/runRecordsStore';
import { AmbientLife } from '../systems/AmbientLife';
import { BackgroundController, loadBackgrounds } from '../systems/BackgroundController';
import { CameraController } from '../systems/CameraController';
import { InputController } from '../systems/InputController';
import { PetEffects } from '../systems/PetEffects';
import type { WallBounce } from '../systems/WallBounce';
import { AbilityHud } from '../ui/AbilityHud';
import { loadItemArt, prepareItemArt, type ItemArt } from '../ui/itemArt';
import { StorePanel } from '../ui/StorePanel';
import { GameOverPanel } from '../ui/GameOverPanel';
import { LeaderboardPanel } from '../ui/LeaderboardPanel';
import { shareEnabled, shareScore } from '../rating/rating';
import type { Score } from '../rating/shareMessage';
import { RATING } from '../config/ratingConfig';
import { claimHelp, closeMyHelp, completeHelp, onlineEnabled, reportRun, walletClimbEnd, walletClimbStart, walletClimbUpdate, type HelpDone } from '../online/online';
import { mountRunNotes, type RunNote } from '../ui/RunNotesPanel';
import { RunHud } from '../ui/RunHud';
import { TOUCH_LAYOUT, TouchControls } from '../ui/TouchControls';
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
  // A custom climb played for real (owner, 2026-11-13): its run goes on this version's board, and
  // nothing official (bests, the world's atlas) is touched.
  custom?: CustomPlay;
  // A custom climb's test-play from the maker: practice, back to the maker afterwards.
  // `layout` is set when it plays from the bottom: reaching the top then records the clear.
  // `test` (owner, 2026-12-12): the builder's live run, with unlimited mana and double jumps and
  // no falling out; `attach` lays the builder over it.
  trial?: { draftId: string; layout?: string; test?: boolean };
  // The atlas climbed for someone who asked for help (owner, 2026-12-11): the run and its time
  // are this player's own; reaching the top pays them.
  help?: { seekerId: string; name: string };
  // Which of the world's climbs a run plays (owner, 2026-10-26): its atlas climb (the
  // introduction, the atlas at the top) or an endless one. A given climb plays as its type.
  mode?: ClimbType;
  // Arrived through the home screen's warp: the climb comes out of its light.
  warp?: boolean;
  startAt?: number; // platform number to start on (0 = the starting ground)
  playtest?: boolean; // started from the World Generator (dev only)
  // The random run (dev room, `?random`): every platform random, a new layout each
  // run and retry, nothing saved.
  random?: boolean;
  // Dev only: the World Generator's in-play editing layer, attached once the scene is
  // built. Passed in (not imported) so editor code never reaches the game build.
  attach?: (scene: ClimbScene) => void;
  // Dev only: the World Generator's test-play helpers (editor/testCheats.ts); used only
  // with `playtest`.
  cheats?: { ultimate: boolean; mana: boolean; doubleJumps: boolean; noCollapse: boolean };
}

// The jump trail's look for a momentum jump and per combo stage (made once, not every frame).
const TRAIL_LOOKS: Record<'momentum' | 'none' | 'min' | 'mid' | 'max', TrailLook> = {
  momentum: { tint: null, bigEvery: JUMP_TRAIL.bigEvery.momentum },
  none: { tint: COMBO_FEEDBACK.counter.colors.none, bigEvery: JUMP_TRAIL.bigEvery.combo },
  min: { tint: COMBO_FEEDBACK.counter.colors.min, bigEvery: JUMP_TRAIL.bigEvery.combo },
  mid: { tint: COMBO_FEEDBACK.counter.colors.mid, bigEvery: JUMP_TRAIL.bigEvery.mid },
  max: { tint: COMBO_FEEDBACK.counter.colors.max, bigEvery: JUMP_TRAIL.bigEvery.max },
};

// A saved climb of the type at random; if none is saved yet, a freshly generated one.
function pickClimb(type: ClimbType): Climb {
  const world = currentWorld();
  const saved = climbsFor(world.id, type);
  if (saved.length) return saved[Math.floor(Math.random() * saved.length)];
  const seed = Math.floor(Math.random() * 1_000_000_000);
  const plan = defaultPlan(world.tiers);
  const { platforms, walls, dangers } = generateClimbPlatforms(plan, world.tiers, seed, placementRules(world), climbReach(), undefined, undefined, [], { type });
  return { version: 1, world: world.id, id: 'generated', type, name: 'Generated climb', seed, plan, platforms, walls, dangers };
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
  // Treats, double-jump charges, and the skill and pickup effects (owner, 2026-10-22/23).
  private treats!: TreatField;
  private collectedTreats = new Set<string>();
  private treatsThisRun = 0;
  private treatsSpentThisRun = 0;
  private walletEventId: string | null = null;
  private charges!: DoubleJumpCharges;
  // Where the current jump left the ground, and the ground the pet last stood on: a
  // platform's number, or the height for the starting ground and trunk tops.
  private takeoff: { key: string; feetH: number } | null = null;
  private chargeHeights = new HeightRecord();
  private bigJumpHeights = new HeightRecord();
  private lastGround: { key: string; feetH: number } | null = null;
  private mana!: ManaPool;
  // What the shop has sold this climb.
  private storeBought: StoreBalances['bought'] = {};
  // One double jump per air time (owner, 2026-10-27); several only in a test-play with
  // the unlimited double jumps helper. Cleared by a real landing, or by resting on a wall
  // (owner, 2026-10-30; once per grab: the grab that last gave it back).
  private doubleJumpedThisAir = false;
  private restedGrab = -1;
  // What the sounds have already marked: the wall grab, the aura's stage, the steps.
  private heardGrab = -1;
  private heardAura: AuraLevel = 'none';
  private steps = new StepTimer(AUDIO.steps.everyMs, AUDIO.steps.ids.length);
  // The jump meter (RUN.jumpMeter): the feet's height when the pet jumped off the ground
  // (null when not in a jump), and the landing's height shown until `jumpShownUntil`.
  private jumpFromH: number | null = null;
  private jumpLanded = 0;
  private jumpShownUntil = 0;
  private abilityHud!: AbilityHud;
  private itemArt!: ItemArt;
  private stallArt: StallArt | null = null;
  private pusherArt: PusherArt | null = null;
  // The storm cloud from #800 (levels/storm.ts); no cloud in a world without its art.
  private storm = new StormScheduler(STORM_CLOUD, Math.random);
  private stormCloud: StormCloud | null = null;
  // The store (owner, 2026-10-23): the SHOP prompt while standing on a store platform,
  // and the panel while it is open (the run is paused). A test-play buys with a copy
  // of the balance, never the saved one.
  private shopButton!: Phaser.GameObjects.Text;
  private storePanel?: StorePanel;
  private resumeGuardUntil = 0;
  // The random run: its generator, which also makes the endless part.
  private randomGen?: PlatformGenerator;
  // Makes the endless part during the run (see `endless`); new each run.
  private endlessGen?: PlatformGenerator;
  // The random run's notes panel is open (the run is paused).
  private notesOpen = false;
  private playtestTreats = 0;
  private skillFx!: EffectPlayer;
  private standing = 0; // platform number last stood on
  // The run timer and the floor combo (owner, 2026-10-23). The timer starts at the
  // player's first move or jump and counts real time, the open store included (owner's
  // choice), until game over. null: not started yet.
  private runStartedAt: number | null = null;
  private runTimeMs = 0;
  // What reaching the top for someone paid, once the server says.
  private helpDone: HelpDone | null = null;
  private runReported = false;
  private shownTenths = -1;
  private shownFloor = -1;
  // The next hundred to celebrate (RUN.floorMilestone); a test-play starting high skips those below.
  private nextFloorMilestone: number = RUN.floorMilestone.every;
  private combo!: FloorCombo;
  // The aura behind the pet that grows with the combo (null without its art).
  private aura: ComboAura | null = null;
  // Dust puffs behind the pet on momentum jumps and jumps during a combo.
  private trail!: DustTrail;
  private impact!: LandingImpact;
  private skipFx!: SkipEffects;
  // Floor-skip chain rewards (owner, 2026-10-31; SKIP_CHAIN): DOUBLE SKIP! and the rest at
  // the top centre. `skipLandings` numbers the combo landings fed to it.
  private skipChain!: SkipChain;
  private skipChainBanner!: SkipChainBanner;
  private skipLandings = 0;
  // The ultimate (owner, 2026-10-25; it was fast play): a meter charged by combo landings
  // and skips, then 5 s of the pet's own ultimate (pets/<id>/ultimate.ts), then 3 s
  // exhausted with dizzy stars. null run: the pet has no ultimate.
  // Atlas or endless (owner, 2026-10-26); the atlas at the top of an atlas climb, found
  // or not, and the panels it opens.
  private mode: ClimbType = 'atlas';
  private atlasArt: BakedFrames | null = null;
  private atlasSprite: Phaser.GameObjects.Image | null = null;
  private atlasFound = false;
  private foundPanel?: AtlasFoundPanel;
  private triumph?: AtlasTriumph | TimeTriumph;
  private atlasBook?: AtlasBook;
  private gameOver?: GameOverPanel;
  private boardsPanel?: LeaderboardPanel;
  // The chaser bees and their schedule, the side anchors already landed on, and the
  // ultimate orbs they shook loose (owner, 2026-10-26).
  private bees!: ChaserBees;
  private anchorsLanded = new Set<number>();
  private orbs: UltimateOrb[] = [];
  // The climb's free text (owner, 2026-10-26).
  private texts: Phaser.GameObjects.Text[] = [];
  private ultimate = new UltimateMeter(ULTIMATE);
  private ultimateRun: UltimateRun | null = null;
  private npcs!: NpcField;
  private ultimateTappedAt = 0; // the last tap of the running ultimate (or its start)
  private dizzy!: DizzyStars;
  // The combo's floors at its last landing (for the "+n" float).
  private comboFloorsShown = 0;
  // The wall-bounce tracker last read and its bounce count then (a bounce adds to the combo).
  private bounceWall: WallBounce | null = null;
  private seenBounces = 0;
  // Tutorial tips, each shown once per device (not in a test-play or the random run).
  private tips!: TipBubble;
  private warnBubble!: WarnBubble;
  // The menu (owner, 2026-10-24), and when it was opened (null: closed).
  private menu!: PauseMenu;
  private menuPausedAt: number | null = null;
  private recordsSaved = false;
  private warnings!: HudWarnings;
  // Floors left to the previous best, under the floor number.
  private bestBadge!: BestBadge;
  private hudTop = 0;
  // The floor the pet last stood on (null: the starting ground or a trunk top).
  private lastGroundFloor: number | null = null;
  // The platforms behind the pet collapse one after another from #300 (levels/collapse.ts).
  private collapseWave = new CollapseWave(COLLAPSE_WAVE);
  // The climb's Falling start / Falling stop lines (owner, 2026-10-30; levels/fallLines.ts):
  // their stretches, the lines as last built (an edit that moves them rewinds the wave),
  // and the highest the pet's feet have been this run (passing a start line shows its text once).
  private fallStretches: FallStretch[] = [];
  private fallLinesBuilt = '';
  private fallTopH = 0;
  // How long (run time) the pet has stood on `standing`, for the collapse wave's grace.
  private standingMs = 0;
  private standingSeen = -1;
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
    showLoading(this);
    loadBackgrounds(this);
    loadPlatformArt(this);
    loadPetSources(this, [getSelectedPet()]);
    loadPetAbilityArt(this, getSelectedPet());
    loadEffectSources(this);
    loadItemArt(this);
    loadStoreStall(this);
    loadStormCloud(this);
    loadPusherArt(this);
    loadAtlasArt(this);
    loadChaserArt(this);
    loadAuraArt(this);
    loadRunSounds(this, getSelectedPet());
    loadNpcArt(this, currentWorld());
  }

  create(): void {
    if (this.data_.warp) {
      const light = Phaser.Display.Color.IntegerToColor(HOME.warp.light);
      this.cameras.main.fadeIn(600, light.red, light.green, light.blue);
    }
    this.endlessGen = undefined;
    this.randomGen = undefined;
    this.climb = this.data_.climb ?? (this.data_.random ? this.randomRunClimb() : pickClimb(this.data_.mode ?? 'atlas'));
    // A challenge climb (or its test) gets this run's own treats; none while building.
    if (this.data_.custom || this.data_.trial) this.climb = { ...this.climb, treats: this.data_.trial?.test ? [] : challengeTreats(this.climb, Math.random, TREATS.placement.aboveSurface) };
    this.mode = this.data_.random ? 'endless' : climbTypeOf(this.climb);
    this.atlasFound = false;
    this.foundPanel = undefined;
    this.triumph = undefined;
    this.atlasBook = undefined;
    this.gameOver = undefined;
    this.boardsPanel = undefined;
    const startAt = Math.min(this.data_.startAt ?? 0, this.climb.platforms.length);
    const worldHeight = BASE_Y + FLOOR_FROM_BOTTOM;
    this.physics.world.setBounds(0, 0, LOGICAL_WIDTH, worldHeight);
    this.physics.world.gravity.y = MOVEMENT.gravity; // may have been changed in the tuning panel
    this.backgrounds = new BackgroundController(this);
    this.standing = startAt;
    this.bestLineDrawn = false;

    preparePetVisuals(this, [getSelectedPet()]);
    this.itemArt = prepareItemArt(this);
    this.stallArt = prepareStoreStall(this);
    this.pusherArt = preparePusherArt(this);
    const stormArt = prepareStormCloud(this);
    this.stormCloud = stormArt ? new StormCloud(this, stormArt) : null;
    this.storm = new StormScheduler(STORM_CLOUD, Math.random);
    this.bees = new ChaserBees(this);
    this.anchorsLanded = new Set();
    this.orbs = [];
    this.buildTexts();
    const start = startAt > 0 ? this.climb.platforms[startAt - 1] : undefined;
    this.pet = new Pet(this, start ? centerOf(start) : 110, BASE_Y - (start?.h ?? 0), getSelectedPet());
    this.aura = ComboAura.create(this);
    this.trail = new DustTrail(this);
    this.impact = new LandingImpact(this);
    this.skipFx = new SkipEffects(this);
    this.skipChain = new SkipChain(resolveSkipChain(SKIP_CHAIN));
    this.skipChainBanner = new SkipChainBanner(this);
    this.skipLandings = 0;
    this.ultimate = new UltimateMeter(ULTIMATE);
    this.dizzy = new DizzyStars(this);
    // The pet's own ultimate (pets/<id>/ultimate.ts), if it has one.
    this.ultimateRun = this.pet.ultimate?.create(this.ultimateHost()) ?? null;
    // Dust and ambient objects get separate pools, so one can't crowd out the other.
    this.dust = new PetEffects(new EffectPlayer(this), this.pet);
    this.ambient = new AmbientLife(this, new EffectPlayer(this), this.pet, LOGICAL_WIDTH);
    this.skillFx = new EffectPlayer(this);

    // The starting ground: three platforms side by side, one continuous solid surface.
    const floorWidth = LOGICAL_WIDTH / 3 + 20;
    for (let i = 0; i < 3; i++) addStandardPlatformArt(this, { centerX: (i + 0.5) * (LOGICAL_WIDTH / 3), topY: BASE_Y, surfaceWidth: floorWidth });
    this.physics.add.collider(this.pet.collider, addSurfaceBody(this, 0, LOGICAL_WIDTH, BASE_Y, standardPlatformDepth(floorWidth)));

    // Starting mid-climb: begin with the platforms just below the start too (anything
    // far below is removed on the first update).
    this.npcs = new NpcField(
      this,
      {
        platforms: () => this.stream.platforms,
        surface: (n) => this.stream.liveSurface(n),
        petHead: () => ({ x: this.pet.body.center.x, y: this.pet.body.top }),
        view: () => this.cameras.main.worldView,
      },
      currentWorld(),
      getSelectedPet(),
      this.mode === 'endless' ? 'endless' : hasAtlas(currentWorld().id) ? 'atlasFound' : 'atlasNotYetFound',
      startAt,
    );
    this.stream = new ClimbStream(this, this.pet, this.climb, BASE_Y, Math.max(0, startAt - 15), this.streamOptions());
    // Every run starts fresh: all treats back, the starting double-jump charges and mana.
    this.collectedTreats = new Set();
    this.treatsThisRun = 0;
    this.treats = new TreatField(this, this.climb, BASE_Y, this.stream, this.collectedTreats, this.itemArt.treat);
    this.charges = new DoubleJumpCharges(DOUBLE_JUMP.startCharges, DOUBLE_JUMP.chargesPerJump);
    if (this.data_.help) this.timeHelpRun(this.data_.help);
    this.mana = new ManaPool(MANA.start, MANA.max);
    this.storeBought = {};
    this.doubleJumpedThisAir = false;
    this.restedGrab = -1;
    this.heardGrab = -1;
    this.heardAura = 'none';
    this.steps = new StepTimer(AUDIO.steps.everyMs, AUDIO.steps.ids.length);
    this.jumpFromH = null;
    this.jumpShownUntil = 0;
    this.takeoff = null;
    this.lastGround = null;
    this.chargeHeights = new HeightRecord();
    this.bigJumpHeights = new HeightRecord();
    this.combo = new FloorCombo(RUN.combo.windowMs, RUN.combo.treatEvery, RUN.combo.airRate);
    this.comboFloorsShown = 0;
    this.lastGroundFloor = startAt;
    this.collapseWave = new CollapseWave(COLLAPSE_WAVE, startAt, (n) => this.waveTakes(n));
    this.setFallLines();
    // A start line below where the run starts was passed already: no text for it.
    this.fallTopH = start?.h ?? 0;
    this.runStartedAt = null;
    this.runTimeMs = 0;
    this.runReported = false;
    this.shownTenths = -1;
    this.shownFloor = -1;
    this.nextFloorMilestone = (Math.floor(this.floorScore(startAt) / RUN.floorMilestone.every) + 1) * RUN.floorMilestone.every;
    this.storePanel = undefined;
    this.resumeGuardUntil = 0;
    this.playtestTreats = treatBalance();
    this.treatsSpentThisRun = 0;

    const playtest = !!this.data_.playtest;
    const practice = this.practice;
    // Phase 0's treat counts: every real climb started, including those that never submit.
    if (!practice) treatStats.runStarted();
    // The treat wallet (owner, 2026-11-12): this climb's event, closed when the scene ends however it ends.
    this.walletEventId = practice ? null : walletClimbStart(!!this.data_.custom);
    this.sound.mute = !setting('sound');
    playClimbMusic(this);
    this.recordsSaved = false;
    this.menuPausedAt = null;
    const startTier = tierIndexOf(this.climb.plan, Math.max(1, startAt), this.tiers);
    // Records (the best floor, its line and badge) are the endless climbs' (TEMPORARY).
    this.run = { state: new RunState(practice || this.mode !== 'endless' ? null : loadBestPlatform(currentWorld().id, GAME.startWorld), startAt > 0 ? startTier : 0), hud: new RunHud(this) };
    this.backgrounds.reset(this.progressFor(startAt));
    this.backgrounds.followTint(stageTints(Math.max(1, startAt), currentWorld().stages).background, 0, true);
    this.bestBadge = new BestBadge(this, this.run.state.bestAtStart);

    this.cameraController = new CameraController(this.cameras.main, this.pet.collider, worldHeight, true);
    const skill = this.pet.petSkill;
    const ultimate = this.pet.ultimate?.id ?? null;
    this.touch = new TouchControls(this, { skillLabel: skill ? RUN.copy.skillButton[skill] : undefined, ultimate, tapLabel: ultimate ? RUN.copy.ultimate.tap[ultimate] : undefined, tapPrompt: RUN.copy.ultimate.tapPrompt });
    this.controls = new InputController(this, this.touch);
    this.abilityHud = new AbilityHud(this, this.itemArt, this.treatTotal(), DOUBLE_JUMP.chargesPerJump, this.mana.value, this.mana.max);
    this.shopButton = this.addShopButton();
    this.tips = new TipBubble(this);
    // A test-play has no home, pet or world screens: only resume, restart and the switches.
    const atlas: MenuAction[] = hasAtlas(currentWorld().id) && currentWorld().atlas ? ['openAtlas'] : [];
    const trial = !!this.data_.trial;
    const menuActions: MenuAction[] = trial ? ['resume', 'restart', 'builder'] : playtest ? ['resume', ...atlas, 'restart'] : ['resume', ...atlas, 'restart', 'changePet', 'home'];
    this.atlasArt = prepareAtlasArt(this);
    this.placeAtlas();
    this.menu = new PauseMenu(this, { open: () => this.openMenu(), action: (a) => this.menuAction(a), asksFirst: (a) => this.leavesStartedClimb(a), toggle: (id, on) => this.toggleSetting(id, on), settings: () => getSettings() }, menuActions, trial ? [] : undefined);
    this.warnBubble = new WarnBubble(this);
    // The banner at the top while climbing and on to game over (owner, 2026-12-11), above the
    // floor counter and the menu button, away from the controls.
    hideBanner();
    holdBanner('top');
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => holdBanner(null));
    this.warnings = new HudWarnings(RUN.warnings);
    // Keyboard: Down or S opens the store on a store platform, and closes it.
    this.input.keyboard?.on('keydown-DOWN', () => this.toggleStore());
    this.input.keyboard?.on('keydown-P', () => this.toggleMenu());
    // Esc goes back to the World Generator in a test-play, so there P only.
    if (!playtest) this.input.keyboard?.on('keydown-ESC', () => this.toggleMenu());
    this.input.keyboard?.on('keydown-S', () => this.toggleStore());

    this.devButtons = [];
    if (DEV_FLAGS.devTools) {
      // A test-play's menu and restart are in the World Builder's toolbox (owner,
      // 2026-10-27: no second menu button over the live preview); Esc and R still work.
      if (playtest) this.input.keyboard?.on('keydown-ESC', () => this.openEditor());
      else this.devButtons.push(this.addDevButton(() => this.restartRun()));
      this.input.keyboard?.on('keydown-R', () => this.restartRun());
      this.updateDevButtons();
      mountTuningPanel(this);
    }
    this.notesOpen = false;
    if (this.data_.random) this.mountNotes();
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
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.updateWalletClimb();
      walletClimbEnd(this.walletEventId);
      this.walletEventId = null;
    });

    this.exposeForChecks();
    this.editing = false;
    // Test-play from the World Generator: its play editor (dev only) attaches here.
    this.data_.attach?.(this);
  }

  update(_time: number, delta: number): void {
    // Last frame's landing thump out of the scroll, so everything below sees the real view.
    this.cameraController.beginFrame();
    const now = this.time.now;
    const dt = delta / 1000;
    const intent = this.controls.update();
    // The menu freezes the timer too (the store doesn't: owner's choice).
    if (this.run.state.status === 'running' && this.menuPausedAt === null) {
      if (this.runStartedAt === null && (intent.move !== 0 || intent.jumpPressed) && !this.editing && !this.storePanel) this.runStartedAt = now;
      this.updateTimer(this.runStartedAt === null ? 0 : now - this.runStartedAt);
    }
    // A finished run freezes the world until the player retries; an open store pauses
    // it (input is still read, so presses made meanwhile don't fire on closing).
    if (this.editing || this.storePanel || this.notesOpen || this.menuPausedAt !== null || this.run.state.status !== 'running') {
      // Editing a test-play: platforms keep being built around the view.
      if (this.editing) this.streamToView();
      this.bestBadge.update(now, this.run.state.platform, false);
      return;
    }
    this.applyCheats();
    if (now < this.resumeGuardUntil) {
      intent.jumpPressed = false;
      intent.skillPressed = false;
    }
    // Caught by a storm trap: no moving, jumping or skill until it ends.
    if (this.pet.stunned) {
      intent.move = 0;
      intent.jumpPressed = false;
      intent.skillPressed = false;
    }
    // The ultimate: its button starts it when full; while it runs, every tap of it (or
    // JUMP) fires the pet's ultimate (Choco's dash, Boba's boost), and the skill rests.
    if (intent.ultimatePressed && !this.pet.stunned && this.ultimateRun && this.ultimate.start()) this.startUltimate();
    if (this.ultimate.active) {
      if ((intent.ultimatePressed || intent.jumpPressed) && !this.pet.stunned) {
        this.ultimateRun?.tap();
        this.ultimateTappedAt = now;
      }
      intent.jumpPressed = false;
      intent.skillPressed = false;
    }
    // A skill without enough mana doesn't fire, and nothing is taken.
    if (intent.skillPressed && this.pet.skillUsable && !this.mana.canAfford(this.skillCost())) {
      intent.skillPressed = false;
      this.abilityHud.flashNoMana();
    }

    // Dust reads the landing before the pet's move clears how its jump began.
    this.dust.update(now, dt);
    const support = this.stream.updatePlatforms(intent, now, dt);
    this.pet.setComboTurn(comboTurnMultiplier(this.combo.floors, COMBO_AIR_TURN));
    this.pet.move(intent, dt);
    this.applyAbilities(intent.jumpPressed, now);
    const step = this.steps.update(intent.move !== 0 && this.pet.grounded, delta);
    if (step !== null) playSound(this, AUDIO.steps.ids[step]);
    for (const id of this.warnings.update(this.pet.petSkill ? this.mana.canAfford(this.skillCost()) : null, this.charges.jumps)) this.showWarning(id);
    this.pet.syncVisual();
    this.stream.syncArt();
    this.cameraController.update();
    this.streamToView();
    const view = this.cameras.main.worldView;
    // Touching a falling leaf or a floating mote restores a little mana.
    for (const at of this.ambient.update(now, dt, { top: view.y, bottom: view.bottom })) {
      const added = this.mana.restore(MANA.ambientRestore[at.kind] ?? 0);
      if (added <= 0) continue;
      playSound(this, 'mana');
      this.abilityHud.setMana(this.mana.value);
      this.abilityHud.pop(at.x, at.y - 20, RUN.copy.manaGained(added), '#9fd0ff', false);
    }
    this.updateTreats(now, view);
    if (this.standing !== this.standingSeen) {
      this.standingSeen = this.standing;
      this.standingMs = 0;
    } else this.standingMs += delta;
    const noCollapse = !!this.cheats?.noCollapse;
    this.passFallLines(noCollapse);
    const collapse = noCollapse ? null : this.collapseWave.step(delta, this.standing, this.standingMs, (n) => this.stream.canCollapse(n, view.bottom), (n) => !!this.stream.platforms[n - 1]?.store);
    if (collapse !== null) this.stream.collapse(collapse, collapseShakeMs(collapse, COLLAPSE_WAVE), collapseGravity(collapse, COLLAPSE_WAVE));
    this.updateDangers(delta, view);
    this.updateStorm(delta);
    this.updateChasers(delta, view);
    this.updateOrbs(delta);

    // Score, tiers, and backgrounds follow the platform the pet stands on (a skill's perch,
    // Boba's carrot, isn't one).
    if (this.pet.grounded && !this.pet.perched) {
      const n = this.stream.standingNumber();
      if (n !== null) this.standing = n;
      this.lastGround = this.groundHere(n);
      this.lastGroundFloor = this.floorHere(n);
      const newTier = this.run.state.stand(this.floorScore(this.standing), this.tierIndex(this.standing));
      if (newTier !== null) this.run.hud.showBanner(this.tiers[newTier].name);
      // The top of an atlas climb: the atlas is found (after the floor counts).
      if (this.mode === 'atlas' && n !== null && n === this.climb.platforms.length && !this.atlasFound && !this.data_.trial?.test) this.findAtlas();
    }
    if (this.run.state.platform !== this.shownFloor) {
      this.shownFloor = this.run.state.platform;
      this.run.hud.setFloor(this.shownFloor);
      if (this.shownFloor >= this.nextFloorMilestone) {
        // A jump past a hundred (#99 → #101) still celebrates it.
        const hundred = Math.floor(this.shownFloor / RUN.floorMilestone.every) * RUN.floorMilestone.every;
        this.run.hud.showFloorMilestone(hundred);
        this.nextFloorMilestone = hundred + RUN.floorMilestone.every;
      }
    }
    // A storm trap pauses the combo's window while it holds the pet (a bee's sting
    // doesn't); on a perch (Boba's carrot) it runs as in the air.
    this.showCombo(this.combo.update(this.pet.comboPaused ? 0 : delta, this.pet.grounded && !this.pet.perched));
    this.aura?.update(comboStage(this.combo.floors, COMBO_FEEDBACK.stageFrom), this.pet.body.center.x, this.pet.body.center.y, now, delta);
    const b = this.pet.body;
    this.trail.update(now, b.center.x, b.bottom, b.velocity.x, b.velocity.y, delta, this.trailLook());
    this.impact.update(now, delta);
    this.skipFx.track(this.pet.grounded, b.center.x, b.bottom);
    this.skipFx.update(now, delta);
    this.updateUltimate(now, delta);
    this.npcs.update(delta);
    this.updateStore();
    this.backgrounds.follow(this.progressFor(this.standing), dt);
    this.backgrounds.followTint(stageTints(Math.max(1, this.standing), currentWorld().stages).background, dt);
    this.bestBadge.update(now, this.run.state.platform, setting('bestBadge'));
    this.drawBestLine();
    // Looking around a test-play (the view scrolled away), the pet can't fall out.
    if (!this.looking && this.pet.body.top > this.cameraController.viewBottom + RUN.fallOutMargin) {
      // The builder's run never ends on a fall: back onto the last platform stood on.
      if (this.data_.trial?.test) this.teleportTo(Math.max(1, this.standing));
      else this.endRun();
    }
    // This frame's landing thump, for the render only.
    this.cameraController.endFrame(delta);

    if (this.readout) {
      const b = this.pet.body;
      const notes = [this.stream.wallBounce.clinging && 'on wall', support && 'riding'].filter(Boolean).join(', ');
      this.readout.setText(
        `${petName(this.pet.petId)}  ${this.pet.currentAnimState}${notes ? `  (${notes})` : ''}\n` +
          `#${this.standing} (best this run #${this.run.state.platform})  ${tierOf(this.climb.plan, Math.max(1, this.standing), this.tiers)}  momentum ${Math.round(this.pet.momentumLevel * 100)}%  jump ×${this.pet.lastJump.multiplier.toFixed(2)} chain ${this.pet.lastJump.chain}\n` +
          `vx ${b.velocity.x.toFixed(0)}  vy ${b.velocity.y.toFixed(0)}  climb ${this.climb.id}  live ${this.stream.spawnedCount}  peak ${this.stream.peakCount}  ambient ${this.ambient.liveCount}\n` +
          `double jumps ${this.charges.jumps}/${this.doubleJumpRules().capacity} (+${this.charges.progress}/${this.charges.chargesPerJump}) ${this.charges.sequenceSpent ? ' (spent)' : ''}  mana ${this.mana.value}/${this.mana.max}  skill ${this.pet.petSkill ?? '-'}${this.pet.skillReady ? ' ready' : ''}  treats +${this.treatsThisRun} (${this.treats.liveCount} live)`,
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

  // The pet, read by the play editor's jump log (World Builder, dev only).
  get playPet(): Pet {
    return this.pet;
  }

  // Shift picks a second platform in the play editor, so it isn't the skill key there.
  setShiftIsSkill(on: boolean): void {
    this.controls.setShiftIsSkill(on);
  }

  // The platform the pet last stood on (the play editor's "back to pet").
  get standingFloor(): number {
    return this.standing;
  }

  // The top of the controls, game px (the builder's handles end above them).
  get controlsTop(): number | null {
    return this.touch.rectOf('jump')?.y ?? null;
  }

  // Whether a screen point is on a control button (the play editor leaves those to play).
  touchHit(x: number, y: number): boolean {
    return this.touch.hitTest(x, y) !== null;
  }

  // The platform numbers in view, lowest and highest (the play editor's floor readout).
  floorsInView(): { from: number; to: number } | null {
    // From the scroll itself (the camera's worldView only catches up when it renders).
    const cam = this.cameras.main;
    const view = { top: cam.scrollY, bottom: cam.scrollY + cam.height / cam.zoom };
    let from = 0;
    let to = 0;
    this.stream.platforms.forEach((p, i) => {
      const y = BASE_Y - p.h;
      if (y < view.top || y > view.bottom) return;
      if (!from) from = i + 1;
      to = i + 1;
    });
    return from ? { from, to } : null;
  }

  // Editing: bring the view back to the pet (the camera stays free until editing ends).
  lookAtPet(): void {
    this.cameraController.snapToTarget();
  }

  // Freeze the run for an edit (physics paused, free camera), or carry on playing.
  setEditing(on: boolean): void {
    if (on === this.editing) return;
    this.editing = on;
    if (on) {
      this.physics.pause();
      this.cameraController.setFree(true);
    } else {
      // Still looking around: the view stays where it is.
      if (!this.looking) this.cameraController.setFree(false);
      // Build around the pet again before physics runs, so it lands on its platform.
      this.streamToView();
      if (this.run.state.status === 'running') this.physics.resume();
    }
  }

  // A test-play's look-around (owner, 2026-10-24: a live edit): the view is scrolled by
  // hand while the run carries on; the pet can't fall out meanwhile, and platforms are
  // built around both the view and the pet. Off: the view follows the pet again.
  private looking = false;

  get isLooking(): boolean {
    return this.looking;
  }

  setLooking(on: boolean): void {
    if (on === this.looking) return;
    this.looking = on;
    if (!this.editing) this.cameraController.setFree(on);
    this.streamToView();
  }

  // What opens the World Generator's menu from a test-play (its MENU button and Esc): the
  // play editor sets it (the menu over the live preview); nothing without one.
  openEditor: () => void = () => undefined;

  // The test-play's own data (to restart it from another platform), and its helpers.
  get playData(): ClimbSceneData {
    return this.data_;
  }

  // The test-play again from its start (the World Builder toolbox's Restart, or R).
  restartTestPlay(): void {
    this.restartRun();
  }

  setCheats(cheats: ClimbSceneData['cheats']): void {
    this.data_ = { ...this.data_, cheats };
  }

  // Test-play: put the pet on platform n at once ("Jump here"); the view follows it.
  teleportTo(n: number): boolean {
    const p = this.stream.platforms[n - 1];
    if (!p) return false;
    const x = (p.left + p.right) / 2;
    this.pet.dashTo(x, BASE_Y - p.h);
    this.standing = n;
    this.lastGround = this.groundHere(n);
    this.lastGroundFloor = n;
    this.takeoff = null;
    this.showCombo(this.combo.end());
    this.looking = false;
    if (!this.editing) this.cameraController.setFree(false);
    this.cameraController.snapToTarget();
    this.streamToView();
    // On the built platform's own collision top (a leaf's sits a little off its drawn one).
    const live = this.stream.dashTarget(n - 1);
    if (live?.n === n) this.pet.dashTo(Math.min(live.right - 36, Math.max(live.left + 36, x)), live.top);
    return true;
  }

  // The climb's falling lines as stretches; true if they changed since last built.
  private setFallLines(): boolean {
    const lines = this.climb.fallLines ?? [];
    const key = JSON.stringify(lines);
    if (key === this.fallLinesBuilt) return false;
    this.fallLinesBuilt = key;
    this.fallStretches = fallStretches(lines);
    return true;
  }

  // Whether the collapse wave takes platform n: by the climb's falling lines, else (and on
  // the endless random floors) from COLLAPSE_WAVE.from.
  private waveTakes(n: number): boolean {
    const p = this.stream.platforms[n - 1];
    if (!p) return n >= COLLAPSE_WAVE.from;
    return waveTakes(n, p.h, this.climb.platforms.length, this.climb.fallLines ?? [], this.fallStretches, COLLAPSE_WAVE.from);
  }

  // The pet's feet rising past a Falling start line shows its text (owner, 2026-10-30:
  // "Platforms starting falling. . ."), and past a Falling stop line the stop's (owner,
  // 2026-10-31), each once a run; none with the No collapse wave helper.
  private passFallLines(noCollapse: boolean): void {
    const feetH = BASE_Y - this.pet.body.bottom;
    if (feetH <= this.fallTopH) return;
    const passed = noticePassed(this.climb.fallLines ?? [], this.fallTopH, feetH);
    this.fallTopH = feetH;
    if (passed && !noCollapse) this.run.hud.showNotice(passed === 'start' ? RUN.copy.fallStart : RUN.copy.fallStop);
  }

  // Rebuild the level from an edited climb around the paused pet. Retries use it too.
  reloadClimb(climb: Climb): void {
    this.stormCloud?.clear();
    this.storm.cancel();
    this.stream.destroyAll();
    this.treats.destroyAll();
    // The builder's edits: still no treats, whatever an older draft holds.
    if (this.data_.trial?.test) climb = { ...climb, treats: [] };
    this.climb = climb;
    this.data_ = { ...this.data_, climb };
    // The hazard ranges may have changed (owner's edits): new schedules.
    this.storm.reset();
    const viewBottomH = BASE_Y - (this.cameras.main.scrollY + this.scale.height);
    let first = 0;
    while (first < climb.platforms.length - 1 && climb.platforms[first].h < viewBottomH - 600) first++;
    this.stream = new ClimbStream(this, this.pet, climb, BASE_Y, first, this.streamOptions());
    // Treats already collected this run stay collected.
    this.treats = new TreatField(this, climb, BASE_Y, this.stream, this.collectedTreats, this.itemArt.treat);
    this.updateTreats(this.time.now, this.cameras.main.worldView);
    this.buildTexts();
    // Moved or new lines: the wave looks again from the bottom (the rebuilt level has its
    // collapsed platforms back).
    if (this.setFallLines()) this.collapseWave.rewind(1);
    this.streamToView();
    this.stream.syncArt();
    this.exposeForChecks();
  }

  // The storm cloud (high-floor progression, phase C; levels/storm.ts): from #800 it
  // comes now and then, marks a platform a few floors ahead, strikes, and leaves a trap
  // there for a few seconds. It runs with the run, so it pauses with the store.
  private updateStorm(dtMs: number): void {
    const cloud = this.stormCloud;
    if (!cloud) return;
    const s = this.storm;
    if ((s.phase === 'warning' || s.phase === 'trap') && !this.stream.liveSurface(s.target)) {
      cloud.clear();
      s.cancel();
    }
    // Over the platform of a placed storm cloud whose trigger fired (owner, 2026-10-28).
    const event = s.step(dtMs);
    const surface = event ? this.stream.liveSurface(event.target) : null;
    if (event?.type === 'warn' && !surface) s.cancel();
    else if (event?.type === 'warn' && surface) cloud.warn(surface);
    else if (event?.type === 'strike' && surface) {
      cloud.strike(event.trap, surface);
      this.stream.setHighlight(event.target, STORM_CLOUD.trapTint);
    } else if (event?.type === 'expire') {
      cloud.clearTrap();
      this.stream.setHighlight(event.target, null);
    }
    // The marked platform breathes toward a stormy grey while the cloud gathers.
    if (s.phase === 'warning') this.stream.setHighlight(s.target, mix(0xffffff, STORM_CLOUD.warnTint, 0.5 + 0.5 * Math.sin(this.time.now / 120)));
    cloud.update(dtMs);
  }

  // The placed dangers (owner, 2026-10-28; levels/DangerField.ts): their triggers this
  // frame, from what the pet did. They pause with the run.
  private updateDangers(dtMs: number, view: Phaser.Geom.Rectangle): void {
    const field = this.stream.dangers;
    if (!field) return;
    const pet = this.pet;
    const on = pet.grounded && !pet.perched ? this.stream.standingNumber() : null;
    const landedOn = pet.events.landed && !pet.events.landed.perch ? on : null;
    field.update({ dtMs, view, pet, standing: this.standing, landedOn, standingOn: on });
  }

  // The pet landed on platform n: a trap there springs (once).
  private springTrap(n: number | null): void {
    if (n === null || !this.stormCloud) return;
    const kind = this.storm.land(n);
    if (!kind) return;
    const C = STORM_CLOUD;
    this.stormCloud.clearTrap();
    this.stream.setHighlight(n, null);
    const b = this.pet.body;
    if (kind === 'hold') {
      this.pet.stun(C.holdMs, { keepMomentum: false, tint: C.petTint.hold });
      this.abilityHud.pop(b.center.x, b.top - 20, RUN.copy.storm.held, '#9fe8ff', false);
    } else {
      const taken = this.mana.drain(C.manaLoss);
      this.abilityHud.setMana(this.mana.value);
      this.pet.stun(C.freezeMs, { keepMomentum: true, tint: C.petTint.lightning, flickerMs: C.flickerMs });
      this.abilityHud.pop(b.center.x, b.top - 20, RUN.copy.storm.zapped(taken), '#ffe066', false);
    }
  }

  // The climb's free text, all of it (a climb holds only a few); rebuilt with the level.
  private buildTexts(): void {
    for (const t of this.texts) t.destroy();
    this.texts = (this.climb.texts ?? []).map((t) => addClimbText(this, t, BASE_Y));
  }

  // The chaser bees (owner, 2026-10-26; placed by platforms since 2026-10-28): a bee whose
  // trigger fired flies out at its floor's speed; reaching the pet it stings: a freeze
  // that keeps momentum, and mana lost. A chasing bee left off the screen is outrun:
  // mana and double-jump charges (owner, 2026-10-30; CHASER.outrun). They pause with the
  // run (this runs after the update's early return).
  private updateChasers(dtMs: number, view: Phaser.Geom.Rectangle): void {
    if (!this.bees.available) return;
    const b = this.pet.body;
    const { stings, outrun } = this.bees.update(dtMs, b, view, !this.pet.stunned);
    for (let i = 0; i < outrun; i++) this.outranBee();
    if (stings === 0) return;
    const taken = this.mana.drain(CHASER.manaLoss);
    this.abilityHud.setMana(this.mana.value);
    this.pet.stun(CHASER.stingMs, { keepMomentum: true, tint: CHASER.petTint, blink: CHASER.blink, pausesCombo: false });
    this.abilityHud.pop(b.center.x, b.top - 20, RUN.copy.stung(taken), '#ffd34d', false);
  }

  // A bee outrun: its mana and charges (within their caps), shown by the counters.
  private outranBee(): void {
    this.giveManaAndCharges(CHASER.outrun.mana, CHASER.outrun.charges, RUN.copy.outran);
  }

  // A big jump (owner, 2026-10-31; RUN.jumpReward): landed 7 m or more above its take-off.
  private bigJumpReward(): void {
    this.giveManaAndCharges(RUN.jumpReward.mana, RUN.jumpReward.charges, RUN.copy.bigJump);
    this.npcs.petMoment('reward');
  }

  // Mana and double-jump charges (within their caps), `label` at the pet and what was given
  // by the counters.
  private giveManaAndCharges(manaAmount: number, chargeAmount: number, label: string): void {
    const mana = this.mana.restore(manaAmount);
    const jumpsBefore = this.charges.jumps;
    const charges = this.charges.restore(chargeAmount, this.doubleJumpRules());
    this.abilityHud.setMana(this.mana.value);
    this.abilityHud.setDoubleJumps(this.charges.jumps, this.charges.progress);
    const b = this.pet.body;
    this.abilityHud.pop(b.center.x, b.top - 20, label, '#9be3c4', false);
    const at = this.abilityHud.manaAnchor;
    if (mana > 0) {
      playSound(this, 'mana');
      this.abilityHud.pop(at.x, at.y, RUN.copy.manaGained(mana), '#9fd0ff', true);
    }
    const dj = this.abilityHud.doubleJumpAnchor;
    if (this.charges.jumps > jumpsBefore) {
      playSound(this, 'doubleJumpGained');
      this.abilityHud.pop(dj.x, dj.y, RUN.copy.doubleJumpGained, '#ffc93c', true, RUN.doubleJumpGainedSize);
    } else this.abilityHud.pop(dj.x, dj.y, charges > 0 ? RUN.copy.chargesGained(charges) : RUN.copy.doubleJumpMax, '#ffd34d', true);
  }

  // The first landing on a side anchor (owner, 2026-10-26) may shake something loose:
  // a falling leaf, a floating mote, or a little ultimate charge; otherwise "nothing
  // here" below the platform for a moment.
  private landOnAnchor(n: number | null): void {
    if (n === null || this.anchorsLanded.has(n)) return;
    const p = this.stream.platforms[n - 1];
    const surface = this.stream.liveSurface(n);
    if (!p?.anchor || !surface) return;
    this.anchorsLanded.add(n);
    const x = (surface.left + surface.right) / 2;
    let kind = spitFor(Math.random(), SIDE_ANCHOR.chances);
    // No ultimate to charge (a pet without one, or it isn't charging): nothing.
    if (kind === 'ultimate' && (!this.ultimateRun || this.ultimate.room <= 0)) kind = null;
    if (kind === 'falling' && this.ambient.spawnAt('falling', x, surface.top - 260)) return;
    // Shaken out clear of the pet: a mote beside it, toward the middle; the orb above its head.
    const side = p.anchor === 'left' ? 1 : -1;
    if (kind === 'floating' && this.ambient.spawnAt('floating', this.pet.body.center.x + side * SIDE_ANCHOR.moteSidePx, surface.top - 30)) return;
    if (kind === 'ultimate') {
      this.orbs.push(new UltimateOrb(this, x, surface.top - SIDE_ANCHOR.orbAbovePx, this.pet.ultimate?.id ?? null));
      return;
    }
    ensureHudFont(this);
    const note = hudText(this, RUN.copy.nothingHere, 30, '#fff6e6').setOrigin(0.5, 0).setPosition(x, surface.top + 44).setDepth(4.9);
    this.tweens.add({ targets: note, alpha: 0, delay: SIDE_ANCHOR.nothingMs, duration: SIDE_ANCHOR.nothingFadeMs, onComplete: () => note.destroy() });
  }

  private updateOrbs(dtMs: number): void {
    for (const orb of this.orbs) {
      if (!orb.update(dtMs, this.pet.body)) continue;
      playSound(this, 'ultimateOrb');
      const added = Math.min(SIDE_ANCHOR.ultimateCharge, this.ultimate.room);
      if (this.ultimate.add(added)) this.ultimateReadyPop();
      const b = this.pet.body;
      this.abilityHud.pop(b.center.x, b.top - 20, RUN.copy.ultimateGained(added), '#ffd34d', false);
    }
    this.orbs = this.orbs.filter((o) => !o.done);
  }

  private exposeForChecks(): void {
    // Dev-server-only hook for automated checks in the browser (never in builds).
    if (import.meta.env.DEV) (window as unknown as { __climb?: unknown }).__climb = { scene: this, pet: this.pet, stream: this.stream, climb: this.climb, baseY: BASE_Y, ambient: this.ambient, dust: this.dust, aura: this.aura, trail: this.trail, charges: this.charges, mana: this.mana, combo: this.combo, storm: this.storm, stormCloud: this.stormCloud, treats: this.treats, touch: this.touch, hud: this.abilityHud, runHud: this.run.hud };
  }

  private streamToView(): void {
    const cam = this.cameras.main;
    const viewTopH = BASE_Y - cam.scrollY;
    if (!this.looking && !this.editing) return this.stream.update(viewTopH - this.scale.height, viewTopH);
    // Looking around or editing: keep the pet's surroundings too, so it never loses its platform.
    const petH = BASE_Y - this.pet.body.bottom;
    this.stream.update(Math.min(viewTopH - this.scale.height, petH - this.scale.height * 0.5), Math.max(viewTopH, petH + this.scale.height * 0.6));
  }

  // Double-jump charges, mana and the pet's skill, from what happened in the pet's move
  // this frame (owner, 2026-10-22/23). A landing is settled before a jump on the same
  // frame: a jump from the ground that landed on a different, higher platform earns
  // its reward, then the new jump starts a new sequence. JUMP in midair is the double
  // jump, when one is ready. A skill that fired is paid for in mana.
  private applyAbilities(jumpPressed: boolean, now: number): void {
    const pet = this.pet;
    const b = pet.body;
    const { landed, jumped, skill } = pet.events;
    if (pet.grounded && !pet.perched) this.doubleJumpedThisAir = false;
    // Resting on a wall (owner, 2026-10-30): after holding or sliding on one for
    // WALL_BOUNCE.restMs, the double jump used in this air time comes back, once per grab;
    // "Rested" shows where the pet is when a double jump is there to use.
    const wall = this.stream.wallBounce;
    if (wall.clinging && wall.grabId !== this.heardGrab) {
      this.heardGrab = wall.grabId;
      playSound(this, 'wallGrab');
      // The first grab ever: how to bounce off (owner, 2026-11-12), pointing at the pet.
      const cam = this.cameras.main;
      this.offerTip('wall', b.center.x - cam.scrollX, b.top - cam.scrollY);
    }
    if (this.doubleJumpedThisAir && wall.clinging && wall.grabId !== this.restedGrab && wall.heldMs(now) >= WALL_BOUNCE.restMs) {
      this.restedGrab = wall.grabId;
      this.doubleJumpedThisAir = false;
      if (this.charges.jumps > 0) this.castPop(RUN.copy.rested, RUN.castPop.restedColor);
    }
    // A bounce off a trunk adds to the combo (owner, 2026-10-31: "make the wallbounce jump
    // also adds to combo"): RUN.combo.wallBounce floors, counted from the floor left.
    if (wall !== this.bounceWall) {
      this.bounceWall = wall;
      this.seenBounces = wall.bounceCount;
    } else if (wall.bounceCount > this.seenBounces) {
      this.seenBounces = wall.bounceCount;
      playSound(this, 'wallBounce');
      this.showCombo(this.combo.bounce(this.lastGroundFloor, RUN.combo.wallBounce), true);
    }
    // A skill's perch (Boba's carrot) counts for nothing: landing on it or jumping off it
    // leaves the charges, the combo and the take-off as they were.
    if (landed?.perch) playSound(this, 'landSoft');
    if (landed && !landed.perch) {
      const feetH = BASE_Y - b.bottom;
      if (this.jumpFromH !== null) {
        this.jumpLanded = feetH - this.jumpFromH;
        this.jumpShownUntil = now + RUN.jumpMeter.holdMs;
        this.jumpFromH = null;
        if (this.stream.standingNumber() !== null && bigJump(this.jumpLanded, { metres: RUN.jumpReward.metres, pxPerMetre: RUN.jumpMeter.pxPerMetre }) && this.bigJumpHeights.beats(feetH, DOUBLE_JUMP.minRise)) {
          this.bigJumpHeights.note(feetH);
          this.bigJumpReward();
        }
      }
      const award = this.charges.landing(this.roseSinceTakeoff() && this.chargeHeights.beats(feetH, DOUBLE_JUMP.minRise), this.doubleJumpRules());
      if (award === 'charge' || award === 'doubleJump' || award === 'capped') this.chargeHeights.note(feetH);
      this.takeoff = null;
      const floor = this.floorHere(this.stream.standingNumber());
      const heavy = floor !== null && this.lastGroundFloor !== null && floor - this.lastGroundFloor >= AUDIO.heavyLandFloors;
      playSound(this, heavy ? 'landHeavy' : 'landSoft');
      this.showCombo(this.combo.land(floor, this.lastGroundFloor));
      this.springTrap(this.stream.standingNumber());
      this.landOnAnchor(this.stream.standingNumber());
      const at = this.abilityHud.doubleJumpAnchor;
      // A charge says it's charging; only a finished double jump says +1 (owner, 2026-11-03).
      if (award === 'charge' || award === 'doubleJump') {
        if (award === 'charge') this.abilityHud.pop(at.x, at.y, RUN.copy.charging, '#ffffff', true);
        else {
          playSound(this, 'doubleJumpGained');
          this.abilityHud.pop(at.x, at.y, RUN.copy.doubleJumpGained, '#ffc93c', true, RUN.doubleJumpGainedSize);
        }
        this.offerTip('charge', at.x, at.y - 20);
      }
      else if (award === 'capped') this.abilityHud.pop(at.x, at.y, RUN.copy.doubleJumpMax, '#fff6e6', true);
    }
    if (jumped) playSound(this, 'jump');
    if (jumped && !jumped.perch) {
      this.charges.groundJump();
      this.takeoff = this.lastGround;
      this.jumpFromH = this.lastGround?.feetH ?? null;
    }
    this.updateJumpMeter(now);
    if (skill && this.mana.spend(this.skillCost())) {
      const at = this.abilityHud.manaAnchor;
      this.abilityHud.pop(at.x, at.y, RUN.copy.manaSpent(this.skillCost()), '#9fd0ff', true);
    }
    // The skill's own look (pets/<id>/skills.ts), and its name where it was cast (owner,
    // 2026-10-28).
    if (skill) {
      playSkillSound(this, pet.petId);
      this.npcs.petMoment('skill');
      pet.signatureSkill?.effect({ scene: this, fx: this.skillFx, x: b.center.x, feetY: b.bottom, facing: pet.facingDirection });
      const name = pet.petSkill && RUN.copy.skillCast[pet.petSkill];
      if (name) this.castPop(name, RUN.castPop.skillColor);
    }
    // JUMP in midair: a double jump, if one is ready (one press, one double jump). Not
    // on a frame the skill fired, so the two never stack.
    if (jumpPressed && !skill && this.canDoubleJump() && pet.doubleJump()) {
      this.charges.use(true);
      this.doubleJumpedThisAir = true;
      playSound(this, 'doubleJump');
      if (this.skillFx.has('landing')) this.skillFx.playOnce('landing', b.center.x, b.bottom, { depth: EFFECT_DEPTH.dust });
      this.castPop(RUN.copy.doubleJumpCast, RUN.castPop.doubleJumpColor);
    }
    this.touch.setJumpBoost(this.canDoubleJump());
    // The skill rests while the ultimate runs.
    this.touch.setSkillReady(pet.skillUsable && this.mana.canAfford(this.skillCost()) && !this.ultimate.active);
    this.offerAbilityTips();
    this.abilityHud.setDoubleJumps(this.charges.jumps, this.charges.progress);
    this.abilityHud.setMana(this.mana.value);
  }

  // The jump meter above the combo (owner, 2026-10-30): in a jump, the feet's height above
  // the platform it left, live; after landing, the landing's height for a moment.
  private updateJumpMeter(now: number): void {
    const m = RUN.jumpMeter;
    const px = this.jumpFromH !== null ? BASE_Y - this.pet.body.bottom - this.jumpFromH : now < this.jumpShownUntil ? this.jumpLanded : null;
    this.run.hud.setJumpMeter(px === null ? null : RUN.copy.jumpMeter(Math.max(0, px) / m.pxPerMetre));
  }

  // A cast's name just above the pet's head, fixed where it was cast, inside the playable
  // width, holding a moment and then fading.
  private castPop(text: string, color: string): void {
    const b = this.pet.body;
    const c = RUN.castPop;
    this.abilityHud.pop(b.center.x, b.top - c.above, text, color, false, c.size, { keepWithin: [c.edge, WORLD_WIDTH - c.edge], ms: c.ms, fadeEase: 'Quad.In', rise: c.rise });
  }

  // A double jump is ready, the pet is in the air for it, and none was used in this air
  // time yet (a test-play with unlimited double jumps may use several).
  private canDoubleJump(): boolean {
    const several = !!this.cheats?.doubleJumps;
    return this.charges.canUse(this.pet.airborneForAction) && (several || !this.doubleJumpedThisAir);
  }

  // Tutorial tips that depend on the pet's state this frame: the controls at the first
  // run's start (move, then jump, queued; owner, 2026-11-12), the skill the first time it
  // could fire, the double jump the first time JUMP turns green, mana when it runs low.
  private offerAbilityTips(): void {
    const pet = this.pet;
    const jump = this.touch.rectOf('jump')!;
    const left = this.touch.rectOf('left')!;
    const right = this.touch.rectOf('right')!;
    this.offerTip('move', (left.centerX + right.centerX) / 2, Math.min(left.y, right.y));
    this.offerTip('jump', jump.centerX, jump.y);
    const skillRect = this.touch.rectOf('skill');
    if (pet.petSkill && skillRect && pet.skillUsable && this.mana.canAfford(this.skillCost())) {
      this.offerTip('skill', skillRect.centerX, skillRect.y, RUN.copy.skillButton[pet.petSkill] ?? '', this.skillCost());
    }
    if (this.canDoubleJump()) this.offerTip('doubleJump', jump.centerX, jump.y);
    if (pet.petSkill && this.mana.value <= MANA.max * RUN.tips.manaLowShare) {
      const at = this.abilityHud.manaAnchor;
      this.offerTip('mana', at.x, at.y - 20);
    }
  }

  // Show a tutorial tip the first time on this device, pointing at (x, y) on the screen.
  // Not in a test-play or the random run (practice), so they don't use the tips up.
  private offerTip(id: TipId, x: number, y: number, ...args: [string?, number?]): void {
    if (this.practice || tipSeen(id)) return;
    markTipSeen(id);
    const copy = RUN.copy.tips;
    const message = id === 'skill' ? copy.skill(args[0] ?? '', args[1] ?? 0) : copy[id]();
    this.tips.show(message, x, y);
  }

  // A warning by its counter (owner, 2026-10-24): mana no longer enough for the skill,
  // no double jumps left, or few left after having several (state/hudWarnings.ts).
  private showWarning(id: WarningId): void {
    if (!setting('warnings')) return;
    const copy = RUN.copy.warnings;
    const at = id === 'manaShort' ? this.abilityHud.manaAnchor : this.abilityHud.doubleJumpAnchor;
    const message = id === 'manaShort' ? copy.manaShort() : id === 'doubleJumpsOut' ? copy.doubleJumpsOut() : copy.doubleJumpsLow(this.charges.jumps);
    this.warnBubble.show(message, at.x, at.y - 20);
  }

  // The selected pet's skill's mana cost (0 for a pet without one).
  private skillCost(): number {
    const skill = this.pet.petSkill;
    return skill ? (MANA.costs[skill] ?? 0) : 0;
  }

  // The ground under the grounded pet: its platform number, or (the starting ground, a
  // trunk top) its height.
  // The floor under the grounded pet for the combo: its platform number, 0 on the
  // starting ground, null on a trunk top.
  private floorHere(n: number | null): number | null {
    return n ?? (Math.abs(this.pet.body.bottom - BASE_Y) < 3 ? 0 : null);
  }

  private groundHere(n: number | null): { key: string; feetH: number } {
    const feetH = BASE_Y - this.pet.body.bottom;
    return { key: n !== null ? `#${n}` : `ground@${Math.round(feetH)}`, feetH };
  }

  // Whether the landing is on a different platform, higher than the take-off (world
  // heights, so the camera plays no part).
  private roseSinceTakeoff(): boolean {
    if (!this.takeoff) return false;
    const here = this.groundHere(this.stream.standingNumber());
    return here.key !== this.takeoff.key && here.feetH >= this.takeoff.feetH + DOUBLE_JUMP.minRise;
  }

  // ---- The store ----

  private treatTotal(): number {
    return this.practice ? this.playtestTreats : treatBalance();
  }

  // The stall opens and SHOP shows while the pet stands on a store platform.
  private updateStore(): void {
    const n = this.stream.storeUnderPet();
    this.stream.setOpenStore(n);
    this.shopButton.setVisible(n !== null && !!currentWorld().store);
    if (this.shopButton.visible) this.offerTip('shop', this.shopButton.x, this.shopButton.y - this.shopButton.displayHeight / 2);
  }

  private toggleStore(): void {
    if (this.storePanel) this.closeStore();
    else this.openStore();
  }

  private openStore(): void {
    const store = currentWorld().store;
    if (this.storePanel || !store || this.editing || this.run.state.status !== 'running' || this.stream.storeUnderPet() === null) return;
    this.physics.pause();
    this.shopButton.setVisible(false);
    // A pet without an ultimate isn't offered its charge.
    const items = store.items.filter((item) => item.id !== 'ultimate' || this.ultimateRun);
    this.storePanel = new StorePanel(this, this.itemArt, store.title, items, DOUBLE_JUMP.chargesPerJump, this.pet.ultimate?.id ?? null, {
      balances: () => this.storeBalances(),
      buy: (item) => this.buy(item),
      close: () => this.closeStore(),
    });
    this.storePanel.layout(this.scale.width, this.scale.height);
  }

  private closeStore(): void {
    if (!this.storePanel) return;
    this.storePanel.destroy();
    this.storePanel = undefined;
    // A press still held from closing can't jump or use the skill.
    this.resumeGuardUntil = this.time.now + RUN.storeResumeGuardMs;
    this.physics.resume();
  }

  private storeBalances(): StoreBalances {
    return { bought: this.storeBought, treats: this.treatTotal(), mana: this.mana.value, manaMax: this.mana.max, charges: this.charges.charges, chargesMax: this.charges.maxCharges(this.doubleJumpRules()), chargesPerJump: this.charges.chargesPerJump, ultimateCharge: this.ultimate.charge, ultimateRoom: this.ultimateRun ? this.ultimate.room : 0 };
  }

  // Buy one item: the treats are taken once, the restore never goes past capacity.
  private buy(item: StoreItem): void {
    const before = this.storeBalances();
    const after = buyItem(item, before);
    if (!after) return;
    if (this.practice) this.playtestTreats -= item.price;
    else if (spendTreats(item.price) === null) return;
    else {
      this.treatsSpentThisRun += item.price;
      treatStats.spent(item.price);
      this.updateWalletClimb();
    }
    this.storeBought = after.bought;
    this.mana.restore(after.mana - before.mana);
    this.charges.restore(after.charges - before.charges, this.doubleJumpRules());
    if (this.ultimate.add((after.ultimateCharge ?? 0) - (before.ultimateCharge ?? 0))) this.ultimateReadyPop();
    this.abilityHud.setTreats(this.treatTotal());
    this.abilityHud.setMana(this.mana.value);
    this.abilityHud.setDoubleJumps(this.charges.jumps, this.charges.progress);
  }

  private addShopButton(): Phaser.GameObjects.Text {
    const size = 40;
    return this.add
      .text(0, 0, RUN.copy.shopButton, {
        fontFamily: OPENING.text.fontFamily,
        fontStyle: 'bold',
        fontSize: `${size}px`,
        color: '#ffffff',
        stroke: OPENING.text.promptStroke,
        strokeThickness: 6,
        backgroundColor: 'rgba(63, 122, 90, 0.92)',
        padding: { x: 44, y: 16 },
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(115)
      .setVisible(false)
      .setInteractive({ useHandCursor: true })
      .on(Phaser.Input.Events.POINTER_DOWN, () => this.openStore());
  }

  // The double-jump rules: one cap for the whole run (owner, 2026-10-23).
  private doubleJumpRules(): DoubleJumpRules {
    return { capacity: DOUBLE_JUMP.capacity, reward: DOUBLE_JUMP.reward };
  }

  // Draw the treats near the view and collect those the pet touches: each adds to the
  // saved balance at once (not in a World Generator test-play).
  private updateTreats(now: number, view: Phaser.Geom.Rectangle): void {
    this.treats.update(BASE_Y - view.bottom, BASE_Y - view.y, now);
    if (this.editing) return;
    for (const at of this.treats.collect(this.pet)) {
      playSound(this, 'treat');
      this.gainTreats(1);
      this.offerTip('treat', this.scale.width / 2, this.hudTop + 56);
      if (this.skillFx.has('floatingCollide')) this.skillFx.playOnce('floatingCollide', at.x, at.y, { depth: EFFECT_DEPTH.collide });
      this.abilityHud.pop(at.x, at.y - 30, RUN.copy.treatPlus, '#ffd34d', false);
    }
  }

  // Treats earned this run (picked up, or from the combo): saved at once, or counted
  // on the test-play copy.
  private gainTreats(count: number): void {
    this.treatsThisRun += count;
    if (this.practice) this.playtestTreats += count;
    else {
      addTreats(count);
      treatStats.earned(count);
      this.updateWalletClimb();
    }
    this.abilityHud.setTreats(this.treatTotal());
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
    // The first platform whose floor number reaches the record (walls count too).
    for (let n = Math.max(1, best - this.stream.allTrunks.length); n <= best; n++) {
      const h = this.stream.heightOf(n);
      if (h === undefined) return;
      if (this.floorScore(n) < best) continue;
      this.run.hud.addBestLine(BASE_Y - h);
      this.bestLineDrawn = true;
      return;
    }
  }

  // The floor number shown and recorded for platform n (state/runState.ts floorNumber).
  private floorScore(n: number): number {
    // The stream's trunks: the endless part's walls count too.
    return floorNumber(n, this.stream.heightOf(n) ?? 0, this.stream.allTrunks);
  }

  // The run timer at the top, redrawn when its tenths change.
  private updateTimer(ms: number): void {
    this.runTimeMs = ms;
    const tenths = Math.floor(ms / 100);
    if (tenths === this.shownTenths) return;
    this.shownTenths = tenths;
    this.run.hud.setTime(ms);
  }

  // The jump trail's look this frame: in the air (not on a wall) during a combo, shaded
  // by the stage (bigger puffs mixed in from mid, more at max); on a momentum jump
  // without one, the plain dust; otherwise none.
  private trailLook(): TrailLook | null {
    const pet = this.pet;
    if (pet.grounded || pet.holdingWall) return null;
    if (this.combo.floors >= RUN.combo.showFrom) return TRAIL_LOOKS[comboStage(this.combo.floors, COMBO_FEEDBACK.stageFrom)];
    return pet.inMomentumJump ? TRAIL_LOOKS.momentum : null;
  }

  // The combo widget: the floors and window while one is going, a flash when it ends.
  // Every RUN.combo.treatEvery floors in one combo earns RUN.combo.treats treats.
  // `bounce`: the gain came from a wall bounce, in the air (a "+n" but no landing impact).
  private showCombo(event: ReturnType<FloorCombo['update']>, bounce = false): void {
    if (event?.type === 'end') {
      // The end of a run has its own music instead.
      if (event.floors >= RUN.combo.showFrom && this.run.state.status === 'running') playSound(this, 'comboEnd');
      this.heardAura = 'none';
      this.comboFloorsShown = 0;
      this.skipChain.reset();
      return this.run.hud.endCombo(event.floors);
    }
    const stage = comboStage(this.combo.floors, COMBO_FEEDBACK.stageFrom);
    const rise = auraRise(this.heardAura, stage);
    if (rise) {
      playSound(this, rise === 'min' ? 'auraMin' : rise === 'mid' ? 'auraMid' : 'auraMax');
      this.npcs.petMoment('momentum');
    }
    this.heardAura = stage;
    this.run.hud.setCombo(this.combo.floors, this.combo.windowLeft, stage);
    if (stage !== 'none') {
      const at = this.run.hud.comboAnchor;
      this.offerTip('combo', at.x - 60, at.y + 30);
    }
    if (event?.type === 'extend') {
      // "+n" floats up from the pet: the floors this landing added to the combo.
      const gained = event.floors - this.comboFloorsShown;
      this.comboFloorsShown = event.floors;
      if (gained > 0 && event.floors >= RUN.combo.showFrom) playSound(this, 'comboTick', comboTickRate(event.floors, AUDIO.comboTick));
      // A skip of 2+ floors gets the big prompt instead (landingImpact).
      if (event.floors >= RUN.combo.showFrom && (gained === 1 || (bounce && gained > 0))) {
        this.abilityHud.pop(this.pet.body.center.x, this.pet.body.top - 16, RUN.copy.comboGain(gained), COMBO_FEEDBACK.counter.colors[stage], false, COMBO_FEEDBACK.counter.floatSize);
      }
      if (gained > 0 && !bounce) this.landingImpact(gained);
    }
    if (event?.type === 'extend' && event.rewards > 0) {
      const count = event.rewards * RUN.combo.treats;
      this.gainTreats(count);
      const at = this.run.hud.comboAnchor;
      this.abilityHud.pop(at.x, at.y, RUN.copy.comboTreats(count), '#ffd34d', true);
    }
  }

  // A combo landing's impact (owner, 2026-10-24; LANDING_IMPACT): dust bursting up along
  // the platform, a squash of the pet, a shake of the world and, for a skip, "+n FLOORS!",
  // by the floors it gained (tiers 1, 2, 3, 4+, a little more per floor past 4); from +2
  // the flight path lights up with dust, from +3 with flames, and +5 brings lightning.
  private landingImpact(floors: number): void {
    const tier = impactFor(floors);
    const b = this.pet.body;
    const n = this.stream.standingNumber();
    const surface = (n !== null && this.stream.liveStandable(n)) || { left: b.left - 40, right: b.right + 40, top: b.bottom };
    if (tier.prompt > 0) playSound(this, floors >= SKIP_FX.lightningFrom ? 'skipLightning' : 'skipFloors');
    this.impact.burst(this.time.now, surface, b.center.x, b.top, floors);
    this.skipFx.land(this.time.now, floors, b.center.x, b.bottom, surface, this.cameras.main.worldView.top);
    this.pet.squashOnLanding(tier.squash, LANDING_IMPACT.squashMs);
    if (setting('shake')) this.cameraController.kick(tier.shakePx, tier.shakeMs);
    // Skip chains (SKIP_CHAIN): the ultimate's random skips don't count, and break a chain.
    if (this.ultimate.active) this.skipChain.reset();
    else {
      const chained = this.skipChain.landing(++this.skipLandings, floors);
      if (chained) {
        this.skipChainBanner.show(chained, this.skipChain.streak);
        this.npcs.petMoment(chained.id === 'momentum-burst' || chained.id === 'power-surge' ? 'momentum' : 'reward');
      }
    }
    // Skip rewards (owner, 2026-10-24): a treat from +4, mana from +5. They pop beside the
    // pet, clear of the "+n FLOORS!" prompt above it.
    const reward = skipRewards(floors, SKIP_REWARDS);
    if (this.ultimate.landing(floors)) this.ultimateReadyPop();
    const added = reward.mana > 0 ? this.mana.restore(reward.mana) : 0;
    if (added > 0) {
      playSound(this, 'mana');
      this.abilityHud.setMana(this.mana.value);
      this.abilityHud.pop(b.center.x - 80, b.top + 10, RUN.copy.manaGained(added), '#9fd0ff', false);
    }
    if (reward.treats > 0) {
      this.gainTreats(reward.treats);
      this.abilityHud.pop(b.center.x + 80, b.top + 10, RUN.copy.comboTreats(reward.treats), '#ffd34d', false);
    }
  }

  private get cheats(): ClimbSceneData['cheats'] {
    if (this.data_.trial?.test) return { ultimate: false, mana: true, doubleJumps: true, noCollapse: true };
    return this.data_.playtest ? this.data_.cheats : undefined;
  }

  // World Generator test-play helpers: keep mana full, double jumps at the cap, and the
  // ultimate ready whenever it is charging (its dizzy spell still follows each one).
  private applyCheats(): void {
    const cheats = this.cheats;
    if (!cheats) return;
    if (cheats.mana && this.mana.value < this.mana.max) {
      this.mana.restore(this.mana.max - this.mana.value);
      this.abilityHud.setMana(this.mana.value);
    }
    if (cheats.doubleJumps) {
      const max = this.charges.maxCharges(this.doubleJumpRules());
      if (this.charges.charges < max) {
        this.charges.restore(max - this.charges.charges, this.doubleJumpRules());
        this.abilityHud.setDoubleJumps(this.charges.jumps, this.charges.progress);
      }
    }
    if (cheats.ultimate && this.ultimateRun && this.ultimate.add(this.ultimate.room)) this.ultimateReadyPop();
  }

  // ULTIMATE READY! over the ultimate button, towards the screen's middle.
  private ultimateReadyPop(): void {
    const at = this.touch.rectOf('ultimate');
    if (at) this.abilityHud.pop(Phaser.Math.Clamp(at.centerX, 200, this.scale.width - 200), at.y - 30, RUN.copy.ultimate.ready, '#ffd34d', true);
  }

  private startUltimate(): void {
    const b = this.pet.body;
    const id = this.pet.ultimate?.id ?? '';
    this.abilityHud.pop(b.center.x, b.top - 40, RUN.copy.ultimate.start[id] ?? '', '#bff0ff', false, 56);
    if (this.runStartedAt === null) this.runStartedAt = this.time.now;
    this.ultimateRun?.start();
    this.npcs.petMoment('ultimate');
    this.ultimateTappedAt = this.time.now;
  }

  // What a pet's ultimate may use from the run (pets/ultimate.ts).
  private ultimateHost(): UltimateHost {
    return {
      scene: this,
      pet: this.pet,
      content: petContent(this.pet.petId),
      skipTarget: () => this.skipTarget(),
      dashOnto: (target) => this.dashOnto(target),
      setFastFollow: (on) => this.cameraController.setFastFollow(on),
    };
  }

  // The platform a dash or a boost aims at: the next one above the floor the pet stands
  // on or is flying over, or by a random chance 2, 3 or 4 floors up (ULTIMATE.skipWeights;
  // a smaller skip when the one picked isn't built yet). null: nothing above yet.
  private skipTarget(): SkipTarget | null {
    const base = this.floorBelowFeet();
    let target: SkipTarget | null = null;
    for (let skip = pickSkip(ULTIMATE.skipWeights, Math.random()); !target && skip >= 1; skip--) target = this.stream.dashTarget(base + skip - 1);
    return target;
  }

  // The highest floor at or below the pet's feet, from the one last stood on up (in the
  // air after a boost, the pet may be above floors it never stood on).
  private floorBelowFeet(): number {
    const feetH = BASE_Y - this.pet.body.bottom;
    const list = this.stream.platforms;
    let n = this.standing;
    while (n < list.length && list[n].h <= feetH + 4) n++;
    return n;
  }

  // Straight onto a platform, standing (Choco's wind dash). It counts as a combo landing
  // that gained those floors, impact, trail and rewards included.
  private dashOnto(target: SkipTarget): void {
    const b = this.pet.body;
    const fromFeet = { x: b.center.x, y: b.bottom };
    const x = Phaser.Math.Clamp(b.center.x, target.left + b.width / 2, target.right - b.width / 2);
    this.pet.dashTo(target.left > target.right - b.width ? (target.left + target.right) / 2 : x, target.top);
    this.skipFx.setPath(fromFeet, { x: b.center.x, y: b.bottom });
    const before = this.lastGroundFloor;
    this.standing = target.n;
    this.lastGround = this.groundHere(target.n);
    this.lastGroundFloor = target.n;
    this.takeoff = null;
    this.showCombo(this.combo.land(target.n, before));
  }

  // The ultimate's clock (paused with the run, like everything after the early return),
  // the exhaustion it leaves, its look, the dizzy stars and the ultimate button.
  private updateUltimate(now: number, delta: number): void {
    const change = this.ultimate.update(delta);
    const b = this.pet.body;
    if (change === 'exhausted') {
      playSound(this, 'dizzy');
      this.npcs.petMoment('ultimateAfter');
      this.ultimateRun?.end();
      this.pet.setWeakness(this.ultimate.moveScale, this.ultimate.jumpScale);
      this.abilityHud.pop(b.center.x, b.top - 60, RUN.copy.ultimate.exhausted, '#ffd34d', false);
    } else if (change === 'recovered') this.pet.setWeakness(1, 1);
    const phase = this.ultimate.phase;
    this.ultimateRun?.update(now, delta, phase);
    this.dizzy.update(now, b.center.x, b.top, phase === 'exhausted', this.ultimate.fraction);
    this.touch.setUltimateState({ phase, fraction: this.ultimate.fraction });
    this.touch.setTapPrompt(phase === 'active' && !this.pet.stunned && now - this.ultimateTappedAt >= ULTIMATE_TAP_PROMPT.idleMs);
  }

  // The atlas floats over the last platform of an atlas climb, bobbing (owner,
  // 2026-10-26: its first pose).
  private placeAtlas(): void {
    this.atlasSprite = null;
    const top = this.climb.platforms[this.climb.platforms.length - 1];
    const art = this.atlasArt;
    // Not while building (owner, 2026-12-12): the last floor is the atlas in TRY IT and real runs.
    if (this.mode !== 'atlas' || !art || !top || this.data_.trial?.test) return;
    const a = RUN.atlas;
    const y = BASE_Y - top.h - a.hoverPx;
    this.atlasSprite = this.add
      .image(centerOf(top), y, art.key, art.frames[(currentWorld().atlas?.display ?? 1) - 1])
      .setScale(a.displayHeight / art.height)
      .setDepth(4.7);
    this.tweens.add({ targets: this.atlasSprite, y: y - a.bobPx, duration: a.bobMs / 2, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }

  // The pet reached the atlas (owner, 2026-10-26): the run stops, the pet celebrates,
  // the book flies to it, then "You obtained … Atlas!" with OPEN and CLOSE. Endless opens
  // for the world (saved; not in a test-play).
  private findAtlas(): void {
    const { state } = this.run;
    if (state.status !== 'running') return;
    this.atlasFound = true;
    holdBanner(null);
    playSting(this, 'celebration');
    state.end();
    this.npcs.hush();
    this.physics.world.pause();
    this.menu.setButtonVisible(false);
    this.updateTimer(this.runStartedAt === null ? 0 : this.time.now - this.runStartedAt);
    this.showCombo(this.combo.end());
    // The time just beaten, if any: it gets its own celebration.
    let beaten: number | null = null;
    if (this.data_.custom) {
      beaten = noteAtlasTime(this.data_.custom.boardWorldId, this.runTimeMs);
      reportRun(this.data_.custom.boardWorldId, 'Atlas', this.runTimeMs, undefined, this.treatSnapshot());
    } else if (!this.practice) {
      markAtlasFound(currentWorld().id);
      beaten = noteAtlasTime(currentWorld().id, this.runTimeMs);
      reportRun(currentWorld().id, 'Atlas', this.runTimeMs, undefined, this.treatSnapshot());
      // Reached the top myself: my own request for help is no longer needed.
      if (!this.data_.help && atlasFails(currentWorld().id) >= HELP.failsNeeded) void closeMyHelp();
      if (this.data_.help) {
        // Kept until the server has it; the home screen sends it again if this fails.
        setHelpClaim({ ...this.data_.help, done: true });
        this.helpDone = null;
        void completeHelp(this.data_.help.seekerId).then((result) => {
          if (!result.ok) return;
          this.helpDone = result.value;
          setHelpClaim(null);
        });
      }
    }
    this.pet.celebrate();
    const b = this.pet.body;
    if (this.atlasSprite) {
      this.tweens.killTweensOf(this.atlasSprite);
      this.tweens.add({ targets: this.atlasSprite, x: b.center.x, y: b.top - RUN.atlas.pickupPx, duration: 500, ease: 'Back.Out' });
    }
    const trial = this.data_.trial;
    if (trial?.layout) new ClimbDrafts().markCleared(trial.draftId, trial.layout);
    // A custom climb (or its test-play) has no atlas book: back to the Custom Challenge screen.
    const custom = !!(this.data_.custom || this.data_.trial);
    const leave = () => this.scene.start(SCENE_KEYS.customClimbs, this.customReturn(true));
    // A maker's test-play stays short.
    if (this.data_.trial) this.time.delayedCall(RUN.atlas.celebrateMs, leave);
    else
      this.time.delayedCall(RUN.atlas.triumph.afterMs, () =>
        this.startTriumph(custom, beaten, () => {
          if (custom) return leave();
          if (this.data_.help) return void this.scene.start(SCENE_KEYS.worldSelect, { helped: this.data_.help.name, done: this.helpDone, score: this.score(true) });
          this.showFoundPanel();
          this.triumph?.destroy();
          this.triumph = undefined;
        }),
      );
  }

  // A helper's run has a limit (owner, 2026-12-11: they might idle). Each run claims again, so
  // the server's hold starts with it.
  private timeHelpRun(help: { seekerId: string; name: string }): void {
    const leave = (helpEnded: 'time' | 'lost') => {
      if (this.scene.isActive() || this.scene.isPaused()) this.scene.start(SCENE_KEYS.worldSelect, { helpEnded });
    };
    const stop = startHelpTimer(help.name, () => this.atlasFound, () => leave('time'));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, stop);
    void claimHelp(help.seekerId).then((result) => {
      if (!result.ok && (result.failure.kind === 'conflict' || result.failure.kind === 'notFound')) leave('lost');
    });
  }

  // The celebration before the found card (ui/atlasTriumph.ts).
  private startTriumph(custom: boolean, beaten: number | null, done: () => void): void {
    const camera = this.cameras.main;
    const b = this.pet.body;
    const art = custom ? null : this.atlasArt;
    this.atlasSprite?.setVisible(false);
    if (beaten !== null) {
      this.triumph = new TimeTriumph(
        this,
        { treat: this.itemArt.treat, before: formatRunTime(beaten), time: formatRunTime(this.runTimeMs), faster: RUN.copy.atlas.faster((Math.max(100, beaten - this.runTimeMs) / 1000).toFixed(1)), title: RUN.copy.atlas.beaten },
        done,
      );
      return;
    }
    this.triumph = new AtlasTriumph(
      this,
      {
        from: { x: (b.center.x - camera.worldView.x) * camera.zoom, y: (b.top - camera.worldView.y) * camera.zoom },
        book: art ? { art, frame: (currentWorld().atlas?.display ?? 1) - 1 } : null,
        treat: this.itemArt.treat,
        floors: this.run.state.platform,
        time: formatRunTime(this.runTimeMs),
        title: custom ? RUN.copy.atlas.cleared : RUN.copy.atlas.triumph,
      },
      done,
    );
  }

  // The found card: the whole moment the first time (owner, 2026-10-31), settled when it
  // comes back after the book.
  private showFoundPanel(celebrate = true): void {
    this.foundPanel?.destroy();
    const score = !this.practice && shareEnabled ? this.score(true) : null;
    this.foundPanel = new AtlasFoundPanel(this, currentWorld(), this.atlasArt, { pet: this.pet.petId, treat: this.itemArt.treat, celebrate, share: score && RATING.score.button(score.floors, score.time) }, {
      share: () => void (score && shareScore(score)),
      open: () => {
        this.foundPanel?.destroy();
        this.foundPanel = undefined;
        this.openAtlasBook(() => this.showFoundPanel(false));
      },
      close: () => this.leaveAtlasRun(),
    });
    this.layout();
  }

  private openAtlasBook(closed: () => void): void {
    this.atlasBook = new AtlasBook(this, currentWorld(), this.atlasArt ?? prepareAtlasArt(this), () => {
      this.atlasBook = undefined;
      closed();
    }, this.pet.ultimate?.id ?? null);
    this.layout();
  }

  // After the atlas: back to world selection, where endless is now open (a test-play
  // starts again). A real find there may ask for Google Play's rating card (§2 "Rating and sharing").
  private leaveAtlasRun(): void {
    this.foundPanel?.destroy();
    this.foundPanel = undefined;
    if (this.data_.playtest) return this.restartRun();
    this.scene.start(SCENE_KEYS.worldSelect, { askRating: !this.practice });
  }

  private endRun(): void {
    const { state } = this.run;
    if (state.status !== 'running') return;
    state.end();
    this.npcs.hush();
    this.physics.world.pause();
    this.menu.setButtonVisible(false);
    this.updateTimer(this.runStartedAt === null ? 0 : this.time.now - this.runStartedAt);
    this.showCombo(this.combo.end());
    // A new best only where records are kept (endless runs, not practice).
    const keepsRecords = !this.practice && this.mode === 'endless';
    // Fails of the player's own atlas climb open ASK FOR HELP.
    if (!this.practice && this.mode === 'atlas' && !this.data_.custom && !this.data_.help && !hasAtlas(currentWorld().id)) noteAtlasFail(currentWorld().id);
    playSting(this, keepsRecords && state.isNewBest ? 'celebration' : 'gameOver');
    const { run } = this.saveRunRecords();
    this.reportEndlessRun();
    noteRunEnded();
    const showCard = () => {
      // The game-over screen (owner, 2026-10-27; ui/GameOverPanel.ts): this run's floor and
      // time; a new best where records are kept.
      const score = keepsRecords && shareEnabled && state.platform > 0 ? this.score(false) : null;
      this.gameOver = new GameOverPanel(this, {
        share: score ? RATING.score.button(score.floors, score.time) : undefined,
        platform: state.platform,
        timeMs: run.timeMs,
        previousBest: keepsRecords ? state.bestAtStart : null,
        newBest: keepsRecords && state.isNewBest,
        pet: this.pet.petId,
        treat: this.itemArt.treat,
        // A custom climb's is its version's own board (Phase 4, 2026-11-14).
        boards: !!this.data_.trial || (!this.practice && onlineEnabled()),
        boardsLabel: this.data_.trial ? RUN.copy.menu.actions.builder : undefined,
      });
      // ONE MORE STEP! (or Space/Enter) starts a new run (a new best's stamp is seen first).
      this.time.delayedCall(this.gameOver.readyInMs, () => {
        let pressed = false;
        const retry = () => {
          if (pressed || this.boardsPanel) return;
          pressed = true;
          this.restartRun();
        };
        this.gameOver?.enable({ again: retry, share: () => void (score && shareScore(score)), boards: () => (this.data_.trial ? void this.scene.start(SCENE_KEYS.customClimbs, this.customReturn(false)) : this.openBoards()) });
        this.input.keyboard?.on('keydown-SPACE', retry);
        this.input.keyboard?.on('keydown-ENTER', retry);
      });
    };
    this.time.delayedCall(RUN.endScreenDelayMs, () => {
      // Sometimes a video first, as the run ends and never on a tap (ads/ads.ts; owner, 2026-12-11).
      if (!runEndVideoReady(keepsRecords && state.isNewBest)) return showCard();
      let shown = false;
      const after = () => {
        // The run may have been left while the video played (a helper's time limit).
        if (shown || this.run.state !== state || !(this.scene.isActive() || this.scene.isPaused())) return;
        shown = true;
        showCard();
      };
      void showVideo(this.game).then(after);
      // If it never reports its end, a tap still goes on.
      this.time.delayedCall(ADS.videoFallbackTapMs, () => this.input.once(Phaser.Input.Events.POINTER_DOWN, after));
    });
  }

  // The leaderboard of the climb type just played, over the game-over screen.
  private openBoards(): void {
    if (this.boardsPanel) return;
    const world = currentWorld();
    const custom = this.data_.custom;
    const closed = () => (this.boardsPanel = undefined);
    if (custom) {
      this.boardsPanel = new LeaderboardPanel(custom.boardWorldId, custom.name ?? world.name, closed, 'Atlas', true);
      return;
    }
    this.boardsPanel = new LeaderboardPanel(world.id, world.name, closed, this.mode === 'endless' ? 'Endless' : 'Atlas', true);
  }

  // The run's best floor, best combo and time, saved for the world (once; a test-play
  // or the random run compares but saves nothing). Used at game over and when the run
  // is left from the menu (owner, 2026-10-24: leaving keeps the records, like a game
  // over).
  private saveRunRecords(): { run: { combo: number; timeMs: number }; before: { combo: number; timeMs: number }; after: { combo: number; timeMs: number } } {
    const world = currentWorld().id;
    const run = { combo: this.combo.best, timeMs: Math.floor(this.runTimeMs) };
    // Records are the endless climbs' (TEMPORARY): an atlas run saves none.
    const save = !this.practice && !this.recordsSaved && this.mode === 'endless';
    this.recordsSaved = true;
    if (save && this.run.state.isNewBest) saveBestPlatform(world, this.run.state.platform, GAME.startWorld);
    const before = this.practice ? { combo: 0, timeMs: 0 } : loadRunRecord(world);
    const after = save ? recordRun(world, run) : this.practice ? run : before;
    return { run, before, after };
  }

  // An endless run submits when it ends, by a fall or by leaving from the menu (owner,
  // 2026-11-02); an atlas run only on reaching the atlas; test-plays and the random run never.
  private reportEndlessRun(): void {
    if (this.practice || this.mode !== 'endless' || this.runReported) return;
    this.runReported = true;
    reportRun(currentWorld().id, 'Endless', this.runTimeMs, this.run.state.platform, this.treatSnapshot());
  }

  // The wallet event's counts so far (totals), with the highest floor stood on.
  private updateWalletClimb(): void {
    walletClimbUpdate(this.walletEventId, { earned: this.treatsThisRun, spent: this.treatsSpentThisRun, floor: this.run?.state.platform ?? 0 });
  }

  // The treat counts sent with a run (custom climbs' Phase 0, owner, 2026-11-12).
  private treatSnapshot(): TreatSnapshot {
    return treatStats.snapshot(this.treatsThisRun, this.treatsSpentThisRun, treatBalance());
  }

  // The menu (owner, 2026-10-24): opening it freezes the run and its timer.
  private toggleMenu(): void {
    // The book covers the screen and comes back to the menu itself: no menu behind it.
    if (this.atlasBook) return;
    if (this.menu.isOpen) this.closeMenu();
    else this.openMenu();
  }

  private openMenu(): void {
    if (this.menu.isOpen || this.storePanel || this.editing || this.notesOpen || this.run.state.status !== 'running') return;
    this.physics.pause();
    this.menuPausedAt = this.time.now;
    this.menu.show();
  }

  private closeMenu(): void {
    if (!this.menu.isOpen) return;
    this.menu.hide();
    // The time spent in the menu doesn't count on the run's timer.
    if (this.runStartedAt !== null && this.menuPausedAt !== null) this.runStartedAt += this.time.now - this.menuPausedAt;
    this.menuPausedAt = null;
    // A press still held from closing can't jump or use the skill.
    this.resumeGuardUntil = this.time.now + RUN.storeResumeGuardMs;
    this.physics.resume();
  }

  // Once the timer runs, leaving asks first (not in a test-play: that's for trying things).
  private leavesStartedClimb(action: MenuAction): boolean {
    return action !== 'resume' && action !== 'openAtlas' && this.runStartedAt !== null && !this.data_.playtest && !this.data_.trial;
  }

  private menuAction(action: MenuAction): void {
    if (action === 'resume') return this.closeMenu();
    // The atlas, over the paused run; closing it comes back to the menu.
    if (action === 'openAtlas') {
      this.menu.hide();
      return this.openAtlasBook(() => this.menu.show());
    }
    this.saveRunRecords();
    this.reportEndlessRun();
    if (action === 'restart') return this.restartRun();
    // HOME goes to world selection, not the tap-to-start screen (owner, 2026-11-04).
    if (action === 'changePet') return void this.scene.start(SCENE_KEYS.petSelect);
    if (this.data_.custom || this.data_.trial) return void this.scene.start(SCENE_KEYS.customClimbs, this.customReturn(false));
    this.scene.start(SCENE_KEYS.worldSelect);
  }

  // Back to the Custom Challenge screen: a test-play to its draft in the maker.
  // What a finished climb's SHARE says (owner, 2026-12-11).
  private score(top: boolean): Score {
    return { floors: this.run.state.platform, time: formatRunTime(this.runTimeMs), where: this.data_.custom?.name ?? currentWorld().name, top };
  }

  private customReturn(cleared: boolean): CustomReturn {
    // Left before the top: back into the builder, to change it or try again.
    // A clear from the bottom earns the certificate (owner, 2026-12-12).
    const trial = this.data_.trial;
    if (trial) return { draftId: trial.draftId, build: !cleared, certificate: cleared && trial.layout ? { floors: this.climb.platforms.length, time: formatRunTime(this.runTimeMs) } : undefined };
    const custom = this.data_.custom;
    return cleared && custom ? { cleared, climbId: custom.climbId, name: custom.name, score: this.score(true) } : { cleared };
  }

  private toggleSetting(id: SettingId, on: boolean): GameSettings {
    const settings = setSetting(id, on);
    if (id === 'sound') this.sound.mute = !on;
    // The controls (and the combo, and the counters over the buttons) swap sides at once.
    if (id === 'leftHanded') this.layout();
    return settings;
  }

  // A test-play or the random run: nothing is saved (best, records, treat balance).
  private get practice(): boolean {
    return !!this.data_.playtest || !!this.data_.random || !!this.data_.trial;
  }

  // The random run's notes (owner, 2026-10-23): the Notes button or N pauses the run to
  // write a note; the panel copies the full report (runReport).
  private mountNotes(): void {
    const notes = mountRunNotes(this, {
      open: () => {
        this.notesOpen = true;
        if (this.run.state.status === 'running') this.physics.pause();
        return { floor: this.floorHere(this.pet.grounded ? this.stream.standingNumber() : null), highest: this.run.state.platform, timeMs: this.runTimeMs };
      },
      close: () => {
        this.notesOpen = false;
        this.resumeGuardUntil = this.time.now + RUN.storeResumeGuardMs;
        if (this.run.state.status === 'running') this.physics.resume();
      },
      report: (list) => this.runReport(list),
    });
    this.input.keyboard?.on('keydown-N', () => notes.toggle());
  }

  // The random run's report: its seed and settings, every floor generated so far with
  // its position (and the rise and sideways gap from the floor below, the gate it is),
  // and the notes. JSON, one floor per line.
  private runReport(notes: readonly RunNote[]): string {
    const gates = new Map((this.randomGen?.gates ?? []).map((g) => [g.floor, g.kind]));
    // The floors the run reached, a margin above, and every floor a note names (#n);
    // the rest come back from the seed and settings.
    const named = notes.flatMap((n) => [...n.text.matchAll(/#(\d+)/g)].map((m) => Number(m[1])));
    const upTo = Math.min(this.stream.platforms.length, Math.max(this.run.state.platform + RANDOM_RUN.report.floorsAbove, ...named.map((n) => n + 5)));
    const ps = this.stream.platforms.slice(0, upTo);
    const floors = ps.map((p, i) => {
      const below = i > 0 ? ps[i - 1] : { left: 0, right: LOGICAL_WIDTH, h: 0 };
      const gap = Math.max(0, p.left - below.right, below.left - p.right);
      return JSON.stringify({
        n: i + 1,
        kind: p.kind,
        left: p.left,
        right: p.right,
        width: p.right - p.left,
        h: p.h,
        rise: p.h - below.h,
        gap,
        ...(p.mover ? { mover: p.mover } : {}),
        ...(p.mushroom ? { mushroom: p.mushroom } : {}),
        ...(p.store ? { store: true } : {}),
        ...(gates.has(i + 1) ? { gate: gates.get(i + 1) } : {}),
      });
    });
    const head = {
      report: 'ONE MORE STEP random run',
      date: new Date().toISOString(),
      seed: this.climb.seed,
      world: currentWorld().id,
      pet: this.pet.petId,
      skill: this.pet.petSkill ?? null,
      floor: this.run.state.platform,
      timeMs: Math.round(this.runTimeMs),
      runOver: this.run.state.status === 'over',
      bestCombo: this.combo.best,
      generatedFloors: this.stream.platforms.length,
      floorsInReport: ps.length,
      notes,
      rules: placementRules(),
      gates: (this.randomGen?.gates ?? []).filter((g) => g.floor <= upTo),
      // Wall-bounce trunks among those floors: the straight face's x and which way it
      // faces, and the trunk's bottom and top heights.
      walls: this.climb.walls.filter((w) => ps.length > 0 && w.bottomH <= ps[ps.length - 1].h),
    };
    const json = JSON.stringify(head, null, 2);
    return `${json.slice(0, -2)},\n  "floors": [\n    ${floors.join(',\n    ')}\n  ]\n}\n`;
  }

  private streamOptions() {
    // An atlas climb ends at its atlas: no random floors after it.
    const cloud = this.stormCloud;
    const dangers = {
      looks: { pusher: this.pusherArt, cloud: cloud ? (x: number, y: number, width: number) => cloud.idle(x, y, width) : null, bee: this.bees.available ? (x: number, y: number) => this.bees.idle(x, y) : null },
      actions: {
        storm: (n: number) => this.storm.trigger(n),
        bees: (x: number, y: number) => this.bees.spawnAt(x, y, this.pet.body.center.x, chaserSpeed(this.standing, CHASER)),
      },
    };
    return { showNumbers: !!this.data_.playtest || !!this.data_.random, stall: this.stallArt, dangers, generateEndless: this.mode === 'endless' ? this.endless : undefined };
  }

  // The random run's climb: a playable random climb over the world's plan (tiers,
  // stores), its gates fitted to the selected pet's skill, and treats placed as usual.
  private randomRunClimb(): Climb {
    const world = currentWorld();
    const seed = Math.floor(Math.random() * 1_000_000_000);
    const { climb, generator } = randomClimb(world.id, world.tiers, seed, placementRules(world), placementReach(petContent(getSelectedPet()).skill));
    this.randomGen = generator;
    climb.treats = placeTreats(climb.platforms, 0, climb.platforms.length, TREATS.placement, mulberry32((seed ^ 0x7ea75) >>> 0), reachParamsFromConfig());
    return climb;
  }

  // The endless part (the Peak), by the placement rules: the random run's generator
  // carries on; otherwise a new generator each run with a random seed (the Peak is
  // random each run, Confirmed), its gates fitted to the pet being played and clear of
  // the climb's trunks. Stores come every 200 floors, as in the climb.
  private readonly endless = (context: ClimbPlatform[], count: number): { platforms: ClimbPlatform[]; walls: ClimbWall[]; dangers: ClimbDanger[] } => {
    this.endlessGen ??=
      this.randomGen ??
      new PlatformGenerator(placementRules(), placementReach(petContent(getSelectedPet()).skill), mulberry32(Math.floor(Math.random() * 2 ** 31)), {
        walls: this.climb.walls,
        // Stores carry on at the climb's spacing (a tier's share in an evenly split climb).
        storeEvery: climbStoreEvery(this.climb, this.tiers, PLACEMENT.rules.stores.everyFloors),
        stage: stageAt(this.climb.plan, this.tiers),
      });
    const gen = this.endlessGen;
    const before = gen.walls.length;
    const dangersBefore = gen.dangers.length;
    const platforms = endlessChunk(gen, context, count, this.stream.platforms.length + 1);
    return { platforms, walls: gen.walls.slice(before), dangers: gen.dangers.slice(dangersBefore) };
  };

  // A new run: a fresh random climb (Confirmed), or the same climb and start for a
  // World Generator test-play.
  private restartRun(): void {
    // The random run stays random: a new layout on every retry.
    // A test-play and a custom climb keep their own climb.
    this.scene.restart(this.data_.playtest || this.data_.custom || this.data_.trial ? this.data_ : this.data_.random ? { random: true } : { mode: this.mode, help: this.data_.help });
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
    this.devButtons[0]?.setText(`DEV  new run  ↺   ${label}`);
  }

  private layout(): void {
    const { width, height } = this.scale;
    fitCamera(this);
    this.cameraController.layout(width, height);
    this.backgrounds.layout(width, height);
    const insets = safeAreaInsets(this.scale);
    const leftHanded = setting('leftHanded');
    this.run.hud.setComboSide(leftHanded);
    // The HUD starts under the banner.
    const topInset = insets.top + (adsEnabled ? ADS.bannerRoomPx * this.scale.displayScale.y : 0);
    this.run.hud.layout(width, height, topInset + 16);
    this.hudTop = topInset + 16;
    this.skipChainBanner.layout(width, this.hudTop);
    this.bestBadge?.layout(20, this.run.hud.floorNumberBottom + RUN.bestBadge.belowNumberPx);
    this.tips.layout(width);
    this.warnBubble.layout(width);
    this.menu.layout(width, height, topInset);
    // SHOP: centred just above the control row. The ultimate button sits at the edge on
    // JUMP's side just above SHOP's height, within the thumb's reach (owner, 2026-10-24).
    const shopY = height - insets.bottom - RUN.shopButtonAboveBottom;
    const ultimateCenterY = shopY - this.shopButton.displayHeight / 2 - TOUCH_LAYOUT.ultimateAboveShop - TOUCH_LAYOUT.ultimateSize / 2;
    this.touch.layout(width, height, insets, { leftHanded, ultimateCenterY });
    this.abilityHud.layout(width, { top: topInset + 16, jump: this.touch.rectOf('jump')!, skill: this.touch.rectOf('skill') });
    this.shopButton.setPosition(width / 2, shopY);
    this.storePanel?.layout(width, height);
    this.foundPanel?.layout(width, height);
    this.triumph?.layout(width, height);
    this.atlasBook?.layout(width, height);
    this.gameOver?.layout(width, height);
    // Below the floor counter and its best bubble, so they never cover them (dev server only).
    let y = topInset + 200;
    for (const button of this.devButtons) {
      button.setPosition(16, y);
      y += 60;
    }
    this.readout?.setPosition(16, y + 4);
  }
}
