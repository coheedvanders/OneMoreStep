import { allWorlds, GAME, setActiveWorld, worldContent } from '../content/content';
import { climbFileId, CLIMBS_PER_WORLD, defaultPlan, planLength, planProblems, rangeOf, WORLD_WIDTH, type Climb, type ClimbPlatform, type ClimbRange, type ClimbTreat, type ClimbWall, type TierPlan } from '../levels/climb';
import { TREATS } from '../config/abilityConfig';
import { generateClimbTreats } from '../levels/treats';
import { climbsFor } from '../levels/climbLibrary';
import { generateClimbPlatforms } from '../levels/generator';
import { checkClimb, type ClimbIssue } from '../levels/reach';
import { climbReach, reachParamsFromConfig } from '../levels/reachConfig';
import { PLACEMENT } from '../config/placementConfig';

// State of the World Generator (dev only), shared by its panel and its scene. The
// working climb is autosaved to localStorage as a draft, so a test-play or a page
// reload never loses edits; "Save" writes it into the repo through the dev server.
// It edits one world's climbs at a time (picked in the panel; up to CLIMBS_PER_WORLD
// each).

const DRAFT_KEY = 'one-more-step:editor-draft';

// The world being edited (the start world until another is picked or a draft says so).
let editingWorldId = GAME.startWorld;

export function editorWorld() {
  return worldContent(editingWorldId);
}

export type Selection = { type: 'platform' | 'wall' | 'treat'; index: number } | null;

// The toolbox (owner, 2026-10-22): platform types that can be added freely inside
// manual ranges, in the World Generator and while test-playing.
export type ToolKind = 'standard' | 'leaf' | 'moverX' | 'moverY' | 'mushroom' | 'store' | 'trunk' | 'treat';
export const TOOLS: readonly { kind: ToolKind; label: string; title: string }[] = [
  { kind: 'standard', label: 'Platform', title: 'Standard platform' },
  { kind: 'leaf', label: 'Leaf', title: 'Temporary leaf' },
  { kind: 'moverX', label: 'Mover ↔', title: 'Moving platform, sideways' },
  { kind: 'moverY', label: 'Mover ↕', title: 'Moving platform, up and down' },
  { kind: 'mushroom', label: 'Mushroom', title: 'Platform with a bouncy mushroom' },
  { kind: 'store', label: 'Store', title: 'Store platform (the world\'s shop)' },
  { kind: 'trunk', label: 'Wallbounce', title: 'A wallbounce (wall-bounce trunk)' },
  { kind: 'treat', label: 'Treat', title: 'Treat (the collectible currency)' },
];

// A new platform of this type, centred at x (kept inside the world), its top at h.
function makePlatform(tool: Exclude<ToolKind, 'trunk' | 'treat'>, x: number, h: number): ClimbPlatform {
  const at = (w: number) => {
    const c = Math.min(WORLD_WIDTH - w / 2, Math.max(w / 2, x));
    return { left: Math.round(c - w / 2), right: Math.round(c + w / 2), h: Math.round(h) };
  };
  switch (tool) {
    case 'standard':
      return { kind: 'standard', ...at(160) };
    case 'leaf':
      return { kind: 'leaf', ...at(150) };
    case 'moverX': {
      const s = at(150);
      const range = (s.left + s.right) / 2 < WORLD_WIDTH / 2 ? Math.min(160, WORLD_WIDTH - s.right) : -Math.min(160, s.left);
      return { kind: 'mover', ...s, mover: { axis: 'x', range: Math.round(range) } };
    }
    case 'moverY':
      return { kind: 'mover', ...at(150), mover: { axis: 'y', range: 200 } };
    case 'mushroom':
      return { kind: 'standard', ...at(260), mushroom: { at: 0.5 } };
    case 'store':
      return { kind: 'standard', ...at(220), store: true };
  }
}

export interface SaveResult {
  ok: boolean;
  message: string;
}

function randomSeed(): number {
  return Math.floor(Math.random() * 1_000_000_000);
}

// The first free climb01 … climb10 of the world, or null when it has all of them.
function nextClimbId(): string | null {
  const taken = new Set(climbsFor(editorWorld().id).map((c) => c.id));
  for (let n = 1; n <= CLIMBS_PER_WORLD; n++) {
    const id = climbFileId(n);
    if (!taken.has(id)) return id;
  }
  return null;
}

export function blankClimb(): Climb | null {
  const id = nextClimbId();
  if (!id) return null;
  const world = editorWorld();
  return { version: 1, world: world.id, id, name: `${world.name} ${id.replace('climb', 'climb ')}`, seed: randomSeed(), plan: defaultPlan(world.tiers), platforms: [], walls: [] };
}

// What to show when nothing else is open: the world's first saved climb, else a new one.
function startingClimb(): Climb {
  const saved = climbsFor(editorWorld().id)[0];
  return saved ? structuredClone(saved) : blankClimb()!;
}

class EditorModel {
  climb: Climb;
  selected: Selection = null;
  issues: ClimbIssue[] = [];
  planIssues: string[] = [];
  // Armed toolbox type (null = select and drag), and the last edit's message.
  tool: ToolKind | null = null;
  notice = '';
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
    if (persist) this.saveDraft();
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
    else this.newClimb();
  }

  get worlds() {
    return allWorlds();
  }

  newClimb(): void {
    const blank = blankClimb();
    if (!blank) {
      this.notice = `${editorWorld().name} already has its ${CLIMBS_PER_WORLD} climbs. Open one to change it.`;
      this.changed(false);
      return;
    }
    this.climb = blank;
    this.selected = null;
    this.planIssues = planProblems(this.climb.plan);
    this.generate(true);
  }

  open(climb: Climb): void {
    this.climb = structuredClone(climb);
    this.selected = null;
    // A saved climb was generated from its own plan: its manual ranges are kept.
    this.lastGeneratedPlan = structuredClone(this.climb.plan);
    this.planIssues = planProblems(this.climb.plan);
    this.recheck();
    this.changed();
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
    const made = generateClimbPlatforms(this.climb.plan, editorWorld().tiers, this.climb.seed, PLACEMENT.rules, climbReach(), previous, (m) => moves.push(m), handWalls);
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
    if (this.selected?.type === 'wall') this.selected = null;
    this.climb.treats = [...handTreats, ...generateClimbTreats(this.climb.plan, this.climb.platforms, this.climb.seed, TREATS.placement, reachParamsFromConfig())];
    this.lastGeneratedPlan = structuredClone(this.climb.plan);
    if (this.selected?.type === 'platform' && this.selected.index >= this.climb.platforms.length) this.selected = null;
    this.recheck();
    this.changed();
  }

  // The plan the current platforms were generated from (manual ranges are kept by it).
  private lastGeneratedPlan?: TierPlan[];

  rangeAt(index: number) {
    return rangeOf(this.climb.plan, index + 1);
  }

  isEditable(index: number): boolean {
    return this.rangeAt(index)?.range.mode === 'manual';
  }

  updatePlatform(index: number, patch: Partial<ClimbPlatform>, recheck = true): void {
    if (!this.isEditable(index)) return;
    const platform = { ...this.climb.platforms[index], ...patch };
    if (platform.kind === 'leaf') delete platform.mushroom;
    if (platform.kind !== 'mover') delete platform.mover;
    else platform.mover ??= { axis: 'x', range: 150 };
    // A store is a plain static standard platform.
    if (!platform.store || platform.kind !== 'standard' || platform.mushroom) delete platform.store;
    // Falling and fading are plain static standard platforms too (hazards.ts).
    if (!platform.behavior || platform.kind !== 'standard' || platform.mushroom || platform.store) delete platform.behavior;
    this.climb.platforms[index] = platform;
    // A finished height change keeps the range ordered by height.
    if (recheck && patch.h !== undefined) this.settle(index);
    if (recheck) this.recheck();
    this.changed(recheck);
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
    if (!this.inSync()) return fail("Generate first: the platforms don't match the plan.");
    const range = this.manualRangeAt(h);
    if (!range) return fail('Add inside a manual range (the yellow strips).');
    this.notice = '';
    if (tool === 'treat') {
      const treat: ClimbTreat = { x: Math.round(Math.min(WORLD_WIDTH - 20, Math.max(20, x))), h: Math.round(h), hand: true };
      (this.climb.treats ??= []).push(treat);
      this.selected = { type: 'treat', index: this.climb.treats.length - 1 };
      this.changed();
      return null;
    }
    if (tool === 'trunk') {
      const wall: ClimbWall = { faceX: Math.round(x), faceDir: x > WORLD_WIDTH / 2 ? -1 : 1, bottomH: Math.round(h - 100), topH: Math.round(h + 500) };
      this.climb.walls.push(wall);
      this.selected = { type: 'wall', index: this.climb.walls.length - 1 };
    } else {
      const platform = makePlatform(tool, x, h);
      const pl = this.climb.platforms;
      let index = range.from - 1;
      while (index < range.to && pl[index].h <= platform.h) index++;
      pl.splice(index, 0, platform);
      this.shiftPlan(range, 1);
      this.selected = { type: 'platform', index };
    }
    this.recheck();
    this.changed();
    return null;
  }

  removePlatform(index: number): void {
    const where = this.rangeAt(index);
    if (!where || where.range.mode !== 'manual') return;
    if (where.range.to === where.range.from) {
      this.notice = 'A range needs at least one platform.';
      this.changed(false);
      return;
    }
    this.climb.platforms.splice(index, 1);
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
    if (!where || where.range.mode !== 'manual') return index;
    const pl = this.climb.platforms;
    const moved = pl[index];
    const { from, to } = where.range;
    const ordered = pl.slice(from - 1, to).sort((a, b) => a.h - b.h);
    pl.splice(from - 1, ordered.length, ...ordered);
    const next = pl.indexOf(moved);
    if (this.selected?.type === 'platform' && this.selected.index === index) this.selected = { type: 'platform', index: next };
    return next;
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
    const w = this.climb.walls[index];
    return !!w && !w.generated;
  }

  updateWall(index: number, patch: Partial<ClimbWall>, recheck = true): void {
    if (!this.isWallEditable(index)) return;
    this.climb.walls[index] = { ...this.climb.walls[index], ...patch };
    if (recheck) this.recheck();
    this.changed(recheck);
  }

  removeWall(index: number): void {
    if (!this.isWallEditable(index)) return;
    this.climb.walls.splice(index, 1);
    this.selected = null;
    this.recheck();
    this.changed();
  }

  // Treats: hand-placed ones (in manual ranges) can be moved and deleted; generated
  // ones (auto ranges) are redone by Generate.
  isTreatEditable(index: number): boolean {
    return !!this.climb.treats?.[index]?.hand;
  }

  updateTreat(index: number, patch: Partial<ClimbTreat>, persist = true): void {
    const treats = this.climb.treats;
    if (!treats?.[index] || !this.isTreatEditable(index)) return;
    const next = { ...treats[index], ...patch };
    // Moving it out of the manual ranges isn't allowed (Generate would drop it).
    if (this.manualRangeAt(next.h) === null) return;
    treats[index] = { x: Math.round(Math.min(WORLD_WIDTH - 20, Math.max(20, next.x))), h: Math.round(next.h), hand: true };
    this.changed(persist);
  }

  removeTreat(index: number): void {
    if (!this.climb.treats?.[index]) return;
    this.climb.treats.splice(index, 1);
    this.selected = null;
    this.changed();
  }

  select(selection: Selection): void {
    this.selected = selection;
    this.changed(false);
  }

  recheck(): void {
    this.issues = checkClimb(this.climb, reachParamsFromConfig(), climbReach());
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
      return out.ok ? { ok: true, message: `Saved ${out.path}` } : { ok: false, message: out.message ?? 'Save failed' };
    } catch (error) {
      return { ok: false, message: `Save failed: ${String(error)}` };
    }
  }

  private saveDraft(): void {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ climb: this.climb, lastGeneratedPlan: this.lastGeneratedPlan, viewH: this.viewH, zoom: this.zoom }));
    } catch {
      // Draft saving is a convenience; ignore blocked storage.
    }
  }

  private loadDraft(): Climb | null {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return null;
      const draft = JSON.parse(raw) as { climb?: Climb; lastGeneratedPlan?: TierPlan[]; viewH?: number; zoom?: number };
      if (draft.climb?.version !== 1) return null;
      // A draft of a world that no longer exists, or with tiers its world no longer
      // has, is dropped.
      const world = allWorlds().find((w) => w.id === draft.climb!.world);
      if (!world || !draft.climb.plan.every((t) => world.tiers.some((w) => w.id === t.tier && !w.endless))) return null;
      editingWorldId = world.id;
      this.lastGeneratedPlan = draft.lastGeneratedPlan;
      if (typeof draft.viewH === 'number') this.viewH = draft.viewH;
      if (typeof draft.zoom === 'number') this.zoom = draft.zoom;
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
