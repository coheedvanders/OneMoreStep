import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultPlan, planProblems, tierOf, type ClimbPlatform } from '../src/game/levels/climb.ts';
import { canHop, checkClimb, jumpRise, launchRise, type ReachParams } from '../src/game/levels/reach.ts';

// The game's current values (petConfig MOVEMENT_DEFAULTS, PET_BODY, MUSHROOM).
const P: ReachParams = {
  jumpVelocity: 1040,
  gravity: 2600,
  runSpeed: 400,
  bodyWidth: 72,
  launchVelocity: 1500,
  capOfHost: 0.5,
  bodyOfCap: 0.8,
  mushroomHeightPerHostWidth: 0.5 * 0.9229,
  jumpEfficiency: 199 / 208,
  launchEfficiency: 389 / 433,
  riseSafety: 0.85,
  reachSafety: 0.8,
};

const std = (left: number, right: number, h: number, extra: Partial<ClimbPlatform> = {}): ClimbPlatform => ({
  kind: 'standard',
  left,
  right,
  h,
  ...extra,
});

test('modelled peaks match the measured ones', () => {
  assert.equal(Math.round(jumpRise(P)), 199);
  assert.equal(Math.round(launchRise(P)), 389);
});

test('a lane-to-lane hop up 110 px is reachable', () => {
  assert.deepEqual(canHop(std(35, 185, 0), std(285, 435, 110), P), { ok: true, how: 'jump' });
});

test('too high and too far are told apart', () => {
  assert.equal(canHop(std(35, 185, 0), std(285, 435, 190), P).reason, 'too high');
  assert.equal(canHop(std(35, 185, 0), std(535, 685, 110), P).reason, 'too far');
});

test('a mushroom reaches what a jump cannot', () => {
  const host = std(220, 500, 0);
  const target = std(535, 685, 440); // the sample route's launch: 311 px above the cap
  assert.equal(canHop(host, target, P).ok, false);
  assert.deepEqual(canHop({ ...host, mushroom: { at: 0.65 } }, target, P), { ok: true, how: 'launch' });
  assert.equal(canHop({ ...host, mushroom: { at: 0.65 } }, std(535, 685, 600), P).ok, false);
});

test('a mover counts as reachable if any point of its path is', () => {
  const from = std(35, 185, 0);
  const far = std(500, 650, 110);
  assert.equal(canHop(from, far, P).ok, false);
  assert.equal(canHop(from, { ...far, kind: 'mover', mover: { axis: 'x', range: -300 } }, P).ok, true);
});

test('checkClimb passes a clean zig-zag and flags an unreachable hop', () => {
  const lanes = [110, 360, 610, 360];
  const climb = lanes.map((x, i) => std(x - 75, x + 75, 110 * (i + 1)));
  assert.deepEqual(checkClimb({ platforms: climb, walls: [] }, P), []);
  const broken = [...climb, std(35, 185, 110 * 5 + 100)];
  const issues = checkClimb({ platforms: broken, walls: [] }, P);
  assert.equal(issues.length, 1);
  assert.equal(issues[0].severity, 'error');
  assert.equal(issues[0].platform, 5);
});

test('a platform inside a hop arc is flagged', () => {
  // Hop #1 → #2 (left lane to middle lane); #3 hangs over the left lane 150 px
  // above #1, below the jump's 199 px peak, so the hop could land on it.
  const climb = [std(35, 185, 110), std(285, 435, 220), std(60, 210, 260)];
  const issues = checkClimb({ platforms: climb, walls: [] }, P);
  assert.ok(issues.some((i) => i.severity === 'warning' && i.platform === 3), JSON.stringify(issues));
});

test('a platform just under the peak, just past the target, is flagged (found in play)', () => {
  // Generated layout where a test-play hop #36 → #37 landed on #38: #38 is 195 px
  // above #36 and starts 30 px past #37's centre.
  const climb = [std(511, 678, 3422), std(316, 492, 3538), std(121, 289, 3646), std(12, 175, 3733)];
  const issues = checkClimb({ platforms: climb, walls: [] }, P);
  assert.ok(issues.some((i) => i.platform === 4 && i.severity === 'warning'), JSON.stringify(issues));
});

test('an unreachable hop beside a trunk is a warning to playtest', () => {
  const climb = [std(35, 185, 110), std(285, 435, 410)];
  const walls = [{ faceX: 600, faceDir: -1 as const, bottomH: 100, topH: 500 }];
  const issues = checkClimb({ platforms: climb, walls }, P);
  assert.equal(issues.length, 1);
  assert.equal(issues[0].severity, 'warning');
});

test('the default plan tiles 1–999 and tiers follow it', () => {
  const plan = defaultPlan();
  assert.deepEqual(planProblems(plan), []);
  assert.equal(tierOf(plan, 1), 'starting');
  assert.equal(tierOf(plan, 100), 'starting');
  assert.equal(tierOf(plan, 101), 'lower');
  assert.equal(tierOf(plan, 600), 'mid');
  assert.equal(tierOf(plan, 601), 'higher');
  assert.equal(tierOf(plan, 999), 'higher');
  assert.equal(tierOf(plan, 1000), 'peak');
});

test('gaps and overlaps in a plan are reported', () => {
  const plan = defaultPlan();
  plan[0].ranges[1].from = 25; // gap after 20
  plan[1].from = 99; // overlaps the starting tier
  assert.ok(planProblems(plan).length >= 2);
});
