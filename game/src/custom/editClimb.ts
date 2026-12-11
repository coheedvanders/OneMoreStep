// Hand edits to a custom climb in the maker's builder (owner, 2026-12-11: the World Builder's way
// of editing, made for fingers): platforms, movers, leaves, mushrooms, trunks and treats added,
// moved and removed. Each edit returns a new climb, or the same one when it isn't allowed.
// Platforms stay numbered from the bottom up, and the stages and dangers follow the numbers.
// No Phaser and no storage, so it can be unit-tested (tests/customClimbs.test.ts).
import { WORLD_WIDTH, type Climb, type ClimbPlatform, type ClimbWall, type TierPlan } from '../../../shared/src/levels/climb.ts';
import { fallLineProblems, sortedLines, type FallLine, type FallLineKind } from '../../../shared/src/levels/fallLines.ts';
import { isPusher, renumberDangers, type ClimbDanger, type DangerSide, type DangerTrigger, type PlatformDangerKind } from '../../../shared/src/levels/dangers.ts';
import { DANGERS } from '../../../shared/src/config/dangerConfig.ts';
import { anchoredFace, anchorWallAt, wallBury, wallSide, type WallSide } from '../../../shared/src/levels/wallAnchor.ts';
import { CUSTOM_CLIMBS } from '../config/customClimbConfig.ts';
import { phraseText } from './phrases.ts';

export type NewPlatform = 'standard' | 'mover' | 'leaf';

const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));
const span = (x: number, width: number) => {
  const left = Math.round(clamp(x - width / 2, 0, WORLD_WIDTH - width));
  return { left, right: left + Math.round(width) };
};
// A sideways mover travels toward the roomier side.
const sweep = (s: { left: number; right: number }) => {
  const range = CUSTOM_CLIMBS.builder.moverRange;
  return Math.round(s.left + s.right < WORLD_WIDTH ? Math.min(range, WORLD_WIDTH - s.right) : -Math.min(range, s.left));
};

// What a layout is (its name aside), for telling whether it has changed since it was cleared.
export function layoutKey(climb: Climb): string {
  // The lines only when there are some, so layouts cleared before they existed stay cleared.
  const text = JSON.stringify([climb.platforms, climb.walls, climb.treats ?? [], climb.dangers ?? [], ...(climb.fallLines?.length ? [climb.fallLines] : [])]);
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return `${(hash >>> 0).toString(36)}-${text.length}`;
}

// The stages after `delta` floors came or went at floor `at`.
function resizePlan(plan: readonly TierPlan[], at: number, delta: number): TierPlan[] {
  let hit = plan.findIndex((t) => at <= t.to);
  if (hit < 0) hit = plan.length - 1;
  let next = 1;
  return plan.flatMap((tier, i) => {
    const count = tier.to - tier.from + 1 + (i === hit ? delta : 0);
    if (count <= 0) return [];
    const from = next;
    next += count;
    return [{ ...tier, from, to: next - 1, ranges: [{ from, to: next - 1, mode: 'auto' as const }] }];
  });
}

// ---- Words on a platform: a preset phrase standing over it, kept with it as it changes ----

type Spot = { left: number; right: number; h: number };

// Where a platform's words stand: over its middle, kept wholly on the screen.
function textSpot(p: Spot, id: string): { x: number; h: number } {
  const { size, lift, letterWidth } = CUSTOM_CLIMBS.builder.words;
  const half = Math.min(WORLD_WIDTH / 2, ((phraseText(id)?.length ?? 0) * size * letterWidth) / 2);
  return { x: Math.round(clamp((p.left + p.right) / 2, half, WORLD_WIDTH - half)), h: Math.round(p.h + lift) };
}

const standsOn = (t: { text: string; x: number; h: number }, p: Spot) => {
  const spot = textSpot(p, t.text);
  return Math.abs(t.x - spot.x) <= 1 && Math.abs(t.h - spot.h) <= 1;
};

// The phrase id on a platform, or null.
export function platformWords(climb: Climb, index: number): string | null {
  const p = climb.platforms[index];
  return (p && climb.texts?.find((t) => standsOn(t, p))?.text) || null;
}

// A platform's words given, changed or (null) taken away.
export function setWords(climb: Climb, index: number, id: string | null): Climb {
  const p = climb.platforms[index];
  if (!p || platformWords(climb, index) === id || (id && !phraseText(id))) return climb;
  const { size, font, color } = CUSTOM_CLIMBS.builder.words;
  const others = (climb.texts ?? []).filter((t) => !standsOn(t, p));
  return { ...climb, texts: id ? [...others, { text: id, ...textSpot(p, id), size, angle: 0, font, color }] : others };
}

// The words after platforms changed: each pair is a platform before and after (null: removed).
function carryWords(climb: Climb, pairs: readonly (readonly [Spot, Spot | null])[]): Climb['texts'] {
  if (!climb.texts?.length) return climb.texts;
  return climb.texts.flatMap((t) => {
    const pair = pairs.find(([was]) => standsOn(t, was));
    if (!pair) return [t];
    return pair[1] ? [{ ...t, ...textSpot(pair[1], t.text) }] : [];
  });
}

// Where a platform at this height sits among the others.
function placeFor(platforms: readonly ClimbPlatform[], h: number): number {
  const above = platforms.findIndex((p) => p.h > h);
  return above < 0 ? platforms.length : above;
}

export function addPlatform(climb: Climb, kind: NewPlatform, x: number, h: number): { climb: Climb; index: number } {
  if (climb.platforms.length >= CUSTOM_CLIMBS.maxFloors) return { climb, index: -1 };
  const s = { ...span(x, CUSTOM_CLIMBS.builder.widths[kind]), h: Math.round(Math.max(CUSTOM_CLIMBS.builder.minHeight, h)) };
  const made: ClimbPlatform = kind === 'mover' ? { kind, ...s, mover: { axis: 'x', range: sweep(s) } } : { kind, ...s };
  const index = placeFor(climb.platforms, made.h);
  const platforms = [...climb.platforms.slice(0, index), made, ...climb.platforms.slice(index)];
  const dangers = renumberDangers(climb.dangers ?? [], (n) => (n > index ? n + 1 : n));
  return { climb: { ...climb, platforms, dangers, plan: resizePlan(climb.plan, index + 1, 1) }, index };
}

export function removePlatform(climb: Climb, index: number): Climb {
  if (!climb.platforms[index] || climb.platforms.length <= CUSTOM_CLIMBS.minFloors) return climb;
  const platforms = climb.platforms.filter((_, i) => i !== index);
  const floor = index + 1;
  const dangers = renumberDangers(climb.dangers ?? [], (n) => (n === floor ? null : n > floor ? n - 1 : n));
  return { ...climb, platforms, dangers, texts: carryWords(climb, [[climb.platforms[index], null]]), plan: resizePlan(climb.plan, floor, -1) };
}

// The platform's middle moved to x, its top to h; it takes its new number by height.
export function movePlatform(climb: Climb, index: number, x: number, h: number): { climb: Climb; index: number } {
  const old = climb.platforms[index];
  if (!old) return { climb, index: -1 };
  const width = old.right - old.left;
  const { gate: _gate, ...rest } = old;
  const at = old.anchor ? (x < WORLD_WIDTH / 2 ? { left: 0, right: width, anchor: 'left' as const } : { left: WORLD_WIDTH - width, right: WORLD_WIDTH, anchor: 'right' as const }) : span(x, width);
  const moved: ClimbPlatform = { ...rest, ...at, h: Math.round(Math.max(CUSTOM_CLIMBS.builder.minHeight, h)) };
  if (moved.mover?.axis === 'x') moved.mover = { axis: 'x', range: sweep(moved) };
  const others = climb.platforms.filter((_, i) => i !== index);
  // Still between its neighbours: it keeps its number.
  const stays = (index === 0 || others[index - 1].h <= moved.h) && (index === others.length || others[index].h >= moved.h);
  const to = stays ? index : placeFor(others, moved.h);
  const platforms = [...others.slice(0, to), moved, ...others.slice(to)];
  const from = index + 1;
  const dest = to + 1;
  const dangers = renumberDangers(climb.dangers ?? [], (n) => (n === from ? dest : n > from && n <= dest ? n - 1 : n >= dest && n < from ? n + 1 : n));
  return { climb: { ...climb, platforms, dangers, texts: carryWords(climb, [[old, moved]]) }, index: to };
}

function replace(climb: Climb, index: number, platform: ClimbPlatform): Climb {
  return { ...climb, platforms: climb.platforms.map((p, i) => (i === index ? platform : p)) };
}

export function resizePlatform(climb: Climb, index: number, steps: number): Climb {
  const old = climb.platforms[index];
  if (!old) return climb;
  const { widthStep, widthRange } = CUSTOM_CLIMBS.builder;
  const width = clamp(old.right - old.left + steps * widthStep, widthRange[0], widthRange[1]);
  const at = old.anchor === 'left' ? { left: 0, right: width } : old.anchor === 'right' ? { left: WORLD_WIDTH - width, right: WORLD_WIDTH } : span((old.left + old.right) / 2, width);
  const { gate: _gate, ...rest } = old;
  const sized: ClimbPlatform = { ...rest, ...at };
  if (sized.mover?.axis === 'x') sized.mover = { axis: 'x', range: sweep(sized) };
  return { ...replace(climb, index, sized), texts: carryWords(climb, [[old, sized]]) };
}

// A mover turned from side to side into up and down, and back.
export function turnMover(climb: Climb, index: number): Climb {
  const old = climb.platforms[index];
  if (!old?.mover) return climb;
  return replace(climb, index, { ...old, mover: old.mover.axis === 'x' ? { axis: 'y', range: CUSTOM_CLIMBS.builder.moverRange } : { axis: 'x', range: sweep(old) } });
}

// A ledge, mover or leaf made into another of the three. A shop or a side branch stays what it is.
export function setKind(climb: Climb, index: number, kind: NewPlatform): Climb {
  const old = climb.platforms[index];
  if (!old || old.store || old.anchor || old.kind === kind) return climb;
  const { mover: _mover, behavior, mushroom, gate: _gate, ...rest } = old;
  const made: ClimbPlatform = { ...rest, kind };
  if (kind === 'mover') made.mover = { axis: 'x', range: sweep(old) };
  if (mushroom && kind !== 'leaf') made.mushroom = mushroom;
  if (behavior && kind === 'standard' && !mushroom) made.behavior = behavior;
  return replace(climb, index, made);
}

// Whether a platform can fall or fade: a plain ledge only (as in the World Builder).
export const canBehave = (p: ClimbPlatform) => p.kind === 'standard' && !p.mover && !p.mushroom && !p.store && !p.anchor;

export function setBehavior(climb: Climb, index: number, behavior: ClimbPlatform['behavior'] | null): Climb {
  const old = climb.platforms[index];
  if (!old || !canBehave(old) || (old.behavior ?? null) === (behavior ?? null)) return climb;
  const { behavior: _behavior, gate: _gate, ...rest } = old;
  return replace(climb, index, behavior ? { ...rest, behavior } : rest);
}

// How far a mover travels, a step more or less; sideways it stays on the screen.
export function resizeTravel(climb: Climb, index: number, steps: number): Climb {
  const old = climb.platforms[index];
  if (!old?.mover) return climb;
  const { widthStep, widthRange } = CUSTOM_CLIMBS.builder;
  const { axis, range } = old.mover;
  const way = range < 0 ? -1 : 1;
  const room = axis === 'y' ? widthRange[1] : way > 0 ? WORLD_WIDTH - old.right : old.left;
  const far = Math.round(clamp(Math.abs(range) + steps * widthStep, Math.min(widthStep, room), Math.max(0, room)));
  return far === Math.abs(range) ? climb : replace(climb, index, { ...old, mover: { axis, range: way * far } });
}

// A mushroom put on a platform at `x`, or taken off. Leaves and shop platforms take none.
export function toggleMushroom(climb: Climb, index: number, x: number): Climb {
  const old = climb.platforms[index];
  if (!old || old.kind === 'leaf' || old.store) return climb;
  const { mushroom, behavior: _behavior, gate: _gate, ...rest } = old;
  if (mushroom) return replace(climb, index, rest);
  const at = Math.round(clamp((x - old.left) / (old.right - old.left), 0.1, 0.9) * 100) / 100;
  return replace(climb, index, { ...rest, mushroom: { at } });
}

// A trunk on the side nearer x, standing from a little under h. `core`: its width per px of
// height, from the world's trunk art (the game passes it in).
export function addWall(climb: Climb, x: number, h: number, core: number): { climb: Climb; index: number } {
  const height = CUSTOM_CLIMBS.builder.trunkHeight;
  const bottomH = Math.round(Math.max(0, h - height / 4));
  const wall: ClimbWall = { ...anchoredFace(x < WORLD_WIDTH / 2 ? 'left' : 'right', core * height, 0), bottomH, topH: bottomH + height };
  return { climb: { ...climb, walls: [...climb.walls, wall] }, index: climb.walls.length };
}

export function moveWall(climb: Climb, index: number, x: number, bottom: number, core: number): Climb {
  const old = climb.walls[index];
  if (!old) return climb;
  const bottomH = Math.round(Math.max(0, bottom));
  const { generated: _generated, anywhere: _anywhere, ...rest } = old;
  const wall = anchorWallAt({ ...rest, bottomH, topH: bottomH + (old.topH - old.bottomH) }, x, core, CUSTOM_CLIMBS.builder.trunkBury);
  return { ...climb, walls: climb.walls.map((w, i) => (i === index ? wall : w)) };
}

// A trunk's side, height off the ground, size, or how much of it sits in the wall. Its width
// follows its size, so it is set against its wall again.
export function setTrunk(climb: Climb, index: number, change: { side?: WallSide; bottomH?: number; height?: number; bury?: number }, core: number): Climb {
  const old = climb.walls[index];
  if (!old) return climb;
  const { trunkHeights, trunkBury } = CUSTOM_CLIMBS.builder;
  const height = Math.round(clamp(change.height ?? old.topH - old.bottomH, trunkHeights[0], trunkHeights[1]));
  const bottomH = Math.round(Math.max(0, change.bottomH ?? old.bottomH));
  const bury = clamp(change.bury ?? wallBury(old, core * (old.topH - old.bottomH)), trunkBury[0], trunkBury[1]);
  const { generated: _generated, anywhere: _anywhere, ...rest } = old;
  const wall: ClimbWall = { ...rest, ...anchoredFace(change.side ?? wallSide(old), core * height, bury), bottomH, topH: bottomH + height };
  return { ...climb, walls: climb.walls.map((w, i) => (i === index ? wall : w)) };
}

// Where a danger waits (a cloud or bees by their platform; a pusher: its wall and height) and
// what sets it off.
export function setDanger(climb: Climb, index: number, change: { side?: DangerSide; h?: number; trigger?: DangerTrigger }): Climb {
  const old = climb.dangers?.[index];
  if (!old) return climb;
  const { generated: _generated, ...kept } = old;
  let next = { ...kept } as ClimbDanger;
  if (change.trigger) next.trigger = change.trigger;
  if (isPusher(next)) {
    if (change.side === 'left' || change.side === 'right') next.side = change.side;
    if (change.h !== undefined) next.h = Math.round(Math.max(CUSTOM_CLIMBS.builder.minHeight, change.h));
  } else if (change.side) {
    const { x: _x, h: _h, ...rest } = next;
    next = { ...rest, side: change.side };
  }
  return { ...climb, dangers: climb.dangers!.map((d, i) => (i === index ? next : d)) };
}

// ---- The falling lines (as the World Builder's: from the bottom up start, stop, start, stop…) ----

export type LineProblem = 'needStart' | 'order';

// The climb with these lines, and where `line` is among them; unchanged when they break the order.
function withLines(climb: Climb, lines: FallLine[], line: FallLine): { climb: Climb; index: number; problem: LineProblem | null } {
  const problem: LineProblem | null = !lines.some((l) => l.kind === 'start') ? 'needStart' : fallLineProblems(lines).length ? 'order' : null;
  if (problem) return { climb, index: -1, problem };
  const sorted = sortedLines(lines);
  return { climb: { ...climb, fallLines: sorted }, index: sorted.indexOf(line), problem };
}

const lineHeight = (h: number) => Math.round(Math.max(CUSTOM_CLIMBS.builder.minHeight, h));

export function addFallLine(climb: Climb, kind: FallLineKind, h: number) {
  const line: FallLine = { kind, h: lineHeight(h) };
  return withLines(climb, [...(climb.fallLines ?? []), line], line);
}

export function moveFallLine(climb: Climb, index: number, h: number) {
  const lines = climb.fallLines ?? [];
  if (!lines[index]) return { climb, index: -1, problem: null };
  const line: FallLine = { ...lines[index], h: lineHeight(h) };
  return withLines(climb, lines.map((l, i) => (i === index ? line : l)), line);
}

// A start takes the stop above it too (a stop needs its start).
export function removeFallLine(climb: Climb, index: number): Climb {
  const lines = climb.fallLines ?? [];
  if (!lines[index]) return climb;
  const paired = lines[index].kind === 'start' && lines[index + 1]?.kind === 'stop' ? index + 1 : -1;
  const kept = lines.filter((_, i) => i !== index && i !== paired);
  const { fallLines: _lines, ...rest } = climb;
  return kept.length ? { ...climb, fallLines: kept } : rest;
}

export function removeWall(climb: Climb, index: number): Climb {
  return { ...climb, walls: climb.walls.filter((_, i) => i !== index) };
}

// The ruler (as the World Builder's Shift + click): the sideways gap between the nearest ends
// (below zero: they overlap by that much), the rise from the first top to the second, and the
// straight line from top centre to top centre.
export function platformDistance(a: { left: number; right: number; h: number }, b: { left: number; right: number; h: number }): { gap: number; rise: number; apart: number } {
  const gap = Math.max(b.left - a.right, a.left - b.right);
  const rise = b.h - a.h;
  return { gap: Math.round(gap), rise: Math.round(rise), apart: Math.round(Math.hypot((b.left + b.right) / 2 - (a.left + a.right) / 2, rise)) };
}

// The gap between two floors given to every floor above the higher one: each sits the same rise
// over the one below, and the same sideways gap to the side it was already on (the other side
// when that would leave the screen). Side branches stay on their wall. Trunks, treats and
// dangers move with the floor they were by. The same climb when there is nothing to change.
export function applyGap(climb: Climb, one: number, other: number): Climb {
  const old = climb.platforms;
  const low = old[Math.min(one, other)];
  const top = Math.max(one, other);
  const high = old[top];
  if (!low || !high || one === other || top >= old.length - 1) return climb;
  const { gap, rise } = platformDistance(low, high);
  if (rise <= 0) return climb;
  const middle = (p: { left: number; right: number }) => (p.left + p.right) / 2;
  const platforms = old.slice(0, top + 1);
  for (let i = top + 1; i < old.length; i++) {
    const { gate: _gate, ...was } = old[i];
    const prev = platforms[i - 1];
    const width = was.right - was.left;
    let left = was.left;
    if (!was.anchor) {
      const right = middle(was) === middle(old[i - 1]) ? i % 2 === 0 : middle(was) > middle(old[i - 1]);
      const beside = (toRight: boolean) => (toRight ? prev.right + gap : prev.left - gap - width);
      const fits = (x: number) => x >= 0 && x + width <= WORLD_WIDTH;
      left = Math.round(fits(beside(right)) ? beside(right) : fits(beside(!right)) ? beside(!right) : clamp(beside(right), 0, WORLD_WIDTH - width));
    }
    const moved: ClimbPlatform = { ...was, left, right: left + width, h: prev.h + rise };
    if (moved.mover?.axis === 'x') moved.mover = { axis: 'x', range: sweep(moved) };
    platforms.push(moved);
  }
  // How far the floor by a height went (nothing at or below the higher of the two).
  const shift = (h: number) => {
    const i = placeFor(old, h) - 1;
    return i > top ? { x: middle(platforms[i]) - middle(old[i]), h: platforms[i].h - old[i].h } : { x: 0, h: 0 };
  };
  const margin = CUSTOM_CLIMBS.builder.treatMargin;
  const fallLines = climb.fallLines?.map((line) => {
    const i = placeFor(old, line.h) - 1;
    if (i < top) return line;
    const next = old[i + 1];
    const h = next ? platforms[i].h + ((line.h - old[i].h) / (next.h - old[i].h || 1)) * (platforms[i + 1].h - platforms[i].h) : platforms[i].h + (line.h - old[i].h);
    return { ...line, h: Math.round(h) };
  });
  const walls = climb.walls.map((w) => ({ ...w, bottomH: w.bottomH + shift(w.bottomH).h, topH: w.topH + shift(w.bottomH).h }));
  const treats = (climb.treats ?? []).map((t) => {
    const by = shift(t.h);
    // A treat stays with its floor, even one that was far above it before the floors closed up.
    const i = placeFor(old, t.h) - 1;
    const h = i > top ? Math.min(t.h + by.h, platforms[i].h + rise) : t.h;
    return { ...t, x: Math.round(clamp(t.x + by.x, margin, WORLD_WIDTH - margin)), h: Math.round(h) };
  });
  const dangers = (climb.dangers ?? []).map((d) => {
    if (isPusher(d)) return { ...d, h: Math.round(d.h + shift(d.h - 1).h) };
    return d.h === undefined ? d : { ...d, h: Math.round(d.h + shift(d.h).h) };
  });
  const texts = carryWords(climb, old.slice(top + 1).map((p, i) => [p, platforms[top + 1 + i]] as const));
  return { ...climb, platforms, walls, treats, ...(fallLines ? { fallLines } : {}), dangers, texts };
}

// ---- Dangers: a storm cloud or bees waiting by a platform, a pusher in a wall ----

export function addDanger(climb: Climb, kind: PlatformDangerKind, platformIndex: number): Climb {
  const floor = platformIndex + 1;
  const dangers = climb.dangers ?? [];
  if (!climb.platforms[platformIndex] || dangers.some((d) => d.kind === kind && 'platform' in d && d.platform === floor)) return climb;
  return { ...climb, dangers: [...dangers, { kind, platform: floor, side: 'above', trigger: { ...DANGERS.placedTrigger[kind] } }] };
}

const wallSideAt = (x: number) => (x < WORLD_WIDTH / 2 ? ('left' as const) : ('right' as const));

export function addPusher(climb: Climb, x: number, h: number): Climb {
  const pusher: ClimbDanger = { kind: 'pusher-blocker', h: Math.round(Math.max(CUSTOM_CLIMBS.builder.minHeight, h)), side: wallSideAt(x), trigger: { ...DANGERS.placedTrigger['pusher-blocker'] } };
  return { ...climb, dangers: [...(climb.dangers ?? []), pusher] };
}

// A pusher goes where it is dropped; a cloud or bees to the platform nearest there.
export function moveDanger(climb: Climb, index: number, x: number, h: number): Climb {
  const old = climb.dangers?.[index];
  if (!old) return climb;
  let moved: ClimbDanger;
  if (isPusher(old)) moved = { ...old, h: Math.round(Math.max(CUSTOM_CLIMBS.builder.minHeight, h)), side: wallSideAt(x) };
  else {
    const away = (p: ClimbPlatform) => Math.hypot((p.left + p.right) / 2 - x, p.h - h);
    const near = climb.platforms.reduce((best, p, i) => (away(p) < away(climb.platforms[best]) ? i : best), 0);
    const { x: _x, h: _h, generated: _generated, ...rest } = old;
    moved = { ...rest, platform: near + 1, side: 'above' };
  }
  return { ...climb, dangers: climb.dangers!.map((d, i) => (i === index ? moved : d)) };
}

export function removeDanger(climb: Climb, index: number): Climb {
  return { ...climb, dangers: (climb.dangers ?? []).filter((_, i) => i !== index) };
}

// ---- Treats, against farming ----

export type TreatProblem = 'max' | 'stage' | 'close';

// The floor a treat is on: the highest platform not above it (0 = the starting ground).
export function treatFloor(climb: Pick<Climb, 'platforms'>, h: number): number {
  return placeFor(climb.platforms, h);
}

// A stage's floors and the most treats it may hold: its share of the climb's, and no more than
// fit with the gap between them.
export function treatStages(climb: Pick<Climb, 'plan' | 'platforms' | 'treats'>): { from: number; to: number; limit: number; held: number }[] {
  const { maxPerClimb, floorsApart } = CUSTOM_CLIMBS.treatRules;
  const total = Math.max(1, climb.platforms.length);
  const floors = (climb.treats ?? []).map((t) => treatFloor(climb, t.h));
  return climb.plan.map((stage, i) => {
    const count = stage.to - stage.from + 1;
    const limit = Math.max(1, Math.min(Math.floor((maxPerClimb * count) / total), Math.ceil(count / floorsApart)));
    // The starting ground belongs to the first stage.
    const held = floors.filter((f) => f <= stage.to && (i === 0 || f >= stage.from)).length;
    return { from: stage.from, to: stage.to, limit, held };
  });
}

const stageIndex = (plan: readonly TierPlan[], floor: number) => {
  const at = plan.findIndex((t) => floor <= t.to);
  return at < 0 ? plan.length - 1 : at;
};

// Why a treat can't be at this height (leaving out treat `ignore`, the one being moved), or null.
export function treatProblem(climb: Climb, h: number, ignore = -1): TreatProblem | null {
  const treats = (climb.treats ?? []).filter((_, i) => i !== ignore);
  if (treats.length >= CUSTOM_CLIMBS.treatRules.maxPerClimb) return 'max';
  const floor = treatFloor(climb, h);
  if (treats.some((t) => Math.abs(treatFloor(climb, t.h) - floor) < CUSTOM_CLIMBS.treatRules.floorsApart)) return 'close';
  const stage = treatStages({ ...climb, treats })[stageIndex(climb.plan, floor)];
  return stage && stage.held >= stage.limit ? 'stage' : null;
}

// The treats that break a rule, as their places in the list (a platform moved or removed can
// leave two on neighbouring floors).
export function treatBreaks(climb: Climb): number[] {
  const { maxPerClimb, floorsApart } = CUSTOM_CLIMBS.treatRules;
  const stages = treatStages(climb).map((s) => ({ ...s, held: 0 }));
  const order = (climb.treats ?? []).map((t, i) => ({ i, floor: treatFloor(climb, t.h) })).sort((a, b) => a.floor - b.floor);
  const broken: number[] = [];
  let last = -Infinity;
  let kept = 0;
  for (const { i, floor } of order) {
    const stage = stages[stageIndex(climb.plan, floor)];
    if (kept >= maxPerClimb || floor - last < floorsApart || (stage && stage.held >= stage.limit)) {
      broken.push(i);
      continue;
    }
    last = floor;
    kept++;
    if (stage) stage.held++;
  }
  return broken;
}

// A generated layout's treats brought within the rules, those kept spread over each stage.
export function limitTreats(climb: Climb): Climb {
  const { floorsApart } = CUSTOM_CLIMBS.treatRules;
  const treats = climb.treats ?? [];
  const order = treats.map((t) => ({ t, floor: treatFloor(climb, t.h) })).sort((a, b) => a.floor - b.floor);
  let last = -Infinity;
  const apart = order.filter(({ floor }) => {
    if (floor - last < floorsApart) return false;
    last = floor;
    return true;
  });
  const kept = new Set(
    treatStages(climb).flatMap((stage, s) => {
      const here = apart.filter(({ floor }) => stageIndex(climb.plan, floor) === s);
      if (here.length <= stage.limit) return here.map((x) => x.t);
      return Array.from({ length: stage.limit }, (_, i) => here[Math.floor(((i + 0.5) * here.length) / stage.limit)].t);
    }),
  );
  return { ...climb, treats: treats.filter((t) => kept.has(t)) };
}

function treatAt(x: number, h: number) {
  const margin = CUSTOM_CLIMBS.builder.treatMargin;
  return { x: Math.round(clamp(x, margin, WORLD_WIDTH - margin)), h: Math.round(Math.max(margin, h)), hand: true };
}

export function addTreat(climb: Climb, x: number, h: number): { climb: Climb; index: number } {
  if (treatProblem(climb, treatAt(x, h).h)) return { climb, index: -1 };
  const treats = [...(climb.treats ?? []), treatAt(x, h)];
  return { climb: { ...climb, treats }, index: treats.length - 1 };
}

export function moveTreat(climb: Climb, index: number, x: number, h: number): Climb {
  if (treatProblem(climb, treatAt(x, h).h, index)) return climb;
  return { ...climb, treats: (climb.treats ?? []).map((t, i) => (i === index ? treatAt(x, h) : t)) };
}

export function removeTreat(climb: Climb, index: number): Climb {
  return { ...climb, treats: (climb.treats ?? []).filter((_, i) => i !== index) };
}
