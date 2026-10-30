// Dangers placed by platforms (owner, 2026-10-28): their triggers, where they wait, the
// pusher's arm, keeping them on their platforms when floors are renumbered, and the
// generator's wall-bounce count per stage.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { savedWorld } from './savedLayout.ts';
import { PLACEMENT } from '../shared/src/config/placementConfig.ts';
import { defaultPlan, planFromFloors } from '../shared/src/levels/climb.ts';
import { dangerBox, dangerSpot, pickTrigger, pusherArm, renumberDangers, sidesFor, triggerFires, type ClimbDanger, type DangerFrame } from '../shared/src/levels/dangers.ts';
import { generateClimbPlatforms } from '../shared/src/levels/generator.ts';
import { assistedReach, momentumReach, riseFor, type PlacementReach } from '../shared/src/levels/placement.ts';
import type { ReachParams } from '../shared/src/levels/reach.ts';

const P: ReachParams = {
  jumpVelocity: 1040, gravity: 2600, runSpeed: 400, bodyWidth: 72, bodyHeight: 116, launchVelocity: 1500,
  capOfHost: 0.5, bodyOfCap: 0.8, mushroomHeightPerHostWidth: 0.5 * 0.9229, trunkCorePerHeight: 431 / 1215, trunkTopInsetPerHeight: 16 / 1215,
  jumpEfficiency: 199 / 208, launchEfficiency: 389 / 433, riseSafety: 0.85, reachSafety: 0.8,
};
const REACH: PlacementReach = { normal: P, momentum: momentumReach(P, 0.5, 600), skill: assistedReach(P, { doubleJumps: 0, skillRise: riseFor(1040, P) }), doubleJump: assistedReach(P, { doubleJumps: 1, skillRise: riseFor(1040, P) }) };
const R = PLACEMENT.rules.pushers;
const frame = (f: Partial<DangerFrame>): DangerFrame => ({ dtMs: 16, visible: false, standing: 0, landedOn: null, onPlatform: false, touching: false, ...f });
const at = (trigger: ClimbDanger['trigger']): ClimbDanger => ({ kind: 'punisher', platform: 10, side: 'above', trigger });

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

test('where they wait: above or beside their platform, a pusher in its wall; kept inside the world', () => {
  const p = { left: 200, right: 400, h: 1000 };
  const above = dangerSpot({ kind: 'punisher', side: 'above' }, p, R);
  assert.equal(above.x, 300);
  assert.ok(above.h > p.h);
  assert.ok(dangerSpot({ kind: 'chaser', side: 'left' }, p, R).x < p.left);
  assert.ok(dangerSpot({ kind: 'chaser', side: 'right' }, p, R).x > p.right);
  const wall = dangerBox({ kind: 'pusher-blocker', side: 'right' }, p, R);
  assert.equal(wall.right, 720);
  const edge = dangerSpot({ kind: 'chaser', side: 'left' }, { left: 0, right: 100, h: 0 }, R);
  assert.ok(edge.x >= 30, 'kept inside');
  assert.deepEqual(sidesFor('pusher-blocker'), ['left', 'right']);
  assert.deepEqual(sidesFor('punisher'), ['above', 'left', 'right']);
});

test("a pusher's arm comes out of its wall past its platform's far edge", () => {
  const p = { left: 120, right: 300, h: 500 };
  const left = pusherArm({ side: 'left', platform: 7 }, p, R, 2000);
  assert.deepEqual([left.side, left.reach, left.h, left.floor, left.waitMs], [-1, 300 + R.margin, 500 + R.centreAbove, 7, 2000]);
  const right = pusherArm({ side: 'right', platform: 7 }, p, R, 2000);
  assert.equal(right.reach, 720 - 120 + R.margin);
});

test('a trigger by its weights; dangers keep to their platforms when floors are renumbered', () => {
  const w = { visible: 1, passed: 1, touched: 0, collision: 2 };
  assert.deepEqual(pickTrigger(w, 0, 2.34), { on: 'visible', seconds: 2.3 });
  assert.deepEqual(pickTrigger(w, 0.3, 1), { on: 'passed' });
  assert.deepEqual(pickTrigger(w, 0.9, 1), { on: 'collision' });
  const list: ClimbDanger[] = [at({ on: 'passed' }), { ...at({ on: 'passed' }), platform: 12 }, { ...at({ on: 'passed' }), platform: 3 }];
  // #10 removed: its danger goes, those above move down one.
  assert.deepEqual(renumberDangers(list, (n) => (n === 10 ? null : n > 10 ? n - 1 : n)).map((d) => d.platform), [11, 3]);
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
