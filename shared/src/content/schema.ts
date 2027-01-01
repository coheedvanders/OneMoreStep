import type { WorldStages } from '../levels/stages.ts';

// Content files (owner, 2026-10-22): the game's worlds, pets, and opening screens
// are described by JSON under content/, which points at the art in assets/ by path.
// Adding a world or a pet means adding a folder and a JSON file; no code changes.
//
//   content/game.json                      start world, default pet, opening screens
//   content/pets/<id>/pet.json             a playable pet: sheets, frames, animations
//   content/worlds/<id>/world.json         a world: tiers, platform art, effects
//   content/worlds/<id>/climb/climbNN.json its climbs, climb01 … climb10 (written by
//                                          the World Generator; one picked per run)
//
// Asset paths are relative to assets/ (e.g. "pets/boba/boba-idle.png"). This module
// is pure (no Phaser or Vite), so unit tests validate the real files with it.

export type Rect = readonly [x0: number, y0: number, x1: number, y1: number];
export type Range = readonly [min: number, max: number];

// The sounds shared by every world and the music the game plays, by what they're for.
export const SOUND_IDS = ['jump', 'doubleJump', 'landSoft', 'landHeavy', 'step01', 'step02', 'step03', 'wallGrab', 'wallBounce', 'dizzy', 'treat', 'mana', 'ultimateOrb', 'doubleJumpGained', 'comboTick', 'comboEnd', 'auraMin', 'auraMid', 'auraMax', 'skipFloors', 'skipLightning'] as const;
export type SoundId = (typeof SOUND_IDS)[number];
export const GAME_MUSIC_IDS = ['home', 'gameOver', 'celebration'] as const;
export type GameMusicId = (typeof GAME_MUSIC_IDS)[number];

export interface GameContent {
  version: 1;
  startWorld: string;
  defaultPet: string;
  opening: {
    splash: { image: string };
    home: {
      image: string;
      // The title logo: its art fills only part of its canvas, so it is placed by
      // its visible box. Anchors are fractions of the home image.
      logo: { image: string; visibleBox: Rect; topAnchor: Range };
      promptAnchor: Range;
    };
    petSelect: { background: string };
  };
  // Item art shared by every world (assets/item, owner 2026-10-23): the treat's spin
  // sheet (measured frame boxes, 1-based in animations), and two icons cut to their
  // visible boxes.
  items: {
    treat: { image: string; frames: Rect[]; fps: number };
    manaFlask: { image: string; visibleBox: Rect };
    doubleJump: { image: string; visibleBox: Rect };
  };
  profilePictures: Record<string, ProfilePicture>;
  // The combo aura (assets/aura, owner 2026-10-23), optional: three six-pose loop
  // sheets, one per combo stage, with equal frame boxes centred on each pose's ring;
  // `ringHole` is the ring's inner diameter in source px (it sizes the aura to the pet).
  aura?: { ringHole: number } & Record<AuraStageId, AuraSheet>;
  // Sound (owner, 2026-11-03), optional: without a file that moment is silent.
  sounds?: Partial<Record<SoundId, string>>;
  music?: Partial<Record<GameMusicId, string>>;
}

export const AURA_STAGES = ['min', 'mid', 'max'] as const;
export type AuraStageId = (typeof AURA_STAGES)[number];
export interface AuraSheet {
  image: string;
  frames: Rect[];
  fps: number;
}

// 'ground': frames stand on a shared floor line (the sheet's lowest frame bottom).
// 'air': frames are centred where the standing pose's centre would be.
// 'wall': like 'air' vertically; the frame's front edge (art facing right) sits on
//   the body's right edge, so the paws touch the wall face.
export type PetAnchor = 'ground' | 'air' | 'wall';

export interface PetSheet {
  image: string;
  anchor: PetAnchor;
  frames: Rect[];
}

export interface PetLoop {
  sheet: string;
  frames: number[]; // 1-based frame numbers in the sheet
  fps: number;
}

export interface PetFrame {
  sheet: string;
  frame: number;
}

// Animation states the game plays; each pet maps them to its own sheets.
export const PET_STATES = ['idle', 'walk', 'rise', 'apex', 'fall', 'grab', 'wallJump', 'trick'] as const;
export const SINGLE_FRAME_STATES = ['apex', 'fall'] as const;
// Optional loops outside play (owner, 2026-10-26): `celebrate` when the pet finds a
// world's atlas, `select` on the pet-selection screen.
export const PET_EXTRA_STATES = ['celebrate', 'select'] as const;

export interface PetAnimations {
  idle: PetLoop;
  walk: PetLoop;
  rise: PetLoop; // plays once when rising starts, then holds its last frame
  apex: PetFrame;
  fall: PetFrame;
  grab: PetLoop; // plays once on grabbing a wall, then holds
  wallJump: PetLoop; // plays once after a wall bounce
  trick: PetLoop; // plays once during the rise of a momentum jump
  celebrate?: PetLoop; // plays once when the pet finds a world's atlas (2026-10-26)
  select?: PetLoop; // loops on the pet-selection screen (2026-10-26)
}

// A pet's signature skill (owner, 2026-10-22/23), used with the skill button in midair;
// the behaviour is in code (game/src/pets/<id>/skills.ts), shared by any pet that names
// it. A pet without one plays with the shared moves only. Boba's carrot replaced her
// Nitro Pounce (owner, 2026-10-25).
export const PET_SKILLS = ['carrot', 'pawquake'] as const;
export type PetSkill = (typeof PET_SKILLS)[number];

// A pet's ultimate (owner, 2026-10-25; it was fast play, one look for every pet): fired
// with the ultimate button once its meter is full (game/src/pets/<id>/ultimate.ts). A pet
// without one has no ultimate button.
export const PET_ULTIMATES = ['wind', 'rocket'] as const;
export type PetUltimate = (typeof PET_ULTIMATES)[number];

// The carrot skill's art: one image, its visible box, the source y of the walkable top
// (the art's top tilts a little; the game stands it on one flat line) and the walkable
// stretch across.
export interface CarrotArt {
  image: string;
  box: Rect;
  walkableTop: number;
  surfaceX: Range;
}

// The rocket ultimate's art: six equal boxes (pose 1 no flame, 2–6 a growing flame) and
// the source y of the rocket's top and of its nozzle (the same in every pose).
export interface RocketArt {
  image: string;
  frames: Rect[];
  top: number;
  nozzle: number;
}

export interface PetContent {
  parts?: PetParts; // from parts.json beside pet.json, set by the loader
  version: 1;
  id: string;
  name: string;
  description?: string; // for the atlas's Characters page
  order: number; // position on the pet-selection screen
  skill?: PetSkill;
  // Art the skill needs (the carrot), and the ultimate with the art it needs (the rocket).
  skillArt?: CarrotArt;
  // The sound of casting the skill.
  skillSound?: string;
  ultimate?: PetUltimate;
  ultimateArt?: RocketArt;
  // Visual-only size multiplier, so pets read as comparable sizes; never physics.
  sizeScale: number;
  sheets: Record<string, PetSheet>;
  animations: PetAnimations;
}

export interface WorldTier {
  id: string;
  name: string; // shown on the tier banner and the game-over panel
  background: string;
  // Where this tier begins on the background progression (0–1).
  backgroundStart: number;
  // Planned tiers: default platform count and hand-made opening stretch.
  platforms?: number;
  manualIntro?: number;
  // (Generated platforms follow the placement rules, config/placementConfig.ts, the same
  // for every world: owner, 2026-10-23. Tiers no longer carry generator weights.)
  // The last tier is endless: generated during play, never planned.
  endless?: boolean;
  // What may be generated in this stage (owner, 2026-10-27; world.json stage `platforms`
  // and `dangers`). Left out: everything, as before. A list only takes away: the
  // placement rules still decide from which floor each type starts (levels/stageAllow.ts).
  allow?: StageAllow;
}

// The platform types and dangers a stage can list (generated ones only: standard
// floors and stores always come; side anchors are generated since 2026-10-28, owner).
export const STAGE_PLATFORMS = ['moving', 'bouncy', 'temporary', 'wallbounce', 'falling', 'fading', 'side-anchor'] as const;
export type StagePlatform = (typeof STAGE_PLATFORMS)[number];
export const STAGE_DANGERS = ['punisher', 'chaser', 'pusher-blocker'] as const;
export type StageDanger = (typeof STAGE_DANGERS)[number];
// The floor gaps a stage's generated floors may have (owner, 2026-10-28; world.json stage
// `gaps`, levels/placement.ts): `normal`, the backbone, whose alternate floors (#n to #n+2)
// rise a set band; `double-jump` and `skill`, the occasional gaps that need that help; and
// the combinations (owner, the same day, "as new toggles"), occasional gaps of their own
// that need a normal jump with a double jump, with the skill, or with both. Left out: the
// first three (DEFAULT_STAGE_GAPS; the combinations are turned on by hand).
export const STAGE_GAPS = ['normal', 'double-jump', 'skill', 'normal-double-jump', 'normal-skill', 'normal-double-jump-skill'] as const;
export type StageGap = (typeof STAGE_GAPS)[number];
export const DEFAULT_STAGE_GAPS: readonly StageGap[] = ['normal', 'double-jump', 'skill'];
export interface StageAllow {
  platforms?: StagePlatform[];
  dangers?: StageDanger[];
  gaps?: StageGap[];
}

export interface StandardArt {
  image: string;
  bbox: Rect;
  walkableTop: number;
  surfaceX: Range;
}

// A side anchor's art: surfaceX sets its scale and place; solidX is the stretch the pet
// can stand on (owner, 2026-11-02: from the bare end to the leaves' edge at walkable height);
// rootX is the column, just inside the uneven cut end, stretched out past the edge it grows
// from so the branch never looks detached (owner, 2026-11-02).
export interface SideAnchorArt extends StandardArt {
  solidX: Range;
  rootX: number;
}

// The store platform's shop stall (owner, 2026-10-23). The sheet is one long platform
// with six stalls on it, not six self-contained frames, so only the stalls are cut
// out (equal boxes aligned on the stall's body) and drawn on the standard platform
// art. `base` is the source y of the stall's floor (the grass line). `open` plays when
// the pet steps on and holds its last frame; `close` plays when it steps off.
export interface StoreArt {
  image: string;
  frames: Rect[];
  base: number;
  open: number[];
  close: number[];
  fps: number;
}

// A store's title and what it sells; item ids are the purchases the game knows.
export const STORE_ITEMS = ['mana', 'doubleJump', 'ultimate'] as const;
export type StoreItemId = (typeof STORE_ITEMS)[number];
export interface StoreContent {
  title: string;
  items: { id: StoreItemId; price: number; amount: number; limit?: number }[];
}

// The wall pusher (owner, 2026-10-24; high-floor progression, phase D): the arm's
// visible box (the art faces right: its insertion end on the left, the bumper head on
// the right) and, optionally, the wall base it slides out of. Without a base the game
// draws a stand-in (ASSET_INVENTORY discrepancy 19).
export interface PusherArt {
  arm: { image: string; box: Rect };
  base?: { image: string; box: Rect };
}

// The chaser (owner, 2026-10-26): a bee that flies at the pet in the floor ranges a
// climb sets; equal boxes around each pose of its flying loop.
export interface ChaserArt {
  image: string;
  frames: Rect[];
  fps: number;
}

// The world's atlas (owner, 2026-10-26), the book found at the top of an atlas climb:
// its poses (closed → open), the ones its opening plays (`open`, played backwards to
// close) and the pose shown floating at the top (`display`). `story` (owner, 2026-10-27):
// the web address of the world's manga story, opened by the atlas's Story button.
export interface AtlasArt {
  image: string;
  frames: Rect[];
  open: number[];
  display: number;
  fps: number;
  story?: string;
}

// A name and a description for the atlas's pages (owner, 2026-10-26).
export interface Info {
  name: string;
  description: string;
}

// The atlas's pages: what the world's platforms, interactive ambients, dangers and
// store items are called and how they are described (world.json entries' `name` and
// `description`).
export interface WorldInfo {
  platforms: Record<string, Info>;
  ambients: Record<string, Info>;
  dangers: Record<string, Info>;
  store: Record<string, Info>;
}

// The storm cloud (owner, 2026-10-24; high-floor progression, phase C): equal boxes
// around each pose, sharing a top and bottom so the cloud never shifts between poses.
// `charge` loops while it warns; `strike` plays once when it strikes.
export interface StormArt {
  image: string;
  frames: Rect[];
  charge: number[];
  strike: number[];
  fps: number;
}

export interface BouncyArt {
  image: string;
  frames: Rect[];
  base: number;
  collisionTop: number;
  bodyWidthOfCap: number;
}

export interface TemporaryArt {
  image: string;
  frames: Rect[];
  restTop: number;
  collisionTop: number;
  surface: Range; // walkable part of the resting frame, as fractions of its width
  collisionDepth: number;
}

export interface WallArt {
  image: string;
  bbox: Rect;
  straightEdgeX: number;
  backEdgeX: number;
  topSurfaceY: number;
  // The heights generated trunks take, least and most, px (owner, 2026-10-28; the world
  // editor's Generated size). Left out: PLACEMENT.rules.gates.wall.height.
  generatedHeight?: [number, number];
}

// Effect roles the game plays; a world gives each its sheet (any may be missing).
export const EFFECT_ROLES = ['falling', 'fallingCollide', 'floating', 'floatingCollide', 'landing', 'landingMultiplier', 'walking', 'running'] as const;
export type EffectRole = (typeof EFFECT_ROLES)[number];

export interface EffectSheetContent {
  image: string;
  frames: Rect[];
  // 'center' (drifting objects), 'bottom' (dust at the feet), 'bottomRight' (a
  // right-facing plume with its origin at the feet).
  anchor: 'center' | 'bottom' | 'bottomRight';
  loop: boolean;
  displayScale: number; // on-screen game px per source px
  fps: number;
  fadeOutMs: number; // after the last pose
  alpha: number;
}

export interface WorldContent {
  version: 1;
  id: string;
  name: string;
  // Position on the world-selection screen and in the unlock order (the first is
  // always open; content/game.json startWorld must be it).
  order: number;
  // The platform to reach in the previous world to open this one; by default the
  // first platform of that world's endless tier (worldOrder.ts).
  unlockPlatform?: number;
  // Visual sub-stages about every 100 floors, inside the tiers (owner, 2026-10-24): the
  // platform and background tints and how they blend (levels/stages.ts). Optional.
  stages?: WorldStages;
  tiers: WorldTier[];
  platforms: {
    standard: StandardArt;
    moving: StandardArt;
    bouncy: BouncyArt;
    temporary: TemporaryArt;
    wallbounce: WallArt;
    store?: StoreArt;
    // The side anchor (owner, 2026-10-26): a branch growing from the left or right edge
    // of the screen; the art's bare end (bbox left) touches the edge, mirrored on the right.
    sideAnchor?: SideAnchorArt;
  };
  effects: Partial<Record<EffectRole, EffectSheetContent>>;
  // The storm cloud's art. Without it the world has no storm cloud.
  storm?: StormArt;
  // The wall pusher's art. Without it the world has no wall pushers.
  pusher?: PusherArt;
  // The world's shop (store platforms). Without it the world places no stores.
  store?: StoreContent;
  // The NPCs placed at random on this world's climbs (owner, 2026-11-03), by their folder in assets/npc.
  npcs?: string[];
  // Since 2026-10-26 (world.json version 2): a description, the chaser bees, the atlas
  // and the names and descriptions its pages show.
  description?: string;
  chaser?: ChaserArt;
  atlas?: AtlasArt;
  info?: WorldInfo;
  // The music during a climb (owner, 2026-11-03), optional.
  music?: { climb?: string };
}

// A player's picture (owner, 2026-11-04): a square of existing art on a background colour,
// named by the API's profilePictureRef. The names are this map's own: exact and
// case-sensitive, nothing to do with the pets list. TEMPORARY values, until the owner's asset.
// A file in assets/profile-pictures/, listed under its own name (owner, 2026-11-04).
export const PROFILE_PICTURES_FOLDER = 'profile-pictures/';
export interface ProfilePicture {
  image: string;
}

// The part of the image to draw: the largest centred square.
export function pictureCrop(width: number, height: number): Rect {
  const side = Math.min(width, height);
  const x = Math.floor((width - side) / 2);
  const y = Math.floor((height - side) / 2);
  return [x, y, x + side, y + side];
}

// The name's picture, or null for a missing or unknown one: the caller draws its fallback.
// Only the map's own keys count, so "constructor" or "__proto__" find nothing.
export function profilePictureOf(pictures: Record<string, ProfilePicture>, ref: string | null | undefined): ProfilePicture | null {
  return typeof ref === 'string' && Object.hasOwn(pictures, ref) ? pictures[ref] : null;
}

// A new player's picture, sent once at registration: any name in the map, at random.
export function randomProfilePicture(pictures: Record<string, ProfilePicture>, random: () => number): string | null {
  const names = Object.keys(pictures);
  return names[Math.floor(random() * names.length)] ?? null;
}

// What a player can choose from: every name in the map, with the one they have marked. A null
// or unknown name marks none.
export function pictureChoices(pictures: Record<string, ProfilePicture>, current: string | null | undefined): { name: string; current: boolean }[] {
  return Object.keys(pictures).map((name) => ({ name, current: name === current }));
}

// Every asset path a content file refers to (for loading and for the tests).
export function gameAssetPaths(g: GameContent): string[] {
  return [g.opening.splash.image, g.opening.home.image, g.opening.home.logo.image, g.opening.petSelect.background, g.items.treat.image, g.items.manaFlask.image, g.items.doubleJump.image, ...Object.values(g.profilePictures).map((p) => p.image), ...(g.aura ? AURA_STAGES.map((s) => g.aura![s].image) : []), ...Object.values(g.sounds ?? {}), ...Object.values(g.music ?? {})];
}

// A pet drawn from moving parts of its art instead of frames (owner, 2027-01-02):
// content/pets/<id>/parts.json. Positions are "reference pixels", the standing frame
// at refPxPerSourcePx times its source size; `parts` are boxes in the packed image.
export interface PartPoint {
  x: number;
  y: number;
}

export interface PetPart {
  x: number;
  y: number;
  w: number;
  h: number;
  left: number; // where its top-left sits, reference pixels
  top: number;
}

export interface PetParts {
  version: 1;
  image: string; // under art-3d/, not assets/: derived art
  pxPerRefPx: number; // packed pixels per reference pixel
  framed?: string[]; // animation states still drawn from the pet's own frames
  refPxPerSourcePx: number;
  side: {
    order: string[]; // back to front
    pivot: PartPoint; // the sprite's feet
    standingHeight: number;
    farLeg: PartPoint;
    joints: Record<'body' | 'head' | 'ear' | 'tail' | 'front' | 'hind', PartPoint> & { earFar?: PartPoint }; // earFar: a second ear is drawn
    soles: Record<'front' | 'hind', PartPoint[]>;
    earSwing?: number; // how the ears follow the poses, made for hanging ears (1)
    gait?: 'trot' | 'hop';
    sit?: Record<string, number>; // this pet's changes to the sit
  };
  front?: {
    order: string[];
    pivot: PartPoint;
    joints: Record<'body' | 'head' | 'ear' | 'earFar' | 'tail', PartPoint>;
    earSwing?: number;
    headMove?: number; // 1 for a head on a neck; less for one resting on the body
  };
  parts: Record<string, PetPart>;
}

// The part names each view draws; head_happy has its mouth open, head_blink its eyes closed.
export const SIDE_PARTS = ['leg_front_far', 'leg_hind_far', 'tail', 'body', 'leg_front', 'leg_hind', 'head', 'head_happy', 'ear'] as const;
export const FRONT_PARTS = ['front_tail', 'front_body', 'front_ear_far', 'front_head', 'front_head_blink', 'front_ear'] as const;

export function validatePetParts(raw: unknown, file: string): PetParts {
  const p = new Problems(file);
  if (!isObj(raw)) {
    p.add('(root)', 'should be an object');
    p.throwIfAny();
  }
  const r = raw as Record<string, unknown>;
  if (r.version !== 1) p.add('version', 'should be 1');
  str(p, r, 'image', '');
  num(p, r, 'pxPerRefPx', '', 0.001, 10);
  num(p, r, 'refPxPerSourcePx', '', 0.1, 32);
  const parts = isObj(r.parts) ? r.parts : {};
  for (const [name, part] of Object.entries(parts)) {
    if (!isObj(part)) p.add(`parts.${name}`, 'should be an object');
    else for (const k of ['x', 'y', 'w', 'h', 'left', 'top']) num(p, part, k, `parts.${name}`);
  }
  const points = (o: unknown, names: readonly string[], path: string) => {
    for (const name of names) {
      const at = isObj(o) ? o[name] : undefined;
      if (!isObj(at)) p.add(`${path}.${name}`, 'should be a point');
      else for (const k of ['x', 'y']) num(p, at, k, `${path}.${name}`);
    }
  };
  const view = (v: unknown, path: string, known: readonly string[], joints: readonly string[]) => {
    if (!isObj(v)) {
      p.add(path, 'should be an object');
      return;
    }
    points(v, ['pivot'], path);
    points(v.joints, joints, `${path}.joints`);
    const order = Array.isArray(v.order) ? v.order : [];
    for (const name of known) if (!order.includes(name) || !isObj(parts[name])) p.add(`${path}.order`, `should draw "${name}", with its box in parts`);
  };
  view(r.side, 'side', SIDE_PARTS, ['body', 'head', 'ear', 'tail', 'front', 'hind']);
  if (isObj(r.side)) {
    num(p, r.side, 'standingHeight', 'side', 1);
    points(r.side, ['farLeg'], 'side');
    for (const end of ['front', 'hind']) {
      const soles = isObj(r.side.soles) ? r.side.soles[end] : undefined;
      if (!Array.isArray(soles) || !soles.length) p.add(`side.soles.${end}`, 'should list points');
    }
  }
  if (r.framed !== undefined && !(Array.isArray(r.framed) && r.framed.every((s) => (PET_STATES as readonly unknown[]).includes(s)))) p.add('framed', `should list states from ${PET_STATES.join(', ')}`);
  if (r.front !== undefined) view(r.front, 'front', FRONT_PARTS, ['body', 'head', 'ear', 'earFar', 'tail']);
  p.throwIfAny();
  return raw as PetParts;
}

export function petAssetPaths(p: PetContent): string[] {
  return [...Object.values(p.sheets).map((s) => s.image), ...(p.skillArt ? [p.skillArt.image] : []), ...(p.skillSound ? [p.skillSound] : []), ...(p.ultimateArt ? [p.ultimateArt.image] : [])];
}

export function worldAssetPaths(w: WorldContent): string[] {
  const p = w.platforms;
  return [
    ...w.tiers.map((t) => t.background),
    p.standard.image,
    p.moving.image,
    p.bouncy.image,
    p.temporary.image,
    p.wallbounce.image,
    ...Object.values(w.effects).map((e) => e!.image),
    ...(p.store ? [p.store.image] : []),
    ...(w.storm ? [w.storm.image] : []),
    ...(w.pusher ? [w.pusher.arm.image, ...(w.pusher.base ? [w.pusher.base.image] : [])] : []),
    ...(p.sideAnchor ? [p.sideAnchor.image] : []),
    ...(w.chaser ? [w.chaser.image] : []),
    ...(w.atlas ? [w.atlas.image] : []),
    ...(w.music?.climb ? [w.music.climb] : []),
  ];
}

// ---------------------------------------------------------------------------
// world.json version 2 (owner, 2026-10-26): the owner's structure. Every asset entry
// keeps its measured data next to its path (and a name and description for the atlas);
// the game reads it through normalizeWorld, which gives the WorldContent above.
//
//   uniqueName, name, description, order, unlockPlatform?
//   falling: [{ main_asset, collide_asset, name, description }]   (effect sheets)
//   floating: [{ main_asset, collide_asset, name, description }]
//   punisher: [{ main_asset, name, description }]                  (storm art)
//   chaser: [{ main_asset, name, description }]                    (chaser art)
//   atlas: atlas art
//   stages: [{ id?, title, index, bg_asset, start?, platforms?, dangers?, gaps? }]
//     (a stage's floors are set per climb in the World Generator since 2026-10-27; an old
//     file's `floors` is only the default a new climb's table starts with, `intro` is ignored)
//     (platforms / dangers: what may be generated there, STAGE_PLATFORMS / STAGE_DANGERS;
//     gaps?: the floor gaps there, STAGE_GAPS)
//   tints?: the visual sub-stages (WorldStages)
//   effects: { landing, landing-multiplier, running, walking }
//   platform: { standard, moving, bouncy, temporary, wallbounce, store, pusher-blocker,
//               side-anchor }, each with its art fields, name and description
//   store?: { title, items: [{ id, price, amount, name?, description? }] }
// Only the first entry of falling, floating, punisher and chaser plays for now
// (TEMPORARY: more than one is kept in the file for later).

export const WORLD_PLATFORM_KEYS = ['standard', 'moving', 'bouncy', 'temporary', 'wallbounce', 'store', 'pusher-blocker', 'side-anchor'] as const;
const DEFAULT_STAGE_FLOORS = 200;

type Obj = Record<string, unknown>;

// Name and description of an entry, with a fallback name.
function infoOf(e: unknown, fallback: string): Info {
  const o = isObj(e) ? e : {};
  return { name: typeof o.name === 'string' && o.name ? o.name : fallback, description: typeof o.description === 'string' ? o.description : '' };
}

function withoutInfo(e: unknown): unknown {
  if (!isObj(e)) return e;
  const { name: _n, description: _d, ...rest } = e;
  return rest;
}

const firstOf = (list: unknown): Obj | undefined => (Array.isArray(list) && isObj(list[0]) ? (list[0] as Obj) : undefined);

// The version 2 file as WorldContent (version 1's shape), for the validator below.
export function normalizeWorld(raw: Obj): Obj {
  const stages = (Array.isArray(raw.stages) ? raw.stages.filter(isObj) : []).slice().sort((a, b) => (a.index as number) - (b.index as number));
  const n = stages.length;
  const tiers = stages.map((s, i) => ({
    id: typeof s.id === 'string' ? s.id : `stage-${s.index}`,
    name: s.title,
    background: s.bg_asset,
    backgroundStart: isNum(s.start) ? s.start : i / Math.max(1, n),
    // Every floor is generated (owner, 2026-10-27: no hand-made intro).
    ...(i < n - 1 ? { platforms: isNum(s.floors) ? s.floors : DEFAULT_STAGE_FLOORS, manualIntro: 0 } : { endless: true }),
    ...(Array.isArray(s.platforms) || Array.isArray(s.dangers) || Array.isArray(s.gaps)
      ? { allow: { ...(Array.isArray(s.platforms) ? { platforms: s.platforms } : {}), ...(Array.isArray(s.dangers) ? { dangers: s.dangers } : {}), ...(Array.isArray(s.gaps) ? { gaps: s.gaps } : {}) } }
      : {}),
  }));
  const pl: Obj = isObj(raw.platform) ? raw.platform : {};
  const fx: Obj = isObj(raw.effects) ? raw.effects : {};
  const falling = firstOf(raw.falling);
  const floating = firstOf(raw.floating);
  const punisher = firstOf(raw.punisher);
  const chaser = firstOf(raw.chaser);
  const pusher = isObj(pl['pusher-blocker']) ? (pl['pusher-blocker'] as Obj) : undefined;
  const effects: Obj = {};
  const put = (role: string, v: unknown) => {
    if (v !== undefined) effects[role] = v;
  };
  put('falling', falling?.main_asset);
  put('fallingCollide', falling?.collide_asset);
  put('floating', floating?.main_asset);
  put('floatingCollide', floating?.collide_asset);
  put('landing', fx.landing);
  put('landingMultiplier', fx['landing-multiplier']);
  put('walking', fx.walking);
  put('running', fx.running);
  const platforms: Obj = {
    standard: withoutInfo(pl.standard),
    moving: withoutInfo(pl.moving),
    bouncy: withoutInfo(pl.bouncy),
    temporary: withoutInfo(pl.temporary),
    wallbounce: withoutInfo(pl.wallbounce),
  };
  if (pl.store !== undefined) platforms.store = withoutInfo(pl.store);
  if (pl['side-anchor'] !== undefined) platforms.sideAnchor = withoutInfo(pl['side-anchor']);
  const info: WorldInfo = { platforms: {}, ambients: {}, dangers: {}, store: {} };
  const PLATFORM_NAMES: Record<string, string> = { standard: 'Platform', moving: 'Mover', bouncy: 'Mushroom', temporary: 'Leaf', wallbounce: 'Wallbounce', store: 'Store', 'side-anchor': 'Side anchor' };
  for (const [key, label] of Object.entries(PLATFORM_NAMES)) if (pl[key] !== undefined) info.platforms[key] = infoOf(pl[key], label);
  if (falling) info.ambients.falling = infoOf(falling, 'Falling leaf');
  if (floating) info.ambients.floating = infoOf(floating, 'Floating mote');
  if (punisher) info.dangers.punisher = infoOf(punisher, 'Storm cloud');
  if (pusher) info.dangers['pusher-blocker'] = infoOf(pusher, 'Wall pusher');
  if (chaser) info.dangers.chaser = infoOf(chaser, 'Chaser');
  const store = isObj(raw.store) ? raw.store : undefined;
  if (store && Array.isArray(store.items)) for (const item of store.items) if (isObj(item) && typeof item.id === 'string') info.store[item.id] = infoOf(item, item.id);
  const out: Obj = {
    version: 1,
    ...(raw.music !== undefined ? { music: raw.music } : {}),
    id: raw.uniqueName,
    name: raw.name,
    description: typeof raw.description === 'string' ? raw.description : '',
    order: raw.order,
    tiers,
    platforms,
    effects,
    info,
  };
  if (raw.unlockPlatform !== undefined) out.unlockPlatform = raw.unlockPlatform;
  if (raw.npcs !== undefined) out.npcs = raw.npcs;
  if (raw.tints !== undefined) out.stages = raw.tints;
  if (store) out.store = { title: store.title, items: Array.isArray(store.items) ? store.items.map((i) => (isObj(i) ? { id: i.id, price: i.price, amount: i.amount, ...(i.limit === undefined ? {} : { limit: i.limit }) } : i)) : store.items };
  if (punisher) out.storm = punisher.main_asset;
  if (chaser) out.chaser = chaser.main_asset;
  if (pusher) out.pusher = { arm: { image: pusher.image, box: pusher.box }, ...(isObj(pusher.base) ? { base: pusher.base } : {}) };
  if (raw.atlas !== undefined) out.atlas = raw.atlas;
  return out;
}

// The version 2 file's own structure (before it is normalized and checked further).
function checkWorldFile(p: Problems, w: Obj): void {
  id(p, w, 'uniqueName', '');
  str(p, w, 'name', '');
  if (w.description !== undefined && typeof w.description !== 'string') p.add('description', 'should be text');
  for (const key of ['falling', 'floating', 'punisher', 'chaser']) {
    const list = w[key];
    if (list === undefined) continue;
    if (!Array.isArray(list)) p.add(key, 'should be a list (it may be empty)');
    else
      list.forEach((e, i) => {
        if (!isObj(e) || !isObj(e.main_asset)) p.add(`${key}[${i}].main_asset`, 'should be the asset with its measured data');
        if ((key === 'falling' || key === 'floating') && isObj(e) && !isObj(e.collide_asset)) p.add(`${key}[${i}].collide_asset`, 'should be the asset with its measured data');
      });
  }
  if (!Array.isArray(w.stages) || w.stages.length < 2) p.add('stages', 'should list at least two stages (the last one endless)');
  else {
    const seen = new Set<number>();
    w.stages.forEach((s, i) => {
      const path = `stages[${i}]`;
      if (!isObj(s)) return p.add(path, 'should be an object');
      str(p, s, 'title', path);
      asset(p, s, 'bg_asset', path);
      for (const [key, known] of [['platforms', STAGE_PLATFORMS], ['dangers', STAGE_DANGERS], ['gaps', STAGE_GAPS]] as const) {
        const list = s[key];
        if (list === undefined) continue;
        if (!Array.isArray(list) || !list.every((k) => (known as readonly unknown[]).includes(k)) || new Set(list).size !== list.length) p.add(`${path}.${key}`, `should list each at most once of ${known.join(', ')} (or be left out for all)`);
      }
      if (!Number.isInteger(s.index)) p.add(`${path}.index`, 'should be a whole number');
      else if (seen.has(s.index as number)) p.add(`${path}.index`, 'is used twice');
      else seen.add(s.index as number);
    });
  }
  if (!isObj(w.platform)) p.add('platform', 'should be an object');
  else for (const key of Object.keys(w.platform)) if (!(WORLD_PLATFORM_KEYS as readonly string[]).includes(key)) p.add(`platform.${key}`, `is not a platform type (${WORLD_PLATFORM_KEYS.join(', ')})`);
  if (w.effects !== undefined && !isObj(w.effects)) p.add('effects', 'should be an object');
  if (isObj(w.effects)) for (const key of Object.keys(w.effects)) if (!['landing', 'landing-multiplier', 'running', 'walking'].includes(key)) p.add(`effects.${key}`, 'should be landing, landing-multiplier, running or walking');
}

// ---------------------------------------------------------------------------
// Validation: throws one Error listing every problem in a file, so a broken file
// fails loudly at startup (and in npm test) instead of misbehaving in play.

// No parameter properties: Node's type stripping (npm test) can't run them.
class Problems {
  readonly list: string[] = [];
  private readonly file: string;
  constructor(file: string) {
    this.file = file;
  }
  add(path: string, message: string): void {
    this.list.push(`${path}: ${message}`);
  }
  throwIfAny(): void {
    if (this.list.length) throw new Error(`Invalid content file ${this.file}:\n  - ${this.list.join('\n  - ')}`);
  }
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isStr = (v: unknown): v is string => typeof v === 'string' && v.length > 0;

function str(p: Problems, o: Record<string, unknown>, key: string, path: string): void {
  if (!isStr(o[key])) p.add(`${path}.${key}`, 'should be a non-empty string');
}
function num(p: Problems, o: Record<string, unknown>, key: string, path: string, min = -Infinity, max = Infinity): void {
  const v = o[key];
  if (!isNum(v) || v < min || v > max) p.add(`${path}.${key}`, `should be a number${min > -Infinity ? ` ≥ ${min}` : ''}${max < Infinity ? ` ≤ ${max}` : ''}`);
}
function nums(p: Problems, v: unknown, n: number, path: string): void {
  if (!Array.isArray(v) || v.length !== n || !v.every(isNum)) p.add(path, `should be ${n} numbers`);
}
function rect(p: Problems, v: unknown, path: string): void {
  nums(p, v, 4, path);
  if (Array.isArray(v) && v.length === 4 && v.every(isNum) && !(v[2] > v[0] && v[3] > v[1])) p.add(path, 'should be [x0, y0, x1, y1] with x1 > x0 and y1 > y0');
}
function rects(p: Problems, v: unknown, path: string): void {
  if (!Array.isArray(v) || v.length === 0) p.add(path, 'should be a non-empty list of [x0, y0, x1, y1] boxes');
  else v.forEach((r, i) => rect(p, r, `${path}[${i}]`));
}
function asset(p: Problems, o: Record<string, unknown>, key: string, path: string): void {
  const v = o[key];
  if (!isStr(v) || v.startsWith('/') || v.includes('..') || v.includes('\\')) p.add(`${path}.${key}`, 'should be a path inside assets/, like "pets/boba/boba-idle.png"');
}
// An optional map of sounds: each key a known id (no typos left silent), each value a path.
function audioPaths(p: Problems, v: unknown, ids: readonly string[], path: string): void {
  if (v === undefined) return;
  if (!isObj(v)) return p.add(path, 'should be an object (or left out)');
  for (const k of Object.keys(v)) {
    if (!ids.includes(k)) p.add(`${path}.${k}`, `is not one of ${ids.join(', ')}`);
    else asset(p, v, k, path);
  }
}
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
function id(p: Problems, o: Record<string, unknown>, key: string, path: string): void {
  if (!isStr(o[key]) || !ID.test(o[key] as string)) p.add(`${path}.${key}`, 'should be a lowercase id like "the-sprout-trail"');
}

export function validateGame(raw: unknown, file = 'content/game.json'): GameContent {
  const p = new Problems(file);
  if (!isObj(raw)) {
    p.add('(root)', 'should be an object');
    p.throwIfAny();
  }
  const g = raw as Record<string, unknown>;
  if (g.version !== 1) p.add('version', 'should be 1');
  id(p, g, 'startWorld', '');
  id(p, g, 'defaultPet', '');
  const o = g.opening;
  if (!isObj(o)) p.add('opening', 'should be an object');
  else {
    if (!isObj(o.splash)) p.add('opening.splash', 'should be an object');
    else asset(p, o.splash, 'image', 'opening.splash');
    if (!isObj(o.home)) p.add('opening.home', 'should be an object');
    else {
      asset(p, o.home, 'image', 'opening.home');
      nums(p, o.home.promptAnchor, 2, 'opening.home.promptAnchor');
      const logo = o.home.logo;
      if (!isObj(logo)) p.add('opening.home.logo', 'should be an object');
      else {
        asset(p, logo, 'image', 'opening.home.logo');
        rect(p, logo.visibleBox, 'opening.home.logo.visibleBox');
        nums(p, logo.topAnchor, 2, 'opening.home.logo.topAnchor');
      }
    }
    if (!isObj(o.petSelect)) p.add('opening.petSelect', 'should be an object');
    else asset(p, o.petSelect, 'background', 'opening.petSelect');
  }
  const it = g.items;
  if (!isObj(it)) p.add('items', 'should be an object');
  else {
    if (!isObj(it.treat)) p.add('items.treat', 'should be an object');
    else {
      asset(p, it.treat, 'image', 'items.treat');
      rects(p, it.treat.frames, 'items.treat.frames');
      num(p, it.treat, 'fps', 'items.treat', 1, 60);
    }
    for (const key of ['manaFlask', 'doubleJump']) {
      const icon = it[key];
      if (!isObj(icon)) p.add(`items.${key}`, 'should be an object');
      else {
        asset(p, icon, 'image', `items.${key}`);
        rect(p, icon.visibleBox, `items.${key}.visibleBox`);
      }
    }
  }
  const pictures = g.profilePictures;
  if (!isObj(pictures) || Object.keys(pictures).length === 0) p.add('profilePictures', 'should be an object with at least one picture');
  else {
    for (const [name, picture] of Object.entries(pictures)) {
      const path = `profilePictures.${name}`;
      // What the API accepts as a name.
      if (name.length > 64 || /[,/\\:]/.test(name)) p.add(path, 'a name is at most 64 characters, with no comma, /, \\ or :');
      if (!isObj(picture)) p.add(path, 'should be an object');
      else {
        asset(p, picture, 'image', path);
        // The owner's format: {name}-{increment}.jpg, in any case, listed under that name.
        if (!/^.+-\d+$/.test(name)) p.add(path, 'a name is {name}-{increment}');
        const file = isStr(picture.image) ? picture.image : '';
        if (file.toLowerCase() !== `${PROFILE_PICTURES_FOLDER}${name}.jpg`.toLowerCase() || !file.startsWith(`${PROFILE_PICTURES_FOLDER}${name}.`)) {
          p.add(`${path}.image`, `should be ${PROFILE_PICTURES_FOLDER}${name}.jpg`);
        }
      }
    }
  }
  const aura = g.aura;
  if (aura !== undefined) {
    if (!isObj(aura)) p.add('aura', 'should be an object (or left out)');
    else {
      num(p, aura, 'ringHole', 'aura', 1);
      for (const stage of AURA_STAGES) {
        const sheet = aura[stage];
        if (!isObj(sheet)) p.add(`aura.${stage}`, 'should be an object');
        else {
          asset(p, sheet, 'image', `aura.${stage}`);
          rects(p, sheet.frames, `aura.${stage}.frames`);
          num(p, sheet, 'fps', `aura.${stage}`, 1, 60);
        }
      }
    }
  }
  audioPaths(p, g.sounds, SOUND_IDS, 'sounds');
  audioPaths(p, g.music, GAME_MUSIC_IDS, 'music');
  p.throwIfAny();
  return raw as GameContent;
}

// A world's dialogue (owner, 2026-11-03; worlds/<id>/dialogue.json): lines for each pet and NPC,
// by climb and, in an atlas climb, by whether the atlas has been found. Short enough for a bubble.
export const DIALOGUE_LINE_MAX = 90;
export interface DialogueSpeaker {
  name: string;
  kind: 'pet' | 'npc';
  atlas: { notYetFound: string[]; found: string[] };
  endless: string[];
}
export interface DialogueContent {
  version: 1;
  world: string;
  speakers: Record<string, DialogueSpeaker>;
}

// A pet's own lines, the same in every world (owner, 2026-11-03; pets/<id>/dialogue.json).
export const PET_MOMENTS = ['reward', 'momentum', 'skill', 'ultimate', 'ultimateAfter'] as const;
export type PetMoment = (typeof PET_MOMENTS)[number];
export type PetDialogueContent = { version: 1; pet: string } & Record<PetMoment, string[]>;

export function validatePetDialogue(raw: unknown, file: string): PetDialogueContent {
  const p = new Problems(file);
  if (!isObj(raw)) {
    p.add('(root)', 'should be an object');
    p.throwIfAny();
  }
  const d = raw as Record<string, unknown>;
  if (d.version !== 1) p.add('version', 'should be 1');
  id(p, d, 'pet', '');
  for (const key of PET_MOMENTS) {
    const lines = d[key];
    if (!Array.isArray(lines) || lines.length === 0) p.add(key, 'should be a list of lines');
    else lines.forEach((line, i) => {
      if (!isStr(line) || !line.trim()) p.add(`${key}[${i}]`, 'should be text');
      else if (line.length > DIALOGUE_LINE_MAX) p.add(`${key}[${i}]`, `is over ${DIALOGUE_LINE_MAX} characters`);
    });
  }
  p.throwIfAny();
  return raw as PetDialogueContent;
}

export function validateDialogue(raw: unknown, file: string): DialogueContent {
  const p = new Problems(file);
  if (!isObj(raw)) {
    p.add('(root)', 'should be an object');
    p.throwIfAny();
  }
  const d = raw as Record<string, unknown>;
  if (d.version !== 1) p.add('version', 'should be 1');
  id(p, d, 'world', '');
  const lines = (v: unknown, path: string) => {
    if (!Array.isArray(v) || v.length === 0) return p.add(path, 'should be a list of lines');
    v.forEach((line, i) => {
      if (!isStr(line) || !line.trim()) p.add(`${path}[${i}]`, 'should be text');
      else if (line.length > DIALOGUE_LINE_MAX) p.add(`${path}[${i}]`, `is over ${DIALOGUE_LINE_MAX} characters`);
    });
  };
  if (!isObj(d.speakers) || Object.keys(d.speakers).length === 0) p.add('speakers', 'should name at least one speaker');
  else {
    for (const [key, s] of Object.entries(d.speakers)) {
      const path = `speakers.${key}`;
      if (!isObj(s)) {
        p.add(path, 'should be an object');
        continue;
      }
      str(p, s, 'name', path);
      if (s.kind !== 'pet' && s.kind !== 'npc') p.add(`${path}.kind`, 'should be pet or npc');
      lines(isObj(s.atlas) ? s.atlas.notYetFound : undefined, `${path}.atlas.notYetFound`);
      lines(isObj(s.atlas) ? s.atlas.found : undefined, `${path}.atlas.found`);
      lines(s.endless, `${path}.endless`);
    }
  }
  p.throwIfAny();
  return raw as DialogueContent;
}

// An NPC (owner, 2026-11-03; content/npcs/<id>/npc.json): its one sheet is always
// assets/npc/<id>/<id>-standing.png, the talking animation, with its measured frame boxes.
export interface NpcContent {
  version: 1;
  id: string;
  name: string;
  description?: string; // for the atlas's Characters page
  order: number;
  sizeScale: number; // visual only, on top of the pet-like standing height
  sheet: { image: string; frames: Rect[] };
  parts?: NpcParts; // its parts.json, when it is drawn from a head and a body
}

// content/npcs/<id>/parts.json (art-3d/cut_npcs.py): positions in the sheet's pixels.
export interface NpcParts {
  version: 1;
  image: string; // under art-3d/
  pxPerRefPx: number;
  height: number; // of the sheet's largest frame
  pivot: PartPoint; // between the feet
  neck: PartPoint;
  parts: Record<string, PetPart>;
}

export const NPC_PARTS = ['body_rest', 'body_wave_a', 'body_wave_b', 'head_rest', 'head_talk_a', 'head_talk_b'] as const;

export function validateNpcParts(raw: unknown, file: string): NpcParts {
  const p = new Problems(file);
  if (!isObj(raw)) {
    p.add('(root)', 'should be an object');
    p.throwIfAny();
  }
  const n = raw as Record<string, unknown>;
  if (n.version !== 1) p.add('version', 'should be 1');
  str(p, n, 'image', '');
  num(p, n, 'pxPerRefPx', '', 0.01, 10);
  num(p, n, 'height', '', 1);
  for (const key of ['pivot', 'neck']) {
    const at = n[key];
    if (!isObj(at) || typeof at.x !== 'number' || typeof at.y !== 'number') p.add(key, 'should be a point');
  }
  const parts = isObj(n.parts) ? n.parts : {};
  for (const name of NPC_PARTS) {
    const part = parts[name];
    if (!isObj(part) || ['x', 'y', 'w', 'h', 'left', 'top'].some((k) => typeof part[k] !== 'number')) p.add(`parts.${name}`, 'should be a part');
  }
  p.throwIfAny();
  return raw as NpcParts;
}

export const npcSheetPath = (id: string) => `npc/${id}/${id}-standing.png`;

export function npcAssetPaths(n: NpcContent): string[] {
  return [n.sheet.image];
}

export function validateNpc(raw: unknown, file: string): NpcContent {
  const p = new Problems(file);
  if (!isObj(raw)) {
    p.add('(root)', 'should be an object');
    p.throwIfAny();
  }
  const n = raw as Record<string, unknown>;
  if (n.version !== 1) p.add('version', 'should be 1');
  id(p, n, 'id', '');
  str(p, n, 'name', '');
  num(p, n, 'order', '');
  num(p, n, 'sizeScale', '', 0.1, 10);
  if (n.description !== undefined && !isStr(n.description)) p.add('description', 'should be text');
  if (!isObj(n.sheet)) p.add('sheet', 'should be an object');
  else {
    if (n.sheet.image !== npcSheetPath(String(n.id))) p.add('sheet.image', `should be "${npcSheetPath(String(n.id))}"`);
    rects(p, n.sheet.frames, 'sheet.frames');
  }
  p.throwIfAny();
  return raw as NpcContent;
}

// Every NPC a world names must have its npc.json; every line's speaker must be a pet or NPC.
export function npcProblems(worlds: readonly WorldContent[], npcs: readonly NpcContent[], dialogues: readonly DialogueContent[], pets: readonly PetContent[]): string[] {
  const problems: string[] = [];
  const known = new Set(npcs.map((n) => n.id));
  for (const w of worlds) for (const id of w.npcs ?? []) if (!known.has(id)) problems.push(`content/worlds/${w.id}/world.json: no content/npcs/${id}/npc.json for NPC "${id}"`);
  for (const d of dialogues) {
    for (const [id, s] of Object.entries(d.speakers)) {
      const found = s.kind === 'pet' ? pets.some((p) => p.id === id) : known.has(id);
      if (!found) problems.push(`content/worlds/${d.world}/dialogue.json: no ${s.kind} "${id}"`);
    }
  }
  return problems;
}

export function validatePet(raw: unknown, file: string): PetContent {
  const p = new Problems(file);
  if (!isObj(raw)) {
    p.add('(root)', 'should be an object');
    p.throwIfAny();
  }
  const pet = raw as Record<string, unknown>;
  if (pet.version !== 1) p.add('version', 'should be 1');
  id(p, pet, 'id', '');
  str(p, pet, 'name', '');
  num(p, pet, 'order', '');
  num(p, pet, 'sizeScale', '', 0.1, 10);
  if (pet.description !== undefined && !isStr(pet.description)) p.add('description', 'should be text');
  if (pet.skill !== undefined && !(PET_SKILLS as readonly unknown[]).includes(pet.skill)) p.add('skill', `should be one of ${PET_SKILLS.join(', ')} (or left out)`);
  if (pet.ultimate !== undefined && !(PET_ULTIMATES as readonly unknown[]).includes(pet.ultimate)) p.add('ultimate', `should be one of ${PET_ULTIMATES.join(', ')} (or left out)`);
  // The carrot and the rocket need their art.
  if (pet.skill === 'carrot' || pet.skillArt !== undefined) art(p, pet.skillArt, 'skillArt', { box: 'rect', walkableTop: 'num', surfaceX: 'range' });
  if (pet.skillSound !== undefined) asset(p, pet, 'skillSound', '');
  if (pet.ultimate === 'rocket' || pet.ultimateArt !== undefined) {
    art(p, pet.ultimateArt, 'ultimateArt', { frames: 'rects', top: 'num', nozzle: 'num' });
    const f = isObj(pet.ultimateArt) ? pet.ultimateArt.frames : undefined;
    if (Array.isArray(f) && f.length !== 6) p.add('ultimateArt.frames', 'should be the 6 poses');
  }
  const sheets = pet.sheets;
  if (!isObj(sheets) || Object.keys(sheets).length === 0) p.add('sheets', 'should name at least one sheet');
  else {
    for (const [name, s] of Object.entries(sheets)) {
      const path = `sheets.${name}`;
      if (!isObj(s)) {
        p.add(path, 'should be an object');
        continue;
      }
      asset(p, s, 'image', path);
      if (!['ground', 'air', 'wall'].includes(s.anchor as string)) p.add(`${path}.anchor`, 'should be "ground", "air" or "wall"');
      rects(p, s.frames, `${path}.frames`);
    }
  }
  const anims = pet.animations;
  if (!isObj(anims)) p.add('animations', 'should be an object');
  else {
    for (const state of [...PET_STATES, ...PET_EXTRA_STATES.filter((x) => anims[x] !== undefined)]) {
      const a = anims[state];
      const path = `animations.${state}`;
      if (!isObj(a)) {
        p.add(path, 'is missing');
        continue;
      }
      const sheet = isObj(sheets) ? (sheets[a.sheet as string] as Record<string, unknown> | undefined) : undefined;
      if (!sheet) {
        p.add(`${path}.sheet`, `should name one of the pet's sheets`);
        continue;
      }
      const count = Array.isArray(sheet.frames) ? sheet.frames.length : 0;
      const inSheet = (n: unknown) => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= count;
      if ((SINGLE_FRAME_STATES as readonly string[]).includes(state)) {
        if (!inSheet(a.frame)) p.add(`${path}.frame`, `should be a frame number from 1 to ${count}`);
      } else {
        if (!Array.isArray(a.frames) || a.frames.length === 0 || !a.frames.every(inSheet)) p.add(`${path}.frames`, `should list frame numbers from 1 to ${count}`);
        num(p, a, 'fps', path, 0.1, 120);
      }
    }
  }
  p.throwIfAny();
  return raw as PetContent;
}

function art(p: Problems, v: unknown, path: string, fields: Record<string, 'rect' | 'rects' | 'range' | 'num'>): void {
  if (!isObj(v)) {
    p.add(path, 'should be an object');
    return;
  }
  asset(p, v, 'image', path);
  for (const [k, kind] of Object.entries(fields)) {
    if (kind === 'rect') rect(p, v[k], `${path}.${k}`);
    else if (kind === 'rects') rects(p, v[k], `${path}.${k}`);
    else if (kind === 'range') nums(p, v[k], 2, `${path}.${k}`);
    else num(p, v, k, path);
  }
}

// Sub-stages: a blend length, the floor the repeating part starts, and stages with
// rising `from` floors (the first at floor 1) and #rrggbb tints.
function stagesCheck(p: Problems, v: unknown): void {
  if (!isObj(v)) return p.add('stages', 'should be an object (or left out)');
  num(p, v, 'blendFloors', 'stages', 0);
  num(p, v, 'repeatFrom', 'stages', 1);
  if (!Array.isArray(v.list) || v.list.length === 0) return p.add('stages.list', 'should list at least one stage');
  let last = 0;
  v.list.forEach((s: unknown, i: number) => {
    const path = `stages.list[${i}]`;
    if (!isObj(s)) return p.add(path, 'should be an object');
    if (!Number.isInteger(s.from) || (s.from as number) <= last) p.add(`${path}.from`, i === 0 ? 'should be a whole floor ≥ 1' : 'should be higher than the previous stage’s');
    else last = s.from as number;
    for (const k of ['platform', 'background']) if (typeof s[k] !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(s[k] as string)) p.add(`${path}.${k}`, 'should be a colour like #ffeedd');
  });
  if (isObj(v.list[0]) && v.list[0].from !== 1) p.add('stages.list[0].from', 'should be 1');
}

export function validateWorld(raw: unknown, file: string): WorldContent {
  const p = new Problems(file);
  if (!isObj(raw)) {
    p.add('(root)', 'should be an object');
    p.throwIfAny();
  }
  let w = raw as Record<string, unknown>;
  // Version 2 (the owner's structure, 2026-10-26) is checked as itself, then as the
  // WorldContent it gives.
  if (w.version === 2) {
    checkWorldFile(p, w);
    p.throwIfAny();
    w = normalizeWorld(w);
  } else if (w.version !== 1) p.add('version', 'should be 2 (or 1, the old structure)');
  id(p, w, 'id', '');
  str(p, w, 'name', '');
  num(p, w, 'order', '');
  if (w.unlockPlatform !== undefined && !(Number.isInteger(w.unlockPlatform) && (w.unlockPlatform as number) >= 1)) p.add('unlockPlatform', 'should be a whole platform number ≥ 1 (or left out)');
  if (w.stages !== undefined) stagesCheck(p, w.stages);
  audioPaths(p, w.music, ['climb'], 'music');
  if (w.npcs !== undefined && !(Array.isArray(w.npcs) && w.npcs.every((n) => isStr(n) && ID.test(n)))) p.add('npcs', 'should be a list of NPC ids (their folders in assets/npc)');
  const tiers = w.tiers;
  if (!Array.isArray(tiers) || tiers.length < 2) p.add('tiers', 'should list at least two tiers (the last one endless)');
  else {
    const seen = new Set<string>();
    let lastStart = -Infinity;
    tiers.forEach((t, i) => {
      const path = `tiers[${i}]`;
      if (!isObj(t)) {
        p.add(path, 'should be an object');
        return;
      }
      id(p, t, 'id', path);
      if (seen.has(t.id as string)) p.add(`${path}.id`, 'is used twice');
      seen.add(t.id as string);
      str(p, t, 'name', path);
      asset(p, t, 'background', path);
      num(p, t, 'backgroundStart', path, 0, 1);
      if (isNum(t.backgroundStart)) {
        if (t.backgroundStart <= lastStart) p.add(`${path}.backgroundStart`, 'should be higher than the previous tier’s');
        lastStart = t.backgroundStart;
      }
      const last = i === tiers.length - 1;
      if (last && t.endless !== true) p.add(`${path}.endless`, 'the last tier should be endless (true)');
      if (!last && t.endless) p.add(`${path}.endless`, 'only the last tier can be endless');
      if (!last) {
        num(p, t, 'platforms', path, 1);
        num(p, t, 'manualIntro', path, 0);
        if (isNum(t.platforms) && isNum(t.manualIntro) && t.manualIntro > t.platforms) p.add(`${path}.manualIntro`, 'should not exceed platforms');
      }
      for (const k of ['generator', 'introWeights']) if (t[k] !== undefined) p.add(`${path}.${k}`, 'is no longer used: generated platforms follow the placement rules (placementConfig.ts)');
    });
    const first = tiers[0] as Record<string, unknown>;
    if (isObj(first) && first.backgroundStart !== 0) p.add('tiers[0].backgroundStart', 'should be 0');
  }
  const pl = w.platforms;
  if (!isObj(pl)) p.add('platforms', 'should be an object');
  else {
    art(p, pl.standard, 'platforms.standard', { bbox: 'rect', walkableTop: 'num', surfaceX: 'range' });
    art(p, pl.moving, 'platforms.moving', { bbox: 'rect', walkableTop: 'num', surfaceX: 'range' });
    art(p, pl.bouncy, 'platforms.bouncy', { frames: 'rects', base: 'num', collisionTop: 'num', bodyWidthOfCap: 'num' });
    art(p, pl.temporary, 'platforms.temporary', { frames: 'rects', restTop: 'num', collisionTop: 'num', surface: 'range', collisionDepth: 'num' });
    art(p, pl.wallbounce, 'platforms.wallbounce', { bbox: 'rect', straightEdgeX: 'num', backEdgeX: 'num', topSurfaceY: 'num' });
    const sizes = isObj(pl.wallbounce) ? pl.wallbounce.generatedHeight : undefined;
    if (sizes !== undefined && !(Array.isArray(sizes) && sizes.length === 2 && sizes.every((v) => isNum(v)) && (sizes[0] as number) >= 150 && (sizes[0] as number) <= (sizes[1] as number)))
      p.add('platforms.wallbounce.generatedHeight', 'should be [least, most] px, at least 150, least not above most');
  }
  if (isObj(pl) && pl.store !== undefined) {
    art(p, pl.store, 'platforms.store', { frames: 'rects', base: 'num', fps: 'num' });
    if (isObj(pl.store)) {
      const count = Array.isArray(pl.store.frames) ? pl.store.frames.length : 0;
      for (const key of ['open', 'close']) {
        const list = pl.store[key];
        if (!Array.isArray(list) || list.length === 0 || !list.every((n) => Number.isInteger(n) && n >= 1 && n <= count)) p.add(`platforms.store.${key}`, `should list frame numbers 1–${count}`);
      }
    }
  }
  const store = w.store;
  if (store !== undefined) {
    if (!isObj(store)) p.add('store', 'should be an object (or left out)');
    else {
      str(p, store, 'title', 'store');
      if (!Array.isArray(store.items) || store.items.length === 0) p.add('store.items', 'should list at least one item');
      else
        store.items.forEach((item, i) => {
          const path = `store.items[${i}]`;
          if (!isObj(item)) return p.add(path, 'should be an object');
          if (!(STORE_ITEMS as readonly unknown[]).includes(item.id)) p.add(`${path}.id`, `should be one of ${STORE_ITEMS.join(', ')}`);
          num(p, item, 'price', path, 1, 1_000_000);
          num(p, item, 'amount', path, 1, 1_000_000);
          if (item.limit !== undefined) {
            num(p, item, 'limit', path, 1, 1_000_000);
            if (!Number.isInteger(item.limit)) p.add(`${path}.limit`, 'should be a whole number');
          }
        });
    }
  }
  const pusher = w.pusher;
  if (pusher !== undefined) {
    if (!isObj(pusher)) p.add('pusher', 'should be an object (or left out)');
    else {
      art(p, pusher.arm, 'pusher.arm', { box: 'rect' });
      if (pusher.base !== undefined) art(p, pusher.base, 'pusher.base', { box: 'rect' });
    }
  }
  const storm = w.storm;
  if (storm !== undefined) {
    art(p, storm, 'storm', { frames: 'rects', fps: 'num' });
    if (isObj(storm)) {
      const count = Array.isArray(storm.frames) ? storm.frames.length : 0;
      for (const key of ['charge', 'strike']) {
        const list = storm[key];
        if (!Array.isArray(list) || list.length === 0 || !list.every((n) => Number.isInteger(n) && n >= 1 && n <= count)) p.add(`storm.${key}`, `should list frame numbers 1–${count}`);
      }
    }
  }
  if (isObj(pl) && pl.sideAnchor !== undefined) art(p, pl.sideAnchor, 'platform.side-anchor', { bbox: 'rect', walkableTop: 'num', surfaceX: 'range', solidX: 'range', rootX: 'num' });
  if (w.chaser !== undefined) art(p, w.chaser, 'chaser[0].main_asset', { frames: 'rects', fps: 'num' });
  if (w.atlas !== undefined) {
    art(p, w.atlas, 'atlas', { frames: 'rects', display: 'num', fps: 'num' });
    if (isObj(w.atlas)) {
      const count = Array.isArray(w.atlas.frames) ? w.atlas.frames.length : 0;
      const list = w.atlas.open;
      if (!Array.isArray(list) || list.length === 0 || !list.every((n) => Number.isInteger(n) && n >= 1 && n <= count)) p.add('atlas.open', `should list frame numbers 1–${count}`);
      if (!(Number.isInteger(w.atlas.display) && (w.atlas.display as number) >= 1 && (w.atlas.display as number) <= count)) p.add('atlas.display', `should be a frame number 1–${count}`);
      if (w.atlas.story !== undefined && !(typeof w.atlas.story === 'string' && /^https:\/\/[^\s]+$/.test(w.atlas.story))) p.add('atlas.story', 'should be the story\'s web address, starting with https:// (or left out)');
    }
  }
  const fx = w.effects;
  if (!isObj(fx)) p.add('effects', 'should be an object (it may be empty)');
  else {
    for (const [role, e] of Object.entries(fx)) {
      const path = `effects.${role}`;
      if (!(EFFECT_ROLES as readonly string[]).includes(role)) {
        p.add(path, `is not an effect the game plays (${EFFECT_ROLES.join(', ')})`);
        continue;
      }
      art(p, e, path, { frames: 'rects', displayScale: 'num', fps: 'num', fadeOutMs: 'num', alpha: 'num' });
      if (isObj(e)) {
        if (!['center', 'bottom', 'bottomRight'].includes(e.anchor as string)) p.add(`${path}.anchor`, 'should be "center", "bottom" or "bottomRight"');
        if (typeof e.loop !== 'boolean') p.add(`${path}.loop`, 'should be true or false');
      }
    }
  }
  p.throwIfAny();
  return w as unknown as WorldContent;
}

// Cross-file checks: the start world and default pet exist and the start world comes
// first in the world order (it is always open), and no two worlds share an order.
export function crossCheck(game: GameContent, worlds: readonly WorldContent[], pets: readonly PetContent[]): string[] {
  const problems: string[] = [];
  if (!worlds.some((w) => w.id === game.startWorld)) problems.push(`content/game.json: startWorld "${game.startWorld}" has no content/worlds/${game.startWorld}/world.json`);
  if (!pets.some((p) => p.id === game.defaultPet)) problems.push(`content/game.json: defaultPet "${game.defaultPet}" has no content/pets/${game.defaultPet}/pet.json`);
  if (pets.length === 0) problems.push('content/pets: no pets');
  const orders = new Map<number, string>();
  for (const w of worlds) {
    const other = orders.get(w.order);
    if (other) problems.push(`content/worlds/${w.id}/world.json: order ${w.order} is also used by "${other}"`);
    orders.set(w.order, w.id);
  }
  const first = [...worlds].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))[0];
  if (first && worlds.some((w) => w.id === game.startWorld) && first.id !== game.startWorld) problems.push(`content/game.json: startWorld "${game.startWorld}" should have the lowest world order (it is always open); "${first.id}" comes first`);
  return problems;
}
