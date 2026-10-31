import { DANGERS } from '../config/dangerConfig.ts';
import type { Rect, StageDanger } from '../content/schema.ts';
import { surfacePositions, WORLD_WIDTH, type Climb, type ClimbPlatform, type ClimbPusher } from './climb.ts';

// Dangers as objects placed in a climb (owner, 2026-10-28: "change the behavior of the
// dangers into something like a platform that can be manually placed"). The storm cloud
// and the bees are anchored to a platform (its floor number) on one of its sides; the
// wall pusher sits in a side wall at a height of its own, placeable anywhere like a side
// anchor (owner, 2026-10-31). Each waits there idle, and acts once its trigger fires:
// - `visible` (seconds): once it has been on screen that long in all;
// - `passed`: once the pet stands on a floor above its platform (a pusher: once the pet's
//   feet are above its base);
// - `touched`: once the pet lands on its platform (a pusher: on a platform its arm sweeps);
// - `collision`: once the pet, standing on its platform, touches it (a pusher: once the
//   pet touches its base).
// What it does then is its own (owner: "it depends on the behavior of the danger"): the
// storm cloud gathers over the platform and strikes it once; the bees fly out and chase
// the pet once; the wall pusher's arm starts and keeps pushing (it repeats). Pure, no
// Phaser (tests/dangers.test.ts).

export type DangerKind = StageDanger;
export type PlatformDangerKind = Exclude<DangerKind, 'pusher-blocker'>;
// 'anywhere' (owner, 2026-10-31: "bypasses the side rule and lets me place it at any
// position"): a cloud or bees waiting at a spot of their own, still of their platform.
export type DangerSide = 'above' | 'left' | 'right' | 'anywhere';
export type PusherSide = 'left' | 'right';
export type DangerTrigger = { on: 'visible'; seconds: number } | { on: 'passed' } | { on: 'touched' } | { on: 'collision' };
export type DangerTriggerOn = DangerTrigger['on'];
export const DANGER_TRIGGERS: readonly DangerTriggerOn[] = ['visible', 'passed', 'touched', 'collision'];

interface DangerBase {
  trigger: DangerTrigger;
  // Placed by the generator (Generate and Range generate redo these).
  generated?: true;
}

// A storm cloud or bees, by a platform. With side 'anywhere' they wait at `x`, `h` (their
// centre: across, and above the base) instead; the platform still sets the triggers and
// is where the storm strikes (TEMPORARY, owner 2026-10-31).
export interface PlatformDanger extends DangerBase {
  kind: PlatformDangerKind;
  platform: number; // its platform's floor number (1 = the first platform)
  side: DangerSide;
  x?: number;
  h?: number;
}

// A wall pusher (owner, 2026-10-31: "like a side anchor"): in the left or right wall,
// its arm's centre `h` px above the base.
export interface PusherDanger extends DangerBase {
  kind: 'pusher-blocker';
  h: number;
  side: PusherSide;
}

export type ClimbDanger = PlatformDanger | PusherDanger;

export function isPusher(d: Pick<ClimbDanger, 'kind'>): d is PusherDanger {
  return d.kind === 'pusher-blocker';
}

// The sides a kind can take: the pusher is in the left or right wall; the cloud and the
// bees also above their platform.
// The generator's sides (never 'anywhere').
export function sidesFor(kind: DangerKind): readonly DangerSide[] {
  return kind === 'pusher-blocker' ? ['left', 'right'] : ['above', 'left', 'right'];
}

// The sides the World Builder offers: the cloud and the bees also 'anywhere' (owner,
// 2026-10-31; the pusher keeps its wall rule).
export function placeableSidesFor(kind: DangerKind): readonly DangerSide[] {
  return kind === 'pusher-blocker' ? sidesFor(kind) : [...sidesFor(kind), 'anywhere'];
}

// A spot kept inside the playable width (the danger's centre `edge` px from the sides).
function keepIn(x: number): number {
  return Math.min(WORLD_WIDTH - DANGERS.edge, Math.max(DANGERS.edge, x));
}

// A cloud or bees set to wait anywhere, at (x, h) (whole px, inside the playable width).
export function anywhereAt(d: PlatformDanger, x: number, h: number): PlatformDanger {
  return { ...d, side: 'anywhere', x: Math.round(keepIn(x)), h: Math.round(h) };
}

type Spot = { x: number; h: number; width: number; height: number };
type Box = { left: number; right: number; bottomH: number; topH: number };
type At = Pick<ClimbPlatform, 'left' | 'right' | 'h'>;

// Where a danger sits idle, its centre (x across, h above the base), and its size: a
// pusher's base in its wall; the others by `p`, their platform (null without one).
export function dangerSpot(d: ClimbDanger, p: At | undefined): Spot | null {
  if (isPusher(d)) {
    const s = DANGERS.spot['pusher-blocker'];
    return { x: d.side === 'left' ? s.width / 2 : WORLD_WIDTH - s.width / 2, h: d.h, width: s.width, height: s.height };
  }
  const s = DANGERS.spot[d.kind];
  // Anywhere: its own spot (one without a spot yet waits above its platform).
  if (d.side === 'anywhere' && d.x !== undefined && d.h !== undefined) return { x: keepIn(d.x), h: d.h, width: s.width, height: s.height };
  if (!p) return null;
  if (d.side === 'above' || d.side === 'anywhere') return { x: keepIn((p.left + p.right) / 2), h: p.h + s.above, width: s.width, height: s.height };
  return { x: keepIn(d.side === 'left' ? p.left - s.beside : p.right + s.beside), h: p.h + s.besideUp, width: s.width, height: s.height };
}

// Its idle box (the collision trigger and the editor's picking).
export function dangerBox(d: ClimbDanger, p: At | undefined): Box | null {
  const s = dangerSpot(d, p);
  return s && { left: s.x - s.width / 2, right: s.x + s.width / 2, bottomH: s.h - s.height / 2, topH: s.h + s.height / 2 };
}

// The arm's own length (owner, 2026-10-31: "the extension limit should be its own tail
// end"): its art's visible box drawn `2 × halfBand` tall, so fully out its tail is still
// at the wall and it never stretches past itself.
export function pusherArmLength(box: Rect, halfBand: number): number {
  return Math.round(((box[2] - box[0]) * 2 * halfBand) / (box[3] - box[1]));
}

// A pusher danger's arm: out of its wall at its height, fully out exactly `armLength`
// (pusherArmLength). `waitMs` between strokes; it starts when triggered (offset by the
// run's clock then).
export function pusherArm(d: Pick<PusherDanger, 'side' | 'h'>, armLength: number, waitMs: number): ClimbPusher {
  return { side: d.side === 'left' ? -1 : 1, h: d.h, reach: armLength, waitMs, offsetMs: 0 };
}

// Whether the arm, fully out, sweeps the standing room of platform `p` (a pet standing
// there is in its band): the pusher's Platform touched trigger.
export function pusherSweeps(arm: ClimbPusher, p: ClimbPlatform, halfBand: number, bodyHeight: number): boolean {
  const left = arm.side < 0 ? 0 : WORLD_WIDTH - arm.reach;
  const right = arm.side < 0 ? arm.reach : WORLD_WIDTH;
  return surfacePositions(p).some((s) => s.right > left && s.left < right && s.h < arm.h + halfBand && s.h + bodyHeight > arm.h - halfBand);
}

// What the run saw this frame, for one danger.
export interface DangerFrame {
  dtMs: number;
  visible: boolean; // its idle spot is on screen
  standing: number; // the floor the pet last stood on
  landedOn: number | null; // the floor the pet landed on this frame, if any
  onPlatform: boolean; // the pet stands on the danger's platform now (a pusher: on one its arm sweeps)
  touching: boolean; // the pet's body overlaps the danger's idle box
  feetH: number; // the pet's feet, px above the base
}

// Whether a danger's trigger fires this frame; `seenMs` is how long it has been on screen
// before this frame (the caller keeps it, adding `dtMs` while visible).
export function triggerFires(d: ClimbDanger, seenMs: number, f: DangerFrame): boolean {
  switch (d.trigger.on) {
    case 'visible':
      return f.visible && seenMs + f.dtMs >= d.trigger.seconds * 1000;
    case 'passed':
      return isPusher(d) ? f.feetH > d.h + DANGERS.spot['pusher-blocker'].height / 2 : f.standing > d.platform;
    case 'touched':
      return isPusher(d) ? f.onPlatform : f.landedOn === d.platform || (f.onPlatform && f.standing === d.platform);
    case 'collision':
      return isPusher(d) ? f.touching : f.onPlatform && f.touching;
  }
}

// A trigger by a roll in [0, 1), from weights (the generator's mix for a kind).
export function pickTrigger(weights: Readonly<Record<DangerTriggerOn, number>>, roll: number, seconds: number): DangerTrigger {
  const total = DANGER_TRIGGERS.reduce((s, t) => s + weights[t], 0);
  let left = roll * total;
  for (const on of DANGER_TRIGGERS) {
    left -= weights[on];
    if (left < 0) return on === 'visible' ? { on, seconds: Math.round(seconds * 10) / 10 } : { on };
  }
  return { on: 'touched' };
}

// The danger list kept in step when platforms are renumbered (the editor: a platform
// added, removed or moved past another). `map` gives a floor's new number, or null if its
// platform went; dangers on a platform that went go too. Pushers have no platform.
export function renumberDangers(dangers: readonly ClimbDanger[], map: (floor: number) => number | null): ClimbDanger[] {
  return dangers.flatMap((d): ClimbDanger[] => {
    if (isPusher(d)) return [d];
    const to = map(d.platform);
    return to === null ? [] : [{ ...d, platform: to }];
  });
}

// A climb's dangers as they load: a pusher saved by a platform (before 2026-10-31) goes
// in its wall at the height its arm had there (`centreAbove` over that platform's top),
// on the side it had; one whose platform is gone is dropped.
export function upgradeDangers(climb: Pick<Climb, 'platforms' | 'dangers'>, centreAbove: number): ClimbDanger[] | undefined {
  if (!climb.dangers) return undefined;
  return climb.dangers.flatMap((d): ClimbDanger[] => {
    const old = d as PusherDanger & { platform?: number };
    if (!isPusher(d) || typeof old.h === 'number') return [d as ClimbDanger];
    const p = old.platform === undefined ? undefined : climb.platforms[old.platform - 1];
    if (!p) return [];
    const { platform: _platform, ...rest } = old;
    return [{ ...rest, kind: 'pusher-blocker', h: p.h + centreAbove, side: d.side === 'right' ? 'right' : 'left' }];
  });
}
