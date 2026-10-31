import { allWorlds, GAME, setActiveWorld, worldContent } from '../../../game/src/content/content';
import { climbFileId, CLIMBS_PER_WORLD, climbStoreEvery, climbTypeOf, planFromFloors, planLength, planProblems, rangeOf, WORLD_WIDTH, type Climb, type ClimbPlatform, type ClimbRange, type ClimbText, type ClimbTreat, type ClimbType, type ClimbWall, type TierPlan } from '../../../shared/src/levels/climb';
import { fallLineProblems, sortedLines, type FallLine, type FallLineKind } from '../../../shared/src/levels/fallLines';
import { anywhereAt, dangerSpot, isPusher, placeableSidesFor, renumberDangers, sidesFor, upgradeDangers, type ClimbDanger, type DangerKind, type DangerSide, type DangerTrigger, type PlatformDangerKind, type PusherSide } from '../../../shared/src/levels/dangers';
import { DANGERS } from '../../../shared/src/config/dangerConfig';
import { anchorSpan } from '../../../shared/src/levels/sideAnchor';
import { anchoredFace, anchorWallAt, freeWallAt, reanchorWall, wallBury, wallCentre, wallSide } from '../../../shared/src/levels/wallAnchor';
import { wallShape } from '../../../game/src/platforms/WallBounceSurface';
import { stageAt } from '../../../shared/src/levels/stageAllow';
import { TREATS } from '../../../game/src/config/abilityConfig';
import { generateClimbTreats, placeTreats } from '../../../shared/src/levels/treats';
import { climbsFor } from '../../../game/src/levels/climbLibrary';
import { generateClimbPlatforms, generateRange, mulberry32 } from '../../../shared/src/levels/generator';
import { checkClimb, type ClimbIssue } from '../../../shared/src/levels/reach';
import { climbReach, placementRules, reachParamsFromConfig } from '../../../game/src/levels/reachConfig';
import { PLACEMENT } from '../../../shared/src/config/placementConfig';

// State of the World Generator (dev only), shared by its panel and its scene. The
// working climb is autosaved to localStorage as a draft, so a test-play or a page
// reload never loses edits; "Save" writes it into the repo through the dev server.
// It edits one world's climbs at a time, atlas or endless (picked on the start screen;
// up to CLIMBS_PER_WORLD of each type).

const DRAFT_KEY = 'one-more-step:editor-draft';

// The world being edited (the start world until another is picked or a draft says so).
let editingWorldId = GAME.startWorld;

export function editorWorld() {
  return worldContent(editingWorldId);
}

// A bounce (the mushroom) is selected by its host platform's index (owner, 2026-10-28: an
// object of its own, put on a platform).
// A danger (owner, 2026-10-28) by its place in the climb's danger list; a falling line
// (owner, 2026-10-30) by its place in `fallLines` (kept in height order).
export type Selection = { type: 'platform' | 'wall' | 'treat' | 'text' | 'bounce' | 'danger' | 'fallLine'; index: number } | null;

// The toolbox (owner, 2026-10-22; named by type, 2026-10-25): types that can be added
// anywhere, in the World Generator and while test-playing. A new mover moves sideways;
// its direction is set in its properties.
export type ToolKind = 'standard' | 'mover' | 'leaf' | 'mushroom' | 'trunk' | 'store' | 'anchor' | 'treat' | 'text' | DangerTool | FallTool;
// The dangers, placed by a platform (owner, 2026-10-28): the storm cloud, the chaser bees,
// the wall pusher.
export type DangerTool = 'storm' | 'bees' | 'pusher';
export const DANGER_TOOLS: Record<DangerTool, DangerKind> = { storm: 'punisher', bees: 'chaser', pusher: 'pusher-blocker' };
export const DANGER_NAMES: Record<DangerKind, string> = { punisher: 'Storm cloud', chaser: 'Bees', 'pusher-blocker': 'Pusher' };
// The falling lines (owner, 2026-10-30): where the collapse wave starts and stops.
export type FallTool = 'fallStart' | 'fallStop';
export const FALL_TOOLS: Record<FallTool, FallLineKind> = { fallStart: 'start', fallStop: 'stop' };
export const FALL_LINE_NAMES: Record<FallLineKind, string> = { start: 'Falling start', stop: 'Falling stop' };
export const TOOLS: readonly { kind: ToolKind; label: string; title: string }[] = [
  { kind: 'standard', label: 'Standard', title: 'Standard platform' },
  { kind: 'mover', label: 'Mover', title: 'Moving platform (sideways; up and down in its properties)' },
  { kind: 'leaf', label: 'Temporary', title: 'Temporary leaf: collapses after landing' },
  { kind: 'mushroom', label: 'Bounce', title: 'Bounce: a bouncy mushroom; click a platform (standard or mover) to put it on' },
  { kind: 'trunk', label: 'Wallbounce', title: 'Wallbounce: grab it and jump off (on the side you click nearer, its face into the playable area)' },
  { kind: 'store', label: 'Store', title: "Store platform (the world's shop)" },
  { kind: 'anchor', label: 'Side anchor', title: 'Side anchor: a branch from the left or right edge (the side you click nearer)' },
  { kind: 'treat', label: 'Treat', title: 'Treat (the collectible currency)' },
  { kind: 'text', label: 'Text', title: 'Free text: any spot, size, angle, font and colour (double-click to edit)' },
  { kind: 'storm', label: 'Storm', title: 'Storm cloud: click a platform where it waits (above it, or beside an end); once triggered it strikes the platform once' },
  { kind: 'bees', label: 'Bees', title: 'Bees: click a platform where they wait (above it, or beside an end); once triggered a bee chases the pet once' },
  { kind: 'pusher', label: 'Pusher', title: 'Wall pusher: click anywhere (it goes in the nearer wall at that height); once triggered it keeps pushing' },
  { kind: 'fallStart', label: 'Falling start', title: 'Falling start: a line across; once the pet passes it, the platforms from it up fall away behind the pet (the collapse wave)' },
  { kind: 'fallStop', label: 'Falling stop', title: 'Falling stop: a line above a Falling start; the platforms from it up stop falling (a breathing room). Needs a Falling start first' },
];

// A new text's look (owner, 2026-10-26).
const NEW_TEXT: Omit<ClimbText, 'x' | 'h'> = { text: 'Text', size: 40, angle: 0, font: 'fredoka', color: '#fff6e6' };
const ANCHOR_WIDTH = 140;

// How much of a hand-placed wallbounce may be buried in its edge (owner, 2026-10-28: always
// on a side). TEMPORARY.
export const WALL_BURY: readonly [number, number] = [0, 0.8];

// The face a side anchor grows from (owner, 2026-10-28: "make the side anchor platform
// anchorable to wall bounce too"): the face of a wallbounce on its side at its height (the
// one standing furthest in; never one set anywhere), else none (the world's edge).
function anchorFace(p: ClimbPlatform, walls: readonly ClimbWall[]): number | undefined {
  const corePer = wallShape().corePerHeight;
  const faces = walls
    .filter((w) => !w.anywhere && wallSide(w) === p.anchor && p.h >= w.bottomH && p.h <= w.topH && wallBury(w, corePer * (w.topH - w.bottomH)) > -0.05)
    .map((w) => w.faceX);
  if (!faces.length) return undefined;
  return p.anchor === 'left' ? Math.max(...faces) : Math.min(...faces);
}

// A side anchor's surface for its side and width: flush with the edge, or with the face of
// a wallbounce at its height (the branch art's bare end on it), as the game draws it.
function snapAnchor(p: ClimbPlatform, walls: readonly ClimbWall[] = []): ClimbPlatform {
  if (!p.anchor) return p;
  const art = editorWorld().platforms.sideAnchor;
  const width = Math.max(60, p.right - p.left);
  const edge = anchorFace(p, walls);
  const from = edge ?? (p.anchor === 'left' ? 0 : WORLD_WIDTH);
  const span = art ? anchorSpan(p.anchor, width, art, WORLD_WIDTH, edge) : p.anchor === 'left' ? { left: from, right: from + width } : { left: from - width, right: from };
  return { ...p, left: Math.round(span.left), right: Math.round(span.right) };
}

// A platform's type by those names (the properties' Type). A bounce isn't one: it is an
// object of its own on a standard platform or a mover (owner, 2026-10-28).
export type TypeName = 'standard' | 'mover' | 'temporary' | 'store' | 'side anchor';
export function typeNameOf(p: ClimbPlatform): TypeName {
  if (p.kind === 'leaf') return 'temporary';
  if (p.kind === 'mover') return 'mover';
  if (p.anchor) return 'side anchor';
  return p.store ? 'store' : 'standard';
}

// The patch that turns platform p into a type, keeping its place (the properties' Type
// and the live editor's Replace, owner 2026-10-27): store a plain one with the shop, a side
// anchor a branch from the nearer edge. A bounce on it stays where a type can carry one
// (standard, mover, side anchor: owner 2026-10-28) and goes with a temporary leaf or a store.
export function typePatch(p: ClimbPlatform, type: TypeName): Partial<ClimbPlatform> {
  switch (type) {
    case 'standard':
      return { kind: 'standard', store: undefined, anchor: undefined };
    case 'mover':
      return { kind: 'mover', store: undefined, anchor: undefined };
    case 'temporary':
      return { kind: 'leaf', mushroom: undefined, store: undefined, anchor: undefined };
    case 'store':
      return { kind: 'standard', mushroom: undefined, store: true, behavior: undefined, anchor: undefined };
    case 'side anchor':
      return { kind: 'standard', store: undefined, behavior: undefined, anchor: p.anchor ?? ((p.left + p.right) / 2 < WORLD_WIDTH / 2 ? 'left' : 'right') };
  }
}

export const TYPE_NAMES: readonly TypeName[] = ['standard', 'mover', 'temporary', 'store', 'side anchor'];

// A bounce's cap width, px, when resized by hand (owner, 2026-10-28). TEMPORARY limits.
export const BOUNCE_WIDTH: readonly [number, number] = [40, 400];

// A bounce's place along its host, kept 10–90% (as the properties keep it).
export function bounceAt(at: number): number {
  return Math.round(Math.min(0.9, Math.max(0.1, at)) * 100) / 100;
}

// A new platform of this type, centred at x (kept inside the world), its top at h.
function makePlatform(tool: Exclude<ToolKind, 'trunk' | 'treat' | 'text' | 'mushroom' | DangerTool | FallTool>, x: number, h: number): ClimbPlatform {
  const at = (w: number) => {
    const c = Math.min(WORLD_WIDTH - w / 2, Math.max(w / 2, x));
    return { left: Math.round(c - w / 2), right: Math.round(c + w / 2), h: Math.round(h) };
  };
  switch (tool) {
    case 'standard':
      return { kind: 'standard', ...at(160) };
    case 'leaf':
      return { kind: 'leaf', ...at(150) };
    case 'mover': {
      const s = at(150);
      const range = (s.left + s.right) / 2 < WORLD_WIDTH / 2 ? Math.min(160, WORLD_WIDTH - s.right) : -Math.min(160, s.left);
      return { kind: 'mover', ...s, mover: { axis: 'x', range: Math.round(range) } };
    }
    case 'store':
      return { kind: 'standard', ...at(220), store: true };
    case 'anchor':
      return snapAnchor({ kind: 'standard', ...at(ANCHOR_WIDTH), anchor: x < WORLD_WIDTH / 2 ? 'left' : 'right' });
  }
}

export interface SaveResult {
  ok: boolean;
  message: string;
}

// What Generate makes (owner, 2026-10-27: set per climb): the floors of each of the
// world's stages before the endless one (0 leaves a stage out), and the store spacing.
// Each stage's treats and wall-bounce gates too (owner, 2026-10-28).
export interface GenerateSetup {
  floors: number[];
  treats: number[];
  walls: number[];
  storeEvery: number;
}

// A stage's wall-bounce gates for a new climb: one per 50 floors, at least two (one each
// side). TEMPORARY.
export function defaultWalls(floors: number): number {
  return floors > 0 ? Math.max(2, Math.round(floors / 50)) : 0;
}

// A stage's treats for a new climb: as many as the placement chances give on average
// (TREATS.placement route + bonus per floor).
export function defaultTreats(floors: number): number {
  return Math.round(floors * (TREATS.placement.route + TREATS.placement.bonus));
}

export const DEFAULT_STAGE_FLOORS = 200;

// A climb's setup as its plan and store spacing say, or the defaults for a stage it
// doesn't have (a new climb: every stage DEFAULT_STAGE_FLOORS, a store every 200 floors).
export function setupOf(climb: Climb | null): GenerateSetup {
  const tiers = editorWorld().tiers;
  const planned = tiers.slice(0, -1);
  const floors = planned.map((t) => {
    if (!climb) return t.platforms ?? DEFAULT_STAGE_FLOORS;
    const p = climb.plan.find((x) => x.tier === t.id);
    return p ? p.to - p.from + 1 : 0;
  });
  // A stage's treats: its count, else the generated treats the climb has there (between
  // its first floor and the next stage's), else the default for its floors.
  const treats = planned.map((t, i) => {
    const p = climb?.plan.find((x) => x.tier === t.id);
    if (!climb || !p) return defaultTreats(floors[i]);
    if (p.treats !== undefined) return p.treats;
    const low = p.from > 1 ? climb.platforms[p.from - 2]?.h ?? 0 : -Infinity;
    const high = climb.platforms[p.to - 1]?.h ?? Infinity;
    return (climb.treats ?? []).filter((tr) => !tr.hand && tr.h > low && tr.h <= high + 400).length;
  });
  // Its wall-bounce gates: its count, else the gates it has, else the default.
  const walls = planned.map((t, i) => {
    const p = climb?.plan.find((x) => x.tier === t.id);
    if (!climb || !p) return defaultWalls(floors[i]);
    return p.walls ?? climb.platforms.slice(p.from - 1, p.to).filter((q) => q.gate === 'wall').length;
  });
  return { floors, treats, walls, storeEvery: climb ? climbStoreEvery(climb, tiers, PLACEMENT.rules.stores.everyFloors) : PLACEMENT.rules.stores.everyFloors };
}

function randomSeed(): number {
  return Math.floor(Math.random() * 1_000_000_000);
}

// The first free climb01 … climb10 of the world's climbs of the type, or null when it
// has all of them.
function nextClimbId(type: ClimbType): string | null {
  const taken = new Set(climbsFor(editorWorld().id, type).map((c) => c.id));
  for (let n = 1; n <= CLIMBS_PER_WORLD; n++) {
    const id = climbFileId(n);
    if (!taken.has(id)) return id;
  }
  return null;
}

export function blankClimb(type: ClimbType): Climb | null {
  const id = nextClimbId(type);
  if (!id) return null;
  const world = editorWorld();
  return { version: 1, world: world.id, id, type, name: `${world.name} ${type} ${id.replace('climb', 'climb ')}`, seed: randomSeed(), plan: planFromFloors(world.tiers, setupOf(null).floors, setupOf(null).treats, setupOf(null).walls), platforms: [], walls: [] };
}

// What to show when nothing else is open: the world's first saved climb, else a new atlas one.
function startingClimb(): Climb {
  const saved = climbsFor(editorWorld().id)[0];
  return saved ? structuredClone(saved) : (blankClimb('atlas') ?? blankClimb('endless')!);
}

class EditorModel {
  climb: Climb;
  selected: Selection = null;
  issues: ClimbIssue[] = [];
  planIssues: string[] = [];
  // Armed toolbox type (null = select and drag), and the last edit's message.
  tool: ToolKind | null = null;
  notice = '';
  // Changes since the climb was opened from or saved to the repo (owner, 2026-10-27:
  // nothing goes to the repo until Save to repo).
  unsaved = false;
  // Remembered view (height at the centre of the screen, and zoom).
  viewH = 400;
  zoom = 0.5;
  private readonly listeners = new Set<() => void>();

  constructor() {
    this.climb = this.loadDraft() ?? startingClimb();
    setActiveWorld(editingWorldId);
    this.planIssues = planProblems(this.climb.plan);
    this.recheck();
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  // Notify the panel and scene. `persist` saves the draft too.
  changed(persist = true): void {
    if (persist) {
      this.unsaved = true;
      this.saveDraft();
    }
    for (const fn of this.listeners) fn();
  }

  // Switch the World Generator to another world: its first saved climb, or a new one.
  setWorld(id: string): void {
    if (id === editingWorldId) return;
    editingWorldId = id;
    setActiveWorld(id);
    this.tool = null;
    this.notice = '';
    const saved = climbsFor(id)[0];
    if (saved) this.open(saved);
    else this.newClimb('atlas');
  }

  // The open climb's type (atlas or endless).
  get climbType(): ClimbType {
    return climbTypeOf(this.climb);
  }

  get worlds() {
    return allWorlds();
  }

  // A new climb of the type, generated from the world's stages; false when the world
  // already has all its climbs of that type.
  newClimb(type: ClimbType): boolean {
    const blank = blankClimb(type);
    if (!blank) {
      this.notice = `${editorWorld().name} already has its ${CLIMBS_PER_WORLD} ${type} climbs. Open one to change it.`;
      this.changed(false);
      return false;
    }
    this.climb = blank;
    this.selected = null;
    this.planIssues = planProblems(this.climb.plan);
    this.generateClimb(setupOf(null));
    return true;
  }

  open(climb: Climb): void {
    this.climb = structuredClone(climb);
    this.selected = null;
    // A saved climb was generated from its own plan: its manual ranges are kept.
    this.lastGeneratedPlan = structuredClone(this.climb.plan);
    this.planIssues = planProblems(this.climb.plan);
    this.recheck();
    // As saved in the repo: nothing to save yet.
    this.unsaved = false;
    this.saveDraft();
    this.changed(false);
  }

  setPlan(plan: TierPlan[]): void {
    this.climb.plan = plan;
    this.planIssues = planProblems(plan);
    this.changed();
  }

  setMeta(patch: Partial<Pick<Climb, 'name' | 'id' | 'seed'>>): void {
    Object.assign(this.climb, patch);
    this.changed();
  }

  // Fill the plan. Manual ranges keep their platforms when their size hasn't changed
  // (unless resetManual), moving with the platform below them; their trunks move too.
  // Auto ranges are regenerated from the seed by the placement rules, with gates sized
  // for every pet (climbReach); their trunks (`generated`) are redone, hand-placed ones kept.
  generate(resetManual = false): void {
    if (this.planIssues.length) return;
    // Hand-placed treats are kept (and move with their range); the rest are generated.
    const handTreats = resetManual ? [] : (this.climb.treats ?? []).filter((t) => t.hand).map((t) => ({ ...t }));
    const previous = resetManual ? undefined : { plan: this.lastGeneratedPlan ?? this.climb.plan, platforms: this.climb.platforms };
    const moves: { oldBelowH: number; oldAboveH: number; delta: number }[] = [];
    const handWalls = this.climb.walls.filter((w) => !w.generated);
    const made = generateClimbPlatforms(this.climb.plan, editorWorld().tiers, this.climb.seed, placementRules(editorWorld()), climbReach(), previous, (m) => moves.push(m), handWalls, { type: climbTypeOf(this.climb) });
    this.climb.platforms = made.platforms;
    for (const m of moves) {
      for (const w of handWalls) {
        if (w.bottomH > m.oldBelowH - 300 && w.bottomH < m.oldAboveH) {
          w.bottomH += m.delta;
          w.topH += m.delta;
        }
      }
      for (const t of handTreats) if (t.h > m.oldBelowH && t.h < m.oldAboveH + 400) t.h += m.delta;
    }
    this.climb.walls = [...handWalls, ...made.walls];
    // Hand-placed dangers stay on their floors (pushers at their heights); generated ones are redone.
    this.climb.dangers = [...(this.climb.dangers ?? []).filter((d) => !d.generated && (isPusher(d) || d.platform <= made.platforms.length)), ...made.dangers];
    if (this.selected?.type === 'wall') this.selected = null;
    this.climb.treats = [...handTreats, ...generateClimbTreats(this.climb.plan, this.climb.platforms, this.climb.seed, TREATS.placement, reachParamsFromConfig())];
    this.lastGeneratedPlan = structuredClone(this.climb.plan);
    if ((this.selected?.type === 'platform' || this.selected?.type === 'bounce') && this.selected.index >= this.climb.platforms.length) this.selected = null;
    this.recheck();
    this.changed();
  }

  // Generate (owner, 2026-10-27, set per climb: each stage's floors and the store
  // spacing; every floor generated, no hand-made stretch): the whole climb made afresh,
  // platforms, wallbounces, treats and dangers; a new layout every time when `newSeed`.
  // Only the draft changes: the repo file is written by Save to repo. Everything is
  // editable afterwards in the live editor.
  generateClimb(setup: GenerateSetup, newSeed = false): void {
    if (newSeed) this.climb.seed = randomSeed();
    const tiers = editorWorld().tiers;
    const plan = planFromFloors(tiers, setup.floors, setup.treats, setup.walls);
    if (plan.length === 0) throw new Error('Give at least one stage some floors.');
    const storeEvery = Math.max(1, Math.round(setup.storeEvery));
    this.climb.storeEvery = storeEvery;
    const made = generateClimbPlatforms(plan, tiers, this.climb.seed, placementRules(editorWorld()), climbReach(), undefined, undefined, [], { storeEvery, reference: plan, type: climbTypeOf(this.climb) });
    this.climb.plan = plan;
    this.climb.platforms = made.platforms;
    this.climb.walls = made.walls;
    this.climb.dangers = made.dangers;
    delete (this.climb as { pushers?: unknown }).pushers;
    this.climb.treats = generateClimbTreats(plan, made.platforms, this.climb.seed, TREATS.placement, reachParamsFromConfig());
    this.lastGeneratedPlan = structuredClone(plan);
    this.planIssues = planProblems(plan);
    this.selected = null;
    this.notice = '';
    this.recheck();
    this.changed();
  }

  // Range generate (owner, 2026-10-25): floors from..to generated afresh, carrying on
  // from the platform below; the platforms (and wallbounces and treats) above move up or
  // down with the new top so they stay joined. Past the last platform the climb grows:
  // the last tier takes the new floors, and the tiers stay as they were.
  generateRange(fromFloor: number, toFloor: number): string | null {
    const pl = this.climb.platforms;
    let from = Math.max(1, Math.round(fromFloor));
    const to = Math.round(toFloor);
    if (!Number.isFinite(from) || !Number.isFinite(to) || to < from) return this.fail('The range should go from a lower floor to a higher one.');
    if (from > pl.length + 1) from = pl.length + 1;
    const tiers = editorWorld().tiers;
    const lastOld = Math.min(to, pl.length); // the last floor replaced (0: none)
    const belowH = from > 1 ? pl[from - 2].h : 0;
    const oldTopH = lastOld >= from ? pl[lastOld - 1].h : belowH;
    const inBand = (h: number) => h > belowH && h <= oldTopH;
    const keptWalls = this.climb.walls.filter((w) => !inBand(w.bottomH));
    const made = generateRange(pl.slice(0, from - 1), from, to, randomSeed(), placementRules(editorWorld()), climbReach(), climbStoreEvery(this.climb, tiers, PLACEMENT.rules.stores.everyFloors), keptWalls, stageAt(this.climb.plan, tiers), climbTypeOf(this.climb));
    const delta = (made.platforms.at(-1)?.h ?? oldTopH) - oldTopH;
    const above = pl.slice(lastOld).map((p) => ({ ...p, h: p.h + delta }));
    this.climb.platforms = [...pl.slice(0, from - 1), ...made.platforms, ...above];
    const shift = <T extends { h: number }>(o: T): T => (o.h > oldTopH ? { ...o, h: o.h + delta } : o);
    this.climb.walls = [...keptWalls.map((w) => (w.bottomH > oldTopH ? { ...w, bottomH: w.bottomH + delta, topH: w.topH + delta } : w)), ...made.walls];
    const treats = (this.climb.treats ?? []).filter((t) => !inBand(t.h)).map(shift);
    const added = placeTreats(this.climb.platforms, from - 1, to, TREATS.placement, mulberry32(randomSeed()), reachParamsFromConfig());
    this.climb.treats = [...treats, ...added];
    // Dangers on the replaced floors go (the range's own come with it); those above shift
    // with their floors' new numbers. Pushers go by the floor they guard (their arm's
    // height less centreAbove): generated ones on the replaced floors go, hand-placed
    // ones stay, and those above move up or down with the floors.
    const grown = made.platforms.length - Math.max(0, lastOld - from + 1);
    const guards = (h: number) => h - PLACEMENT.rules.pushers.centreAbove;
    const dangers = (this.climb.dangers ?? []).filter((d) => !(isPusher(d) && d.generated && inBand(guards(d.h)))).map((d) => (isPusher(d) && guards(d.h) > oldTopH ? { ...d, h: d.h + delta } : d));
    this.climb.dangers = [...renumberDangers(dangers, (n) => (n < from ? n : n > lastOld ? n + grown : null)), ...made.dangers];
    // Past the end: the last tier (and its last range) grows to the new length.
    const length = this.climb.platforms.length;
    const last = this.climb.plan.at(-1);
    if (last && length > last.to) {
      last.to = length;
      last.ranges[last.ranges.length - 1].to = length;
      this.planIssues = planProblems(this.climb.plan);
    }
    this.lastGeneratedPlan = structuredClone(this.climb.plan);
    this.selected = null;
    this.notice = '';
    this.recheck();
    this.changed();
    return null;
  }

  private fail(message: string): string {
    this.notice = message;
    this.changed(false);
    return message;
  }

  // The plan the current platforms were generated from (manual ranges are kept by it).
  private lastGeneratedPlan?: TierPlan[];

  rangeAt(index: number) {
    return rangeOf(this.climb.plan, index + 1);
  }

  // Everything is editable (owner, 2026-10-25); Generate replaces everything, Range
  // generate its range.
  isEditable(index: number): boolean {
    return index >= 0 && index < this.climb.platforms.length;
  }

  // Returns the platform's index afterwards (a height change can renumber it).
  updatePlatform(index: number, patch: Partial<ClimbPlatform>, recheck = true): number {
    if (!this.isEditable(index)) return index;
    let platform = { ...this.climb.platforms[index], ...patch };
    if (platform.kind === 'leaf') delete platform.mushroom;
    if (platform.kind !== 'mover') delete platform.mover;
    else platform.mover ??= { axis: 'x', range: 150 };
    // A store is a plain static standard platform.
    if (!platform.store || platform.kind !== 'standard' || platform.mushroom) delete platform.store;
    // Falling and fading are plain static standard platforms too (hazards.ts).
    if (!platform.behavior || platform.kind !== 'standard' || platform.mushroom || platform.store) delete platform.behavior;
    // A side anchor is a plain standard platform flush with its edge (or a wallbounce's
    // face); it may carry a bounce (owner, 2026-10-28).
    if (!platform.anchor || platform.kind !== 'standard' || platform.store || platform.behavior) delete platform.anchor;
    platform = snapAnchor(platform, this.climb.walls);
    this.climb.platforms[index] = platform;
    // A finished height change keeps the range ordered by height.
    const at = recheck && patch.h !== undefined ? this.settle(index) : index;
    if (recheck) this.recheck();
    this.changed(recheck);
    return at;
  }

  // Replace (owner, 2026-10-27): the platform becomes another type where it stands, so
  // its height and floor number stay (a side anchor still goes flush with its edge).
  replaceType(index: number, type: TypeName): void {
    const p = this.climb.platforms[index];
    if (!p || typeNameOf(p) === type) return;
    this.notice = '';
    this.updatePlatform(index, typePatch(p, type));
  }

  // ---- Free editing in manual ranges (owner, 2026-10-22) ----
  // Platforms are numbered by their order. Inside a manual range the order follows
  // height, so adding, deleting, or moving a platform renumbers its range, and every
  // later number in the plan shifts with it.

  setTool(tool: ToolKind | null): void {
    this.tool = tool;
    this.notice = '';
    this.changed(false);
  }

  // Edits need the platforms to match the plan (generated, no pending plan change).
  private inSync(): boolean {
    return this.planIssues.length === 0 && this.climb.platforms.length === planLength(this.climb.plan);
  }

  // The range a new platform at height h joins: the one holding the first platform above
  // it (the last range above the top).
  rangeForHeight(h: number): ClimbRange | null {
    const index = this.climb.platforms.findIndex((p) => p.h > h);
    const n = index < 0 ? this.climb.platforms.length : index + 1;
    return this.rangeAt(Math.max(0, n - 1))?.range ?? null;
  }

  // The manual range a height falls in: above the platform just before the range and
  // below the one just after it.
  manualRangeAt(h: number): ClimbRange | null {
    const pl = this.climb.platforms;
    for (const tier of this.climb.plan) {
      for (const range of tier.ranges) {
        if (range.mode !== 'manual') continue;
        const below = range.from > 1 ? (pl[range.from - 2]?.h ?? 0) : 0;
        const above = pl[range.to]?.h ?? Infinity;
        if (h > below && h < above) return range;
      }
    }
    return null;
  }

  // Add a toolbox type at (x, h). Returns null, or why it couldn't be added.
  addAt(tool: ToolKind, x: number, h: number): string | null {
    const fail = (message: string) => {
      this.notice = message;
      this.changed(false);
      return message;
    };
    // A bounce or a danger goes by a platform (placeBounce, placeDanger), never on its own.
    if (tool === 'mushroom') return fail('Click a platform (standard or mover) to put the bounce on.');
    if (tool === 'storm' || tool === 'bees') return fail('Click a platform for the danger to wait by.');
    // A pusher goes anywhere (owner, 2026-10-31): in the nearer wall at the height clicked.
    if (tool === 'pusher') {
      this.placePusher(h, x < WORLD_WIDTH / 2 ? 'left' : 'right');
      return null;
    }
    // A falling line needs no platforms (a whole-width line at the height clicked).
    if (tool === 'fallStart' || tool === 'fallStop') return this.placeFallLine(FALL_TOOLS[tool], h);
    if (!this.inSync()) return fail("Generate first: the platforms don't match the plan.");
    const range = this.rangeForHeight(h);
    if (!range) return fail('Generate first.');
    this.notice = '';
    if (tool === 'text') {
      const text: ClimbText = { ...NEW_TEXT, x: Math.round(Math.min(WORLD_WIDTH - 20, Math.max(20, x))), h: Math.round(h) };
      (this.climb.texts ??= []).push(text);
      this.selected = { type: 'text', index: this.climb.texts.length - 1 };
      this.changed();
      return null;
    }
    if (tool === 'treat') {
      const treat: ClimbTreat = { x: Math.round(Math.min(WORLD_WIDTH - 20, Math.max(20, x))), h: Math.round(h), hand: true };
      (this.climb.treats ??= []).push(treat);
      this.selected = { type: 'treat', index: this.climb.treats.length - 1 };
      this.changed();
      return null;
    }
    if (tool === 'trunk') {
      // On the side nearer the click, its face into the playable area, not buried, as tall
      // as the middle of the world's generated sizes (owner, 2026-10-28).
      const [least, most] = placementRules(editorWorld()).gates.wall.height;
      const height = Math.round((least + most) / 2);
      const core = wallShape().corePerHeight * height;
      const wall: ClimbWall = { ...anchoredFace(x < WORLD_WIDTH / 2 ? 'left' : 'right', core, 0), bottomH: Math.round(h - 100), topH: Math.round(h - 100 + height) };
      this.climb.walls.push(wall);
      this.selected = { type: 'wall', index: this.climb.walls.length - 1 };
      this.settleAnchors();
    } else {
      const made = makePlatform(tool, x, h);
      const platform = made.anchor ? snapAnchor(made, this.climb.walls) : made;
      const pl = this.climb.platforms;
      // Numbered by height: in front of the first platform above it.
      let index = pl.findIndex((p) => p.h > platform.h);
      if (index < 0) index = pl.length;
      pl.splice(index, 0, platform);
      this.renumber((n) => (n > index ? n + 1 : n));
      this.shiftPlan(range, 1);
      this.selected = { type: 'platform', index };
    }
    this.recheck();
    this.changed();
    return null;
  }

  // ---- The bounce, an object of its own (owner, 2026-10-28) ----
  // It stands on a standard platform or a mover (GAME_DESIGN.md §7.2), one per platform,
  // at a fraction along its surface (kept 10–90%, as in the properties).

  // Why platform `index` can't carry a bounce, or null.
  bounceHostProblem(index: number): string | null {
    const p = this.climb.platforms[index];
    if (!p) return 'No platform there.';
    if (p.kind === 'leaf') return "A bounce can't go on a temporary leaf.";
    if (p.store) return "A bounce can't go on a store.";
    if (p.behavior) return `A bounce can't go on a ${p.behavior} platform.`;
    return null;
  }

  // Put the bounce on platform `index` at `at` (its own bounce moves there, keeping its
  // size); `width`: the cap's width in px (left out: the bounce's own, else its host's share).
  placeBounce(index: number, at: number, width = this.climb.platforms[index]?.mushroom?.width): string | null {
    const problem = this.bounceHostProblem(index);
    if (problem) return this.refuse(problem);
    this.notice = '';
    this.updatePlatform(index, { mushroom: { at: bounceAt(at), ...(width ? { width: Math.round(width) } : {}) } });
    this.selected = { type: 'bounce', index };
    this.changed(false);
    return null;
  }

  // Move platform `from`'s bounce onto platform `to` at `at`.
  moveBounce(from: number, to: number, at: number): string | null {
    if (from === to) return this.placeBounce(to, at);
    if (!this.climb.platforms[from]?.mushroom) return this.refuse('No bounce there.');
    if (this.climb.platforms[to]?.mushroom) return this.refuse(`#${to + 1} already has a bounce.`);
    const problem = this.bounceHostProblem(to);
    if (problem) return this.refuse(problem);
    const width = this.climb.platforms[from].mushroom?.width;
    this.updatePlatform(from, { mushroom: undefined }, false);
    return this.placeBounce(to, at, width);
  }

  // The bounce's size (owner, 2026-10-28: resized in the live preview): its cap's width in
  // px, kept BOUNCE_WIDTH; it stays centred where it stands.
  resizeBounce(index: number, width: number): void {
    const m = this.climb.platforms[index]?.mushroom;
    if (!m) return;
    this.notice = '';
    this.updatePlatform(index, { mushroom: { ...m, width: Math.round(Math.min(BOUNCE_WIDTH[1], Math.max(BOUNCE_WIDTH[0], width))) } });
    this.selected = { type: 'bounce', index };
    this.changed(false);
  }

  removeBounce(index: number): void {
    if (!this.climb.platforms[index]?.mushroom) return;
    this.notice = '';
    this.updatePlatform(index, { mushroom: undefined });
    this.selected = { type: 'platform', index };
    this.changed(false);
  }

  private refuse(message: string): string {
    this.notice = message;
    this.changed(false);
    return message;
  }

  removePlatform(index: number): void {
    const where = this.rangeAt(index);
    if (!where) return;
    if (where.range.to === where.range.from) {
      this.notice = 'A range needs at least one platform.';
      this.changed(false);
      return;
    }
    this.climb.platforms.splice(index, 1);
    this.renumber((n) => (n === index + 1 ? null : n > index + 1 ? n - 1 : n));
    this.shiftPlan(where.range, -1);
    this.selected = null;
    this.notice = '';
    this.recheck();
    this.changed();
  }

  // Keep a manual range ordered by height after one of its platforms moved; returns
  // the platform's new index (the selection follows it).
  settle(index: number): number {
    const where = this.rangeAt(index);
    if (!where) return index;
    const pl = this.climb.platforms;
    const moved = pl[index];
    const { from, to } = where.range;
    const before = pl.slice(from - 1, to);
    const ordered = [...before].sort((a, b) => a.h - b.h);
    pl.splice(from - 1, ordered.length, ...ordered);
    // The dangers keep to their platforms under the new numbers.
    this.renumber((n) => (n >= from && n <= to ? from + ordered.indexOf(before[n - from]) : n));
    const next = pl.indexOf(moved);
    if ((this.selected?.type === 'platform' || this.selected?.type === 'bounce') && this.selected.index === index) this.selected = { type: this.selected.type, index: next };
    return next;
  }

  // ---- Dangers (owner, 2026-10-28) ----
  // A storm cloud or bees wait by a platform on a side, a pusher in a wall at its own
  // height (owner, 2026-10-31); each acts once its trigger fires (levels/dangers.ts).

  private renumber(map: (floor: number) => number | null): void {
    if (this.climb.dangers?.length) this.climb.dangers = renumberDangers(this.climb.dangers, map);
  }

  // A storm cloud or bees by platform `index` on `side` (one the kind can take: else its
  // first), starting on the kind's placed trigger (DANGERS.placedTrigger).
  placeDanger(kind: PlatformDangerKind, index: number, side: DangerSide): void {
    if (!this.climb.platforms[index]) return;
    const sides = sidesFor(kind);
    this.addDanger({ kind, platform: index + 1, side: sides.includes(side) ? side : sides[0], trigger: { ...DANGERS.placedTrigger[kind] } });
  }

  // A pusher in the `side` wall, its arm's centre at height `h` (owner, 2026-10-31),
  // starting Time visible (DANGERS.placedTrigger).
  placePusher(h: number, side: PusherSide): void {
    this.addDanger({ kind: 'pusher-blocker', h: Math.round(h), side, trigger: { ...DANGERS.placedTrigger['pusher-blocker'] } });
  }

  private addDanger(danger: ClimbDanger): void {
    (this.climb.dangers ??= []).push(danger);
    this.notice = '';
    this.selected = { type: 'danger', index: this.climb.dangers.length - 1 };
    this.changed();
  }

  // A change to danger i: its kind, side, trigger, platform (a floor) or height (a
  // pusher). Changed between a pusher and a cloud or bees it stays where it was: a pusher
  // takes its platform's arm height; a cloud or bees wait by the platform the pusher's
  // arm was over (the nearest by height). A cloud or bees set 'anywhere' (owner,
  // 2026-10-31) wait at `x`, `h`, by default where they were, so choosing it moves nothing.
  updateDanger(i: number, patch: { kind?: DangerKind; side?: DangerSide; trigger?: DangerTrigger; platform?: number; h?: number; x?: number }): void {
    const d = this.climb.dangers?.[i];
    if (!d) return;
    const kind = patch.kind ?? d.kind;
    const trigger = patch.trigger ?? d.trigger;
    const side = patch.side ?? d.side;
    const centreAbove = PLACEMENT.rules.pushers.centreAbove;
    let next: ClimbDanger;
    if (kind === 'pusher-blocker') {
      const h = patch.h ?? (isPusher(d) ? d.h : (this.climb.platforms[d.platform - 1]?.h ?? 0) + centreAbove);
      next = { kind, h: Math.round(h), side: side === 'right' ? 'right' : 'left', trigger };
    } else {
      const platform = patch.platform ?? (isPusher(d) ? this.nearestFloor(d.h - centreAbove) : d.platform);
      const sides = placeableSidesFor(kind);
      next = { kind, platform, side: sides.includes(side) ? side : sides[0], trigger };
      if (next.side === 'anywhere') {
        const was = dangerSpot(d, isPusher(d) ? undefined : this.climb.platforms[d.platform - 1]);
        const own = !isPusher(d) && d.side === 'anywhere' ? d : null;
        next = anywhereAt(next, patch.x ?? own?.x ?? was?.x ?? WORLD_WIDTH / 2, patch.h ?? own?.h ?? was?.h ?? 0);
      }
    }
    this.climb.dangers![i] = next;
    this.selected = { type: 'danger', index: i };
    this.changed();
  }

  // The floor whose top is nearest height h (1 without platforms).
  private nearestFloor(h: number): number {
    let best = 0;
    this.climb.platforms.forEach((p, i) => {
      if (Math.abs(p.h - h) < Math.abs(this.climb.platforms[best].h - h)) best = i;
    });
    return best + 1;
  }

  removeDanger(i: number): void {
    if (!this.climb.dangers?.[i]) return;
    this.climb.dangers.splice(i, 1);
    this.selected = null;
    this.changed();
  }

  // Grow or shrink a range by delta; every later range and tier moves with it.
  private shiftPlan(range: ClimbRange, delta: number): void {
    let after = false;
    for (const tier of this.climb.plan) {
      if (after) {
        tier.from += delta;
        tier.to += delta;
      } else if (tier.ranges.includes(range)) {
        tier.to += delta;
      }
      for (const r of tier.ranges) {
        if (after) {
          r.from += delta;
          r.to += delta;
        } else if (r === range) {
          r.to += delta;
          after = true;
        }
      }
    }
    // The platforms now match the edited plan, so its manual ranges are kept.
    this.lastGeneratedPlan = structuredClone(this.climb.plan);
    this.planIssues = planProblems(this.climb.plan);
  }

  addWall(nearIndex: number): void {
    const p = this.climb.platforms[nearIndex];
    const h = p ? p.h : 0;
    const wall: ClimbWall = { faceX: 600, faceDir: -1, bottomH: Math.round(h - 100), topH: Math.round(h + 500) };
    this.climb.walls.push(wall);
    this.selected = { type: 'wall', index: this.climb.walls.length - 1 };
    this.recheck();
    this.changed();
  }

  // Trunks: hand-placed ones can be moved and deleted; generated ones (an auto range's
  // wall-bounce gate) are redone by Generate.
  isWallEditable(index: number): boolean {
    return !!this.climb.walls[index];
  }

  // A wallbounce is always on a side, its face into the playable area (owner, 2026-10-28):
  // a move (`faceX`) puts it on the side nearer its face, buried by how far in the face
  // stands (WALL_BURY); a resize keeps its side and how much is buried. Side anchors at its
  // height follow its face. One set anywhere (owner, 2026-10-31) stands free: `centreX`
  // moves it (else it keeps its middle); `anywhere: undefined` puts it back on a side.
  updateWall(index: number, patch: Partial<ClimbWall> & { centreX?: number }, recheck = true): void {
    if (!this.isWallEditable(index)) return;
    const before = this.climb.walls[index];
    const { centreX, ...rest } = patch;
    const next: ClimbWall = { ...before, ...rest };
    if (!next.anywhere) delete next.anywhere;
    const corePer = wallShape().corePerHeight;
    const centre = centreX ?? wallCentre(before, corePer * (before.topH - before.bottomH));
    this.climb.walls[index] = next.anywhere
      ? freeWallAt(next, centre, corePer)
      : patch.faceX !== undefined
        ? anchorWallAt(next, patch.faceX, corePer, WALL_BURY)
        : before.anywhere
          ? anchorWallAt(next, centre, corePer, WALL_BURY)
          : reanchorWall(next, before, corePer, WALL_BURY);
    this.settleAnchors();
    if (recheck) this.recheck();
    this.changed(recheck);
  }

  removeWall(index: number): void {
    if (!this.isWallEditable(index)) return;
    this.climb.walls.splice(index, 1);
    this.selected = null;
    this.settleAnchors();
    this.recheck();
    this.changed();
  }

  // Every side anchor flush with its edge or the wallbounce at its height again.
  private settleAnchors(): void {
    this.climb.platforms = this.climb.platforms.map((p) => (p.anchor ? snapAnchor(p, this.climb.walls) : p));
  }

  // Treats: hand-placed ones (in manual ranges) can be moved and deleted; generated
  // ones (auto ranges) are redone by Generate.
  isTreatEditable(index: number): boolean {
    return !!this.climb.treats?.[index];
  }

  updateTreat(index: number, patch: Partial<ClimbTreat>, persist = true): void {
    const treats = this.climb.treats;
    if (!treats?.[index] || !this.isTreatEditable(index)) return;
    const next = { ...treats[index], ...patch };
    treats[index] = { x: Math.round(Math.min(WORLD_WIDTH - 20, Math.max(20, next.x))), h: Math.round(next.h), hand: true };
    this.changed(persist);
  }

  removeTreat(index: number): void {
    if (!this.climb.treats?.[index]) return;
    this.climb.treats.splice(index, 1);
    this.selected = null;
    this.changed();
  }

  // ---- Free text and hazard ranges (owner, 2026-10-26) ----

  updateText(index: number, patch: Partial<ClimbText>, persist = true): void {
    const texts = this.climb.texts;
    if (!texts?.[index]) return;
    const next = { ...texts[index], ...patch };
    texts[index] = { ...next, x: Math.round(next.x), h: Math.round(next.h), size: Math.max(8, Math.min(240, Math.round(next.size))), angle: Math.round(next.angle) % 360 };
    this.changed(persist);
  }

  removeText(index: number): void {
    if (!this.climb.texts?.[index]) return;
    this.climb.texts.splice(index, 1);
    this.selected = null;
    this.changed();
  }

  // ---- The falling lines (owner, 2026-10-30) ----
  // Kept in height order; from the bottom up start, stop, start, stop… (fallLines.ts), so a
  // stop goes only above a start, and a change that breaks the order is refused.

  // A Falling stop can be placed (there is a Falling start).
  get hasFallStart(): boolean {
    return (this.climb.fallLines ?? []).some((l) => l.kind === 'start');
  }

  // Why these lines can't be the climb's, or null.
  fallLinesProblem(lines: readonly FallLine[]): string | null {
    if (lines.some((l) => l.kind === 'stop') && !lines.some((l) => l.kind === 'start')) return 'Place a Falling start first.';
    return fallLineProblems(lines).length ? 'From the bottom up the lines go start, stop, start, stop: a start goes above the last stop, a stop above its start (and below the next start).' : null;
  }

  // Set the lines (sorted), selecting `select` among them; refused (nothing changes) if they break the order.
  private setFallLines(lines: FallLine[], select?: FallLine): string | null {
    const problem = this.fallLinesProblem(lines);
    if (problem) return this.refuse(problem);
    this.notice = '';
    const sorted = sortedLines(lines);
    if (sorted.length) this.climb.fallLines = sorted;
    else delete this.climb.fallLines;
    this.selected = select ? { type: 'fallLine', index: sorted.indexOf(select) } : null;
    this.changed();
    return null;
  }

  placeFallLine(kind: FallLineKind, h: number): string | null {
    const line: FallLine = { kind, h: Math.round(h) };
    return this.setFallLines([...(this.climb.fallLines ?? []), line], line);
  }

  updateFallLine(index: number, h: number): string | null {
    const lines = this.climb.fallLines ?? [];
    if (!lines[index]) return null;
    const line: FallLine = { ...lines[index], h: Math.round(h) };
    return this.setFallLines(lines.map((l, i) => (i === index ? line : l)), line);
  }

  // Deleting a start takes the stop just above it too (a stop needs its start).
  removeFallLine(index: number): void {
    const lines = this.climb.fallLines ?? [];
    if (!lines[index]) return;
    const pairedStop = lines[index].kind === 'start' && lines[index + 1]?.kind === 'stop' ? index + 1 : -1;
    this.setFallLines(lines.filter((_, i) => i !== index && i !== pairedStop));
  }

  select(selection: Selection): void {
    this.selected = selection;
    this.changed(false);
  }

  // Errors only (owner, 2026-10-25: the warnings went; the climb is tested by playing).
  recheck(): void {
    this.issues = checkClimb(this.climb, reachParamsFromConfig(), climbReach()).filter((i) => i.severity === 'error');
  }

  issuesFor(platformNumber: number): ClimbIssue[] {
    return this.issues.filter((i) => i.platform === platformNumber);
  }

  async saveToRepo(): Promise<SaveResult> {
    if (this.planIssues.length) return { ok: false, message: 'Fix the plan first.' };
    if (this.climb.platforms.length === 0) return { ok: false, message: 'Generate first.' };
    try {
      const res = await fetch('/__climbs/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(this.climb) });
      const out = (await res.json()) as { ok: boolean; path?: string; message?: string };
      if (!out.ok) return { ok: false, message: out.message ?? 'Save failed' };
      this.unsaved = false;
      this.saveDraft();
      this.changed(false);
      return { ok: true, message: `Saved ${out.path}` };
    } catch (error) {
      return { ok: false, message: `Save failed: ${String(error)}` };
    }
  }

  private saveDraft(): void {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ climb: this.climb, lastGeneratedPlan: this.lastGeneratedPlan, viewH: this.viewH, zoom: this.zoom, unsaved: this.unsaved }));
    } catch {
      // Draft saving is a convenience; ignore blocked storage.
    }
  }

  private loadDraft(): Climb | null {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return null;
      const draft = JSON.parse(raw) as { climb?: Climb; lastGeneratedPlan?: TierPlan[]; viewH?: number; zoom?: number; unsaved?: boolean };
      if (draft.climb?.version !== 1) return null;
      // A draft of a world that no longer exists, or with tiers its world no longer
      // has, is dropped.
      const world = allWorlds().find((w) => w.id === draft.climb!.world);
      if (!world || !draft.climb.plan.every((t) => world.tiers.some((w) => w.id === t.tier))) return null;
      editingWorldId = world.id;
      this.lastGeneratedPlan = draft.lastGeneratedPlan;
      // An older draft didn't record it: assume it has changes.
      this.unsaved = draft.unsaved !== false;
      if (typeof draft.viewH === 'number') this.viewH = draft.viewH;
      if (typeof draft.zoom === 'number') this.zoom = draft.zoom;
      // A pusher saved by a platform (before 2026-10-31) goes in its wall at that height.
      if (draft.climb.dangers) draft.climb.dangers = upgradeDangers(draft.climb, PLACEMENT.rules.pushers.centreAbove);
      return draft.climb;
    } catch {
      return null;
    }
  }

  // Keep the view in the draft (called by the scene when the view moves).
  rememberView(viewH: number, zoom: number): void {
    this.viewH = viewH;
    this.zoom = zoom;
    this.saveDraft();
  }
}

export const editorModel = new EditorModel();
