import { defaultPlan, planProblems, rangeOf, type Climb, type ClimbPlatform, type ClimbWall, type TierPlan } from '../levels/climb';
import { climbsFor } from '../levels/climbLibrary';
import { generateClimbPlatforms } from '../levels/generator';
import { checkClimb, type ClimbIssue } from '../levels/reach';
import { reachParamsFromConfig } from '../levels/reachConfig';

// State of the World Generator (dev only), shared by its panel and its scene. The
// working climb is autosaved to localStorage as a draft, so a test-play or a page
// reload never loses edits; "Save" writes it into the repo through the dev server.

const DRAFT_KEY = 'one-more-step:editor-draft';
export const EDITOR_WORLD = 'world1';

export type Selection = { type: 'platform' | 'wall'; index: number } | null;

export interface SaveResult {
  ok: boolean;
  message: string;
}

function randomSeed(): number {
  return Math.floor(Math.random() * 1_000_000_000);
}

function nextClimbId(): string {
  const taken = new Set(climbsFor(EDITOR_WORLD).map((c) => c.id));
  for (let n = 1; ; n++) {
    const id = `climb-${String(n).padStart(2, '0')}`;
    if (!taken.has(id)) return id;
  }
}

export function blankClimb(): Climb {
  const id = nextClimbId();
  return { version: 1, world: EDITOR_WORLD, id, name: `World 1 ${id.replace('climb-', 'climb ')}`, seed: randomSeed(), plan: defaultPlan(), platforms: [], walls: [] };
}

class EditorModel {
  climb: Climb;
  selected: Selection = null;
  issues: ClimbIssue[] = [];
  planIssues: string[] = [];
  // Remembered view (height at the centre of the screen, and zoom).
  viewH = 400;
  zoom = 0.5;
  private readonly listeners = new Set<() => void>();

  constructor() {
    this.climb = this.loadDraft() ?? blankClimb();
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

  newClimb(): void {
    this.climb = blankClimb();
    this.selected = null;
    this.planIssues = planProblems(this.climb.plan);
    this.generate(true);
  }

  open(climb: Climb): void {
    this.climb = structuredClone(climb);
    this.selected = null;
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

  // Fill the plan. Manual ranges keep their platforms when their numbers haven't
  // changed (unless resetManual), auto ranges are regenerated from the seed.
  generate(resetManual = false): void {
    if (this.planIssues.length) return;
    const previous = resetManual ? undefined : { plan: this.lastGeneratedPlan ?? this.climb.plan, platforms: this.climb.platforms };
    this.climb.platforms = generateClimbPlatforms(this.climb.plan, this.climb.seed, reachParamsFromConfig(), previous);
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
    this.climb.platforms[index] = platform;
    if (recheck) this.recheck();
    this.changed(recheck);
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

  updateWall(index: number, patch: Partial<ClimbWall>, recheck = true): void {
    this.climb.walls[index] = { ...this.climb.walls[index], ...patch };
    if (recheck) this.recheck();
    this.changed(recheck);
  }

  removeWall(index: number): void {
    this.climb.walls.splice(index, 1);
    this.selected = null;
    this.recheck();
    this.changed();
  }

  select(selection: Selection): void {
    this.selected = selection;
    this.changed(false);
  }

  recheck(): void {
    this.issues = checkClimb(this.climb, reachParamsFromConfig());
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
