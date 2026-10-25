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
  // The combo aura (assets/aura, owner 2026-10-23), optional: three six-pose loop
  // sheets, one per combo stage, with equal frame boxes centred on each pose's ring;
  // `ringHole` is the ring's inner diameter in source px (it sizes the aura to the pet).
  aura?: { ringHole: number } & Record<AuraStageId, AuraSheet>;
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

export interface PetAnimations {
  idle: PetLoop;
  walk: PetLoop;
  rise: PetLoop; // plays once when rising starts, then holds its last frame
  apex: PetFrame;
  fall: PetFrame;
  grab: PetLoop; // plays once on grabbing a wall, then holds
  wallJump: PetLoop; // plays once after a wall bounce
  trick: PetLoop; // plays once during the rise of a momentum jump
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
  version: 1;
  id: string;
  name: string;
  order: number; // position on the pet-selection screen
  skill?: PetSkill;
  // Art the skill needs (the carrot), and the ultimate with the art it needs (the rocket).
  skillArt?: CarrotArt;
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
}

export interface StandardArt {
  image: string;
  bbox: Rect;
  walkableTop: number;
  surfaceX: Range;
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
  items: { id: StoreItemId; price: number; amount: number }[];
}

// The wall pusher (owner, 2026-10-24; high-floor progression, phase D): the arm's
// visible box (the art faces right: its insertion end on the left, the bumper head on
// the right) and, optionally, the wall base it slides out of. Without a base the game
// draws a stand-in (ASSET_INVENTORY discrepancy 19).
export interface PusherArt {
  arm: { image: string; box: Rect };
  base?: { image: string; box: Rect };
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
  };
  effects: Partial<Record<EffectRole, EffectSheetContent>>;
  // The storm cloud's art. Without it the world has no storm cloud.
  storm?: StormArt;
  // The wall pusher's art. Without it the world has no wall pushers.
  pusher?: PusherArt;
  // The world's shop (store platforms). Without it the world places no stores.
  store?: StoreContent;
}

// Every asset path a content file refers to (for loading and for the tests).
export function gameAssetPaths(g: GameContent): string[] {
  return [g.opening.splash.image, g.opening.home.image, g.opening.home.logo.image, g.opening.petSelect.background, g.items.treat.image, g.items.manaFlask.image, g.items.doubleJump.image, ...(g.aura ? AURA_STAGES.map((s) => g.aura![s].image) : [])];
}

export function petAssetPaths(p: PetContent): string[] {
  return [...Object.values(p.sheets).map((s) => s.image), ...(p.skillArt ? [p.skillArt.image] : []), ...(p.ultimateArt ? [p.ultimateArt.image] : [])];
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
  ];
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
  p.throwIfAny();
  return raw as GameContent;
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
  if (pet.skill !== undefined && !(PET_SKILLS as readonly unknown[]).includes(pet.skill)) p.add('skill', `should be one of ${PET_SKILLS.join(', ')} (or left out)`);
  if (pet.ultimate !== undefined && !(PET_ULTIMATES as readonly unknown[]).includes(pet.ultimate)) p.add('ultimate', `should be one of ${PET_ULTIMATES.join(', ')} (or left out)`);
  // The carrot and the rocket need their art.
  if (pet.skill === 'carrot' || pet.skillArt !== undefined) art(p, pet.skillArt, 'skillArt', { box: 'rect', walkableTop: 'num', surfaceX: 'range' });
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
    for (const state of PET_STATES) {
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
  const w = raw as Record<string, unknown>;
  if (w.version !== 1) p.add('version', 'should be 1');
  id(p, w, 'id', '');
  str(p, w, 'name', '');
  num(p, w, 'order', '');
  if (w.unlockPlatform !== undefined && !(Number.isInteger(w.unlockPlatform) && (w.unlockPlatform as number) >= 1)) p.add('unlockPlatform', 'should be a whole platform number ≥ 1 (or left out)');
  if (w.stages !== undefined) stagesCheck(p, w.stages);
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
  return raw as WorldContent;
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
