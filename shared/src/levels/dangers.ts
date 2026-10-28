import { DANGERS } from '../config/dangerConfig.ts';
import type { StageDanger } from '../content/schema.ts';
import { WORLD_WIDTH, type ClimbPlatform, type ClimbPusher } from './climb.ts';
import type { PusherRules } from './pushers.ts';

// Dangers as objects placed by a platform (owner, 2026-10-28: "change the behavior of the
// dangers into something like a platform that can be manually placed"). A danger is
// anchored to a platform (its floor number) on one of its sides, waits there idle, and
// acts once its trigger fires:
// - `visible` (seconds): once it has been on screen that long in all;
// - `passed`: once the pet stands on a floor above its platform;
// - `touched`: once the pet lands on its platform;
// - `collision`: once the pet, standing on its platform, touches it.
// What it does then is its own (owner: "it depends on the behavior of the danger"): the
// storm cloud gathers over the platform and strikes it once; the bees fly out and chase
// the pet once; the wall pusher's arm starts and keeps pushing (it repeats). They replace
// the storm that came by itself from #800, the bees of a climb's ranges, and the pushers
// placed as their own list. Pure, no Phaser (tests/dangers.test.ts).

export type DangerKind = StageDanger;
export type DangerSide = 'above' | 'left' | 'right';
export type DangerTrigger = { on: 'visible'; seconds: number } | { on: 'passed' } | { on: 'touched' } | { on: 'collision' };
export type DangerTriggerOn = DangerTrigger['on'];
export const DANGER_TRIGGERS: readonly DangerTriggerOn[] = ['visible', 'passed', 'touched', 'collision'];

export interface ClimbDanger {
  kind: DangerKind;
  platform: number; // its platform's floor number (1 = the first platform)
  side: DangerSide;
  trigger: DangerTrigger;
  // Placed by the generator (Generate and Range generate redo these).
  generated?: true;
}

// The sides a kind can take: the pusher comes out of the wall on its platform's left or
// right; the cloud and the bees also above it.
export function sidesFor(kind: DangerKind): readonly DangerSide[] {
  return kind === 'pusher-blocker' ? ['left', 'right'] : ['above', 'left', 'right'];
}

// Where a danger sits idle, its centre (x across, h above the base), and its box.
export function dangerSpot(d: Pick<ClimbDanger, 'kind' | 'side'>, p: Pick<ClimbPlatform, 'left' | 'right' | 'h'>, pushers: Pick<PusherRules, 'centreAbove'>): { x: number; h: number; width: number; height: number } {
  if (d.kind === 'pusher-blocker') {
    const s = DANGERS.spot['pusher-blocker'];
    return { x: d.side === 'left' ? s.width / 2 : WORLD_WIDTH - s.width / 2, h: p.h + pushers.centreAbove, width: s.width, height: s.height };
  }
  const s = DANGERS.spot[d.kind];
  const keep = (x: number) => Math.min(WORLD_WIDTH - DANGERS.edge, Math.max(DANGERS.edge, x));
  if (d.side === 'above') return { x: keep((p.left + p.right) / 2), h: p.h + s.above, width: s.width, height: s.height };
  return { x: keep(d.side === 'left' ? p.left - s.beside : p.right + s.beside), h: p.h + s.besideUp, width: s.width, height: s.height };
}

// Its idle box (the collision trigger and the editor's picking).
export function dangerBox(d: Pick<ClimbDanger, 'kind' | 'side'>, p: Pick<ClimbPlatform, 'left' | 'right' | 'h'>, pushers: Pick<PusherRules, 'centreAbove'>): { left: number; right: number; bottomH: number; topH: number } {
  const s = dangerSpot(d, p, pushers);
  return { left: s.x - s.width / 2, right: s.x + s.width / 2, bottomH: s.h - s.height / 2, topH: s.h + s.height / 2 };
}

// A pusher danger's arm: out of the wall on its side, level with the standing pet's body,
// reaching just past its platform's far edge (owner: "placed at any side", so as far as
// the world is wide). `waitMs` between strokes; it starts when triggered (offset by the
// run's clock then).
export function pusherArm(d: Pick<ClimbDanger, 'side' | 'platform'>, p: Pick<ClimbPlatform, 'left' | 'right' | 'h'>, rules: Pick<PusherRules, 'centreAbove' | 'margin'>, waitMs: number): ClimbPusher {
  const side: -1 | 1 = d.side === 'left' ? -1 : 1;
  const reach = Math.min(WORLD_WIDTH, (side < 0 ? p.right : WORLD_WIDTH - p.left) + rules.margin);
  return { side, h: p.h + rules.centreAbove, reach, floor: d.platform, waitMs, offsetMs: 0 };
}

// What the run saw this frame, for one danger.
export interface DangerFrame {
  dtMs: number;
  visible: boolean; // its idle spot is on screen
  standing: number; // the floor the pet last stood on
  landedOn: number | null; // the floor the pet landed on this frame, if any
  onPlatform: boolean; // the pet stands on the danger's platform now
  touching: boolean; // the pet's body overlaps the danger's idle box
}

// Whether a danger's trigger fires this frame; `seenMs` is how long it has been on screen
// before this frame (the caller keeps it, adding `dtMs` while visible).
export function triggerFires(d: Pick<ClimbDanger, 'trigger' | 'platform'>, seenMs: number, f: DangerFrame): boolean {
  switch (d.trigger.on) {
    case 'visible':
      return f.visible && seenMs + f.dtMs >= d.trigger.seconds * 1000;
    case 'passed':
      return f.standing > d.platform;
    case 'touched':
      return f.landedOn === d.platform || (f.onPlatform && f.standing === d.platform);
    case 'collision':
      return f.onPlatform && f.touching;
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
// platform went; dangers on a platform that went go too.
export function renumberDangers(dangers: readonly ClimbDanger[], map: (floor: number) => number | null): ClimbDanger[] {
  return dangers.flatMap((d) => {
    const to = map(d.platform);
    return to === null ? [] : [{ ...d, platform: to }];
  });
}
