// Dangers placed in a climb (owner, 2026-10-28; the pusher in a wall at its own height
// since 2026-10-31): their triggers, where they wait, the pusher's arm, keeping them on
// their platforms when floors are renumbered, loading older pushers, and the generator's
// wall-bounce count per stage.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { savedWorld } from './savedLayout.ts';
import { PLACEMENT } from '../shared/src/config/placementConfig.ts';
import { defaultPlan, planFromFloors } from '../shared/src/levels/climb.ts';
import { DANGERS } from '../shared/src/config/dangerConfig.ts';
import { anywhereAt, dangerBox, dangerSpot, pickTrigger, placeableSidesFor, pusherArm, pusherArmLength, pusherSweeps, renumberDangers, sidesFor, triggerFires, upgradeDangers, type ClimbDanger, type DangerFrame, type PusherDanger } from '../shared/src/levels/dangers.ts';
import { generateClimbPlatforms } from '../shared/src/levels/generator.ts';
import { assistedReach, momentumReach, riseFor, type PlacementReach } from '../shared/src/levels/placement.ts';
import type { ReachParams } from '../shared/src/levels/reach.ts';
import { pusherZone } from '../shared/src/levels/pushers.ts';
import { validateWorld } from '../shared/src/content/schema.ts';
import { readFileSync } from 'node:fs';

const P: ReachParams = {
  jumpVelocity: 1040, gravity: 2600, runSpeed: 400, bodyWidth: 72, bodyHeight: 116, launchVelocity: 1500,
  capOfHost: 0.5, bodyOfCap: 0.8, mushroomHeightPerHostWidth: 0.5 * 0.9229, trunkCorePerHeight: 431 / 1215, trunkTopInsetPerHeight: 16 / 1215,
  jumpEfficiency: 199 / 208, launchEfficiency: 389 / 433, riseSafety: 0.85, reachSafety: 0.8,
};
const REACH: PlacementReach = { normal: P, momentum: momentumReach(P, 0.5, 600), skill: assistedReach(P, { doubleJumps: 0, skillRise: riseFor(1040, P) }), doubleJump: assistedReach(P, { doubleJumps: 1, skillRise: riseFor(1040, P) }) };
const R = PLACEMENT.rules.pushers;
const world = validateWorld(JSON.parse(readFileSync(new URL('../game/content/worlds/the-sprout-trail/world.json', import.meta.url), 'utf8')), 'world.json');
const frame = (f: Partial<DangerFrame>): DangerFrame => ({ dtMs: 16, visible: false, standing: 0, landedOn: null, onPlatform: false, touching: false, feetH: 0, ...f });
const at = (trigger: ClimbDanger['trigger']): ClimbDanger => ({ kind: 'punisher', platform: 10, side: 'above', trigger });
const pusher = (trigger: ClimbDanger['trigger'], h = 1058): PusherDanger => ({ kind: 'pusher-blocker', h, side: 'left', trigger });

test('triggers: seconds on screen, passed, touched, collision', () => {
  const visible = at({ on: 'visible', seconds: 2 });
  assert.equal(triggerFires(visible, 0, frame({ visible: true })), false);
  assert.equal(triggerFires(visible, 1990, frame({ visible: true })), true, 'its 2 s reached on screen');
  assert.equal(triggerFires(visible, 1990, frame({ visible: false })), false, 'not while off screen');
  const passed = at({ on: 'passed' });
  assert.equal(triggerFires(passed, 0, frame({ standing: 10 })), false, 'standing on it is not passing it');
  assert.equal(triggerFires(passed, 0, frame({ standing: 11 })), true);
  const touched = at({ on: 'touched' });
  assert.equal(triggerFires(touched, 0, frame({ standing: 9 })), false);
  assert.equal(triggerFires(touched, 0, frame({ landedOn: 10, standing: 10, onPlatform: true })), true);
  const collision = at({ on: 'collision' });
  assert.equal(triggerFires(collision, 0, frame({ touching: true })), false, 'only while on its platform');
  assert.equal(triggerFires(collision, 0, frame({ onPlatform: true })), false);
  assert.equal(triggerFires(collision, 0, frame({ onPlatform: true, touching: true })), true);
});

test("a pusher's triggers without a platform (owner, 2026-10-31)", () => {
  const top = 1058 + DANGERS.spot['pusher-blocker'].height / 2;
  assert.equal(triggerFires(pusher({ on: 'visible', seconds: 2 }), 1990, frame({ visible: true })), true);
  assert.equal(triggerFires(pusher({ on: 'passed' }), 0, frame({ feetH: top, standing: 99 })), false, 'feet level with its top');
  assert.equal(triggerFires(pusher({ on: 'passed' }), 0, frame({ feetH: top + 1 })), true, 'feet above its base');
  assert.equal(triggerFires(pusher({ on: 'touched' }), 0, frame({ landedOn: 10, standing: 10 })), false, 'a platform it does not sweep');
  assert.equal(triggerFires(pusher({ on: 'touched' }), 0, frame({ onPlatform: true })), true, 'on a platform its arm sweeps');
  assert.equal(triggerFires(pusher({ on: 'collision' }), 0, frame({ touching: true })), true, 'touching its base, on any platform or none');
  // The sweep: the arm fully out over a platform's standing room.
  const arm = pusherArm(pusher({ on: 'touched' }), 364, 0);
  assert.equal(pusherSweeps(arm, { kind: 'standard', left: 40, right: 200, h: 1000 }, R.halfBand, 116), true);
  assert.equal(pusherSweeps(arm, { kind: 'standard', left: 380, right: 600, h: 1000 }, R.halfBand, 116), false, 'past its length');
  assert.equal(pusherSweeps(arm, { kind: 'standard', left: 40, right: 200, h: 1200 }, R.halfBand, 116), false, 'above its band');
});

test('where they wait: above or beside their platform, a pusher in its wall; kept inside the world', () => {
  const p = { left: 200, right: 400, h: 1000 };
  const bee = (side: 'above' | 'left' | 'right'): ClimbDanger => ({ kind: 'chaser', platform: 1, side, trigger: { on: 'passed' } });
  const above = dangerSpot(at({ on: 'passed' }), p)!;
  assert.equal(above.x, 300);
  assert.ok(above.h > p.h);
  assert.ok(dangerSpot(bee('left'), p)!.x < p.left);
  assert.ok(dangerSpot(bee('right'), p)!.x > p.right);
  const wall = dangerBox({ kind: 'pusher-blocker', h: 700, side: 'right', trigger: { on: 'passed' } }, undefined)!;
  assert.equal(wall.right, 720);
  assert.equal((wall.bottomH + wall.topH) / 2, 700, 'a pusher at its own height, no platform needed');
  assert.equal(dangerSpot(at({ on: 'passed' }), undefined), null, 'a cloud needs its platform');
  const edge = dangerSpot({ kind: 'chaser', platform: 1, side: 'left', trigger: { on: 'passed' } }, { left: 0, right: 100, h: 0 })!;
  assert.ok(edge.x >= 30, 'kept inside');
  assert.deepEqual(sidesFor('pusher-blocker'), ['left', 'right']);
  assert.deepEqual(sidesFor('punisher'), ['above', 'left', 'right']);
});

test("a pusher's arm reaches exactly its own length, its tail at the wall (owner, 2026-10-31)", () => {
  // The Sprout Trail's arm art: visible box 2452 × 566, drawn 84 px tall.
  const length = pusherArmLength(world.pusher!.arm.box, R.halfBand);
  assert.equal(length, Math.round((2452 * 84) / 566));
  const left = pusherArm({ side: 'left', h: 558 }, length, 2000);
  assert.deepEqual([left.side, left.reach, left.h, left.waitMs], [-1, length, 558, 2000]);
  assert.equal(pusherArm({ side: 'right', h: 558 }, length, 2000).side, 1);
  // Fully out it sweeps from the wall to its length, never further, wherever it is.
  for (const side of [-1, 1] as const) {
    const zone = pusherZone({ ...left, side }, 1, R.halfBand);
    assert.equal(zone.right - zone.left, length, 'never past its length');
    assert.ok(side < 0 ? zone.left === 0 : zone.right === 720, 'its tail at the wall');
  }
  assert.equal(pusherZone(left, 1.5, R.halfBand).right, length, 'extension is capped at fully out');
});

test('older climbs: a pusher saved by a platform loads in its wall at that height', () => {
  const platforms = [{ kind: 'standard' as const, left: 30, right: 200, h: 500 }, { kind: 'standard' as const, left: 300, right: 500, h: 640 }];
  const old = [
    { kind: 'pusher-blocker', platform: 2, side: 'right', trigger: { on: 'touched' } },
    { kind: 'pusher-blocker', platform: 9, side: 'left', trigger: { on: 'touched' } },
    { kind: 'punisher', platform: 1, side: 'above', trigger: { on: 'passed' } },
  ] as unknown as ClimbDanger[];
  assert.deepEqual(upgradeDangers({ platforms, dangers: old }, R.centreAbove), [
    { kind: 'pusher-blocker', h: 640 + R.centreAbove, side: 'right', trigger: { on: 'touched' } },
    { kind: 'punisher', platform: 1, side: 'above', trigger: { on: 'passed' } },
  ]);
  assert.equal(upgradeDangers({ platforms, dangers: undefined }, R.centreAbove), undefined);
  const now = [pusher({ on: 'passed' })];
  assert.deepEqual(upgradeDangers({ platforms, dangers: now }, R.centreAbove), now, 'a pusher with a height stays as it is');
});

test('new pushers start Time visible: placed in the World Builder, and generated (owner, 2026-10-31)', () => {
  assert.deepEqual(DANGERS.placedTrigger['pusher-blocker'], { on: 'visible', seconds: 2 });
  for (const roll of [0, 0.3, 0.6, 0.99]) assert.equal(pickTrigger(DANGERS.triggers['pusher-blocker'], roll, 2).on, 'visible');
});

test("anywhere: a cloud or bees at a spot of their own, still of their platform (owner, 2026-10-31)", () => {
  const p = { left: 200, right: 400, h: 1000 };
  const bee: ClimbDanger = { kind: 'chaser', platform: 1, side: 'anywhere', x: 610, h: 1400, trigger: { on: 'touched' } };
  const spot = dangerSpot(bee, p)!;
  assert.deepEqual([spot.x, spot.h], [610, 1400], 'its own spot, no side rule');
  assert.deepEqual(dangerSpot(bee, undefined) && [dangerSpot(bee, undefined)!.x], [610], 'the spot needs no platform');
  const box = dangerBox(bee, p)!;
  assert.equal((box.left + box.right) / 2, 610);
  // Kept inside the playable width, whole px.
  const set = anywhereAt({ kind: 'punisher', platform: 4, side: 'above', trigger: { on: 'passed' } }, 715.6, 820.4);
  assert.deepEqual([set.side, set.x, set.h, set.platform], ['anywhere', 690, 820, 4]);
  // Without a spot yet it waits above its platform.
  assert.equal(dangerSpot({ kind: 'punisher', platform: 1, side: 'anywhere', trigger: { on: 'passed' } }, p)!.x, 300);
  // Its triggers are still its platform's.
  assert.equal(triggerFires(bee, 0, frame({ landedOn: 1 })), true);
  // The World Builder offers it for clouds and bees; the generator never picks it; the pusher keeps its walls.
  assert.deepEqual(placeableSidesFor('chaser'), ['above', 'left', 'right', 'anywhere']);
  assert.deepEqual(placeableSidesFor('pusher-blocker'), ['left', 'right']);
  assert.ok(!sidesFor('punisher').includes('anywhere'));
  // Renumbered with its platform, keeping its spot.
  const moved = renumberDangers([bee], (n) => n + 2)[0];
  assert.deepEqual(moved, { ...bee, platform: 3 });
});

test('a trigger by its weights; dangers keep to their platforms when floors are renumbered', () => {
  const w = { visible: 1, passed: 1, touched: 0, collision: 2 };
  assert.deepEqual(pickTrigger(w, 0, 2.34), { on: 'visible', seconds: 2.3 });
  assert.deepEqual(pickTrigger(w, 0.3, 1), { on: 'passed' });
  assert.deepEqual(pickTrigger(w, 0.9, 1), { on: 'collision' });
  const list: ClimbDanger[] = [at({ on: 'passed' }), { kind: 'punisher', platform: 12, side: 'above', trigger: { on: 'passed' } }, { kind: 'punisher', platform: 3, side: 'above', trigger: { on: 'passed' } }, pusher({ on: 'passed' })];
  // #10 removed: its danger goes, those above move down one; a pusher has no platform and stays.
  assert.deepEqual(renumberDangers(list, (n) => (n === 10 ? null : n > 10 ? n - 1 : n)).map((d) => ('platform' in d ? d.platform : d.h)), [11, 3, 1058]);
});

test('a stage with a wall-bounce count gets that many, spread through it at varied gaps, on both sides but not strictly in turn', () => {
  const world = savedWorld();
  const plan = planFromFloors(world.tiers, [200, 200, 0, 0], undefined, [6, 3]);
  let alternatesOnly = true;
  const gapSpreads: number[] = [];
  for (const seed of [12, 13, 14, 15, 16, 17]) {
    const made = generateClimbPlatforms(plan, world.tiers, seed, PLACEMENT.rules, REACH, undefined, undefined, [], { reference: plan });
    const gates = (from: number, to: number) => made.platforms.map((p, i) => ({ p, floor: i + 1 })).filter(({ p, floor }) => p.gate === 'wall' && floor >= from && floor <= to);
    const first = gates(1, 200);
    const second = gates(201, 400);
    assert.equal(first.length, 6, 'stage 1: 6');
    assert.equal(second.length, 3, 'stage 2: 3');
    // Their trunks: both sides in each stage, never three in a row on one side.
    const sideOf = (floor: number) => {
      const recv = made.platforms[floor - 1];
      const w = made.walls.find((w) => w.bottomH < recv.h && recv.h - w.bottomH <= 410 && w.bottomH > recv.h - 410);
      return w!.faceDir === 1 ? 'left' : 'right';
    };
    const sides = [...first, ...second].map(({ floor }) => sideOf(floor));
    for (const stage of [first, second]) assert.deepEqual([...new Set(stage.map(({ floor }) => sideOf(floor)))].sort(), ['left', 'right']);
    for (let i = 2; i < sides.length; i++) assert.ok(!(sides[i] === sides[i - 1] && sides[i] === sides[i - 2]), `seed ${seed}: three in a row on the ${sides[i]}`);
    if (sides.some((s, i) => i > 0 && s === sides[i - 1])) alternatesOnly = false;
    // Spread through the stage: the last one late in it.
    assert.ok(first[first.length - 1].floor > 150, 'the last one late in the stage');
    const gaps = first.slice(1).map((g, i) => g.floor - first[i].floor);
    gapSpreads.push(Math.max(...gaps) - Math.min(...gaps));
  }
  assert.ok(!alternatesOnly, 'not strictly left, right, left… in every climb');
  assert.ok(Math.max(...gapSpreads) >= 15, `the gaps between trunks vary (spreads ${gapSpreads.join(', ')})`);
  // Without a count: by chance, at least one a stage (as before).
  const usual = generateClimbPlatforms(defaultPlan(world.tiers), world.tiers, 12, PLACEMENT.rules, REACH);
  assert.ok(usual.platforms.some((p) => p.gate === 'wall'));
});
