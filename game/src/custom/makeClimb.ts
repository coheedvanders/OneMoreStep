// Making a custom climb from a draft (owner, 2026-11-13): the world's stages with the draft's
// floors and treats, laid out by the same generator as the World Builder's Generate, then any
// stretches regenerated with their own seeds. Also what the API will accept (its format rules),
// so a draft is checked before the 1,500 treats are asked for. Nothing here touches Phaser or
// the network, so it can be unit-tested (tests/customClimbs.test.ts); the game passes in its
// placement rules and jump model.
import { phraseText, withWords } from './phrases.ts';
import { CUSTOM_CLIMBS } from '../config/customClimbConfig.ts';
import type { WorldTier } from '../../../shared/src/content/schema.ts';
import { plannedTiers, planFromFloors, type Climb, type TierPlan } from '../../../shared/src/levels/climb.ts';
import { isPusher, renumberDangers } from '../../../shared/src/levels/dangers.ts';
import { fallLineProblems } from '../../../shared/src/levels/fallLines.ts';
import { generateClimbPlatforms, generateRange } from '../../../shared/src/levels/generator.ts';
import type { PlacementReach, PlacementRules } from '../../../shared/src/levels/placement.ts';
import type { ReachParams } from '../../../shared/src/levels/reach.ts';
import { stageAt } from '../../../shared/src/levels/stageAllow.ts';
import { type TreatPlacement } from '../../../shared/src/levels/treats.ts';
import type { ClimbDraft } from '../state/climbDrafts.ts';

export interface MakeDeps {
  rules: PlacementRules;
  reach: PlacementReach;
  treats: TreatPlacement;
  reachParams: ReachParams;
}

const NAME = /^[\p{L}\p{N}' !-]+$/u;

// The stages a maker offers: the world's planned stages (its endless one is left out: custom
// climbs are atlas climbs).
export function makerStages(tiers: readonly WorldTier[]): readonly WorldTier[] {
  return plannedTiers(tiers);
}

// A new draft's stage table: about the default floors, split like the world's own stages.
export function defaultRows(tiers: readonly WorldTier[]): { floors: number[]; treats: number[] } {
  const stages = makerStages(tiers);
  const weights = stages.map((t) => Math.max(1, t.platforms ?? 1));
  const sum = weights.reduce((a, b) => a + b, 0);
  const floors = weights.map((w) => Math.max(1, Math.round((CUSTOM_CLIMBS.defaultFloors * w) / sum)));
  return { floors, treats: floors.map((f) => Math.round(f * CUSTOM_CLIMBS.defaultTreatsPerFloor)) };
}

// A number of floors shared among the world's stages as its own climbs are, adding up exactly.
export function splitFloors(tiers: readonly WorldTier[], total: number): { floors: number[]; treats: number[] } {
  const base = defaultRows(tiers).floors;
  const sum = totalFloors(base);
  const wanted = Math.min(CUSTOM_CLIMBS.maxFloors, Math.max(CUSTOM_CLIMBS.minFloors, Math.round(total) || CUSTOM_CLIMBS.defaultFloors));
  const floors = base.map((f) => Math.max(1, Math.floor((f * wanted) / sum)));
  floors[floors.length - 1] += wanted - totalFloors(floors);
  return { floors, treats: floors.map((f) => Math.round(f * CUSTOM_CLIMBS.defaultTreatsPerFloor)) };
}

export function totalFloors(floors: readonly number[]): number {
  return floors.reduce((a, b) => a + Math.max(0, Math.round(b)), 0);
}

// A name tidied as the API does (trimmed, single spaces), or null when it can't be one.
export function tidyName(name: string): string | null {
  const tidy = name.split(' ').filter(Boolean).join(' ');
  return tidy.length >= CUSTOM_CLIMBS.nameMin && tidy.length <= CUSTOM_CLIMBS.nameMax && NAME.test(tidy) ? tidy : null;
}

// What stops a draft being generated or created, in the maker's words; [] when it's fine.
export function draftProblems(draft: Pick<ClimbDraft, 'name' | 'floors'>, forCreate: boolean): string[] {
  const problems: string[] = [];
  const total = totalFloors(draft.floors);
  if (total < CUSTOM_CLIMBS.minFloors || total > CUSTOM_CLIMBS.maxFloors) problems.push(CUSTOM_CLIMBS.copy.floorsRule);
  if (forCreate && !tidyName(draft.name)) problems.push(CUSTOM_CLIMBS.copy.nameRule);
  return problems;
}

export function draftPlan(draft: Pick<ClimbDraft, 'floors' | 'treats'>, tiers: readonly WorldTier[]): TierPlan[] {
  return planFromFloors(tiers, draft.floors, draft.treats);
}

// A climb to build from scratch (owner, 2026-12-12: "no pre generated"): nothing at all, in the
// first stage. It takes the minimum floors to publish.
export function emptyClimb(draft: ClimbDraft, tiers: readonly WorldTier[]): Climb {
  const [first] = draftPlan(draft, tiers);
  const plan: TierPlan[] = [{ ...first, from: 1, to: 0, ranges: [{ from: 1, to: 0, mode: 'auto' }] }];
  return { version: 1, world: draft.world, id: 'custom', type: 'atlas', name: tidyName(draft.name) ?? CUSTOM_CLIMBS.copy.untitled, seed: draft.seed, plan, platforms: [], walls: [], dangers: [], treats: [] };
}

// The draft's climb: the whole layout from its seed, then its regenerated stretches in order.
export function makeCustomClimb(draft: ClimbDraft, tiers: readonly WorldTier[], deps: MakeDeps): Climb {
  // Changed by hand in the builder: that layout is the draft's.
  const edited = draft.edited;
  if (edited && edited.world === draft.world && Array.isArray(edited.platforms)) return { ...edited, name: tidyName(draft.name) ?? CUSTOM_CLIMBS.copy.untitled };
  const plan = draftPlan(draft, tiers);
  const made = generateClimbPlatforms(plan, tiers, draft.seed, deps.rules, deps.reach, undefined, undefined, [], { storeEvery: CUSTOM_CLIMBS.storeEvery, reference: plan, type: 'atlas' });
  let climb: Climb = {
    version: 1,
    world: draft.world,
    id: 'custom',
    type: 'atlas',
    name: tidyName(draft.name) ?? CUSTOM_CLIMBS.copy.untitled,
    seed: draft.seed,
    plan,
    storeEvery: CUSTOM_CLIMBS.storeEvery,
    platforms: made.platforms,
    walls: made.walls,
    dangers: made.dangers,
    // None stored: a challenge's treats are scattered afresh each run (challengeTreats).
    treats: [],
  };
  for (const stretch of draft.regenerated) climb = regenerateFloors(climb, stretch.from, stretch.to, stretch.seed, tiers, deps);
  return climb;
}

// Floors from..to laid out afresh (the World Builder's Range generate, inside the climb only):
// the floors above move up or down with the new top, and the stretch's trunks, treats and dangers
// are made again with it.
export function regenerateFloors(climb: Climb, fromFloor: number, toFloor: number, seed: number, tiers: readonly WorldTier[], deps: MakeDeps): Climb {
  const pl = climb.platforms;
  const from = Math.max(1, Math.round(fromFloor));
  const to = Math.min(pl.length, Math.round(toFloor));
  if (to < from) return climb;
  const belowH = from > 1 ? pl[from - 2].h : 0;
  const oldTopH = pl[to - 1].h;
  const inBand = (h: number) => h > belowH && h <= oldTopH;
  const keptWalls = climb.walls.filter((w) => !inBand(w.bottomH));
  const made = generateRange(pl.slice(0, from - 1), from, to, seed, deps.rules, deps.reach, climb.storeEvery ?? CUSTOM_CLIMBS.storeEvery, keptWalls, stageAt(climb.plan, tiers), 'atlas');
  const delta = (made.platforms.at(-1)?.h ?? oldTopH) - oldTopH;
  const platforms = [...pl.slice(0, from - 1), ...made.platforms, ...pl.slice(to).map((p) => ({ ...p, h: p.h + delta }))];
  const shift = <T extends { h: number }>(o: T): T => (o.h > oldTopH ? { ...o, h: o.h + delta } : o);
  const walls = [...keptWalls.map((w) => (w.bottomH > oldTopH ? { ...w, bottomH: w.bottomH + delta, topH: w.topH + delta } : w)), ...made.walls];
  const treats = (climb.treats ?? []).filter((t) => !inBand(t.h)).map(shift);
  const guards = (h: number) => h - deps.rules.pushers.centreAbove;
  const grown = made.platforms.length - (to - from + 1);
  const dangers = (climb.dangers ?? [])
    .filter((d) => !(isPusher(d) && inBand(guards(d.h))))
    .map((d) => (isPusher(d) && guards(d.h) > oldTopH ? { ...d, h: d.h + delta } : d));
  // A line above the stretch moves with the floors; one inside keeps its share of the way up.
  const stretch = (h: number) => (h > oldTopH ? h + delta : h > belowH ? Math.round(belowH + ((h - belowH) * (oldTopH + delta - belowH)) / (oldTopH - belowH || 1)) : h);
  const fallLines = climb.fallLines?.map((line) => ({ ...line, h: stretch(line.h) }));
  return { ...climb, platforms, walls, treats, ...(fallLines ? { fallLines } : {}), dangers: [...renumberDangers(dangers, (n) => (n < from ? n : n > to ? n + grown : null)), ...made.dangers] };
}

// The API's format rules for a custom climb (api-contract.md "Custom climbs"), checked before
// asking for treats; [] when it would be accepted. A climb's texts are preset phrase ids.
export function uploadProblems(climb: Climb, baseWorldId: string): string[] {
  const problems: string[] = [];
  const width = CUSTOM_CLIMBS.worldWidth;
  if (climb.version !== 1) problems.push('version must be 1');
  if (climb.world !== baseWorldId) problems.push('world must be the base world');
  if (climb.type !== 'atlas') problems.push('type must be atlas');
  if (climb.platforms.length < CUSTOM_CLIMBS.minFloors || climb.platforms.length > CUSTOM_CLIMBS.maxFloors) problems.push('50 to 500 platforms');
  const finite = (n: unknown, max: number) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= max;
  if (climb.platforms.some((p) => !['standard', 'leaf', 'mover'].includes(p.kind) || !finite(p.left, width) || !finite(p.right, width) || !finite(p.h, Number.MAX_VALUE))) problems.push('a platform’s kind or position');
  if (fallLineProblems(climb.fallLines ?? []).length) problems.push('the falling lines');
  if ((climb.dangers ?? []).some((d) => !['punisher', 'chaser', 'pusher-blocker'].includes(d.kind))) problems.push('a danger’s kind');
  if ((climb.texts ?? []).some((t) => !phraseText(t.text))) problems.push('a text must be a phrase from the list');
  if (new TextEncoder().encode(JSON.stringify(climb)).length > 64 * 1024) problems.push('over 64 KB');
  return problems;
}

// A climb from the API, ready to play (Phase 4, 2026-11-14): the same format rules as uploading
// (null when it breaks them), with its phrase ids turned into words; a phrase this build doesn't
// know is left out.
export function climbForPlaying(climb: Climb, baseWorldId: string): Climb | null {
  const known = { ...climb, texts: (climb.texts ?? []).filter((t) => phraseText(t.text)) };
  return uploadProblems(known, baseWorldId).length ? null : withWords(known);
}
