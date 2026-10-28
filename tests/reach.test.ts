import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { withSavedLayout } from './savedLayout.ts';
import { validateWorld } from '../shared/src/content/schema.ts';
import { defaultPlan, planProblems, tierOf, type ClimbPlatform } from '../shared/src/levels/climb.ts';
import { arcConflicts, canHop, checkClimb, jumpRise, launchRise, mushroomCap, mushroomHeight, trunkBox, type ReachParams } from '../shared/src/levels/reach.ts';

// The real world's tiers (content/worlds/the-sprout-trail/world.json).
const WORLD_FILE = 'game/content/worlds/the-sprout-trail/world.json';
// The tiers with the stage sizes the saved climbs use (tests/savedLayout.ts).
const TIERS = withSavedLayout(validateWorld(JSON.parse(readFileSync(new URL(`../${WORLD_FILE}`, import.meta.url), 'utf8')), WORLD_FILE).tiers);

// The game's current values (petConfig MOVEMENT_DEFAULTS, PET_BODY, MUSHROOM).
const P: ReachParams = {
  jumpVelocity: 1040,
  gravity: 2600,
  runSpeed: 400,
  bodyWidth: 72,
  bodyHeight: 116,
  launchVelocity: 1500,
  capOfHost: 0.5,
  bodyOfCap: 0.8,
  mushroomHeightPerHostWidth: 0.5 * 0.9229,
  // platform-wallbounce.png: solid width 431 and top inset 16 of a 1215 px tall trunk.
  trunkCorePerHeight: 431 / 1215,
  trunkTopInsetPerHeight: 16 / 1215,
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
  const plan = defaultPlan(TIERS);
  assert.deepEqual(planProblems(plan), []);
  assert.equal(tierOf(plan, 1, TIERS), 'starting');
  assert.equal(tierOf(plan, 100, TIERS), 'starting');
  assert.equal(tierOf(plan, 101, TIERS), 'lower');
  assert.equal(tierOf(plan, 600, TIERS), 'mid');
  assert.equal(tierOf(plan, 601, TIERS), 'higher');
  assert.equal(tierOf(plan, 999, TIERS), 'higher');
  assert.equal(tierOf(plan, 1000, TIERS), 'peak');
});

test('gaps and overlaps in a plan are reported', () => {
  const plan = defaultPlan(TIERS);
  plan[0].ranges[1].from = 25; // gap after 20
  plan[1].from = 99; // overlaps the starting tier
  assert.ok(planProblems(plan).length >= 2);
});

test('background progress follows platform numbers tier by tier', async () => {
  const { progressForPlatform } = await import('../shared/src/levels/climb.ts');
  const plan = defaultPlan(TIERS);
  assert.equal(progressForPlatform(plan, 0, TIERS), 0);
  assert.equal(progressForPlatform(plan, 1, TIERS), 0);
  assert.ok(Math.abs(progressForPlatform(plan, 101, TIERS) - 0.15) < 1e-9);
  assert.ok(Math.abs(progressForPlatform(plan, 301, TIERS) - 0.35) < 1e-9);
  assert.ok(Math.abs(progressForPlatform(plan, 601, TIERS) - 0.55) < 1e-9);
  assert.ok(progressForPlatform(plan, 999, TIERS) < 0.8);
  assert.equal(progressForPlatform(plan, 1000, TIERS), 0.8 + 0.2 * (1 / 100));
  assert.equal(progressForPlatform(plan, 5000, TIERS), 1);
  for (let n = 1; n < 1200; n++) assert.ok(progressForPlatform(plan, n + 1, TIERS) >= progressForPlatform(plan, n, TIERS), `monotonic at ${n}`);
});

test('the layout that bumped heads is fine now that mushrooms are jump-through', () => {
  // Generated layout #112–#115 from the full test: the hop #113 → #114 passed under the
  // mushroom on #115 and stopped dead while mushrooms were solid (owner made them
  // jump-through, 2026-10-22). Its cap is above the hop's peak, so nothing catches it.
  const climb = [
    std(445, 708, 12138, { mushroom: { at: 0.7 } }),
    std(382, 518, 12453),
    std(133, 290, 12566),
    std(256, 522, 12664, { mushroom: { at: 0.7 } }),
  ];
  // (Platform 1 is an excerpt, so the hop up from the ground to it is ignored.)
  assert.deepEqual(checkClimb({ platforms: climb, walls: [] }, P).filter((i) => i.severity === 'error' && i.platform > 1), []);
});

test("a mushroom's top inside a hop's arc is flagged (the pet would land on it and launch)", () => {
  // #1's host sits below the take-off, but its cap top (≈ 115 px above the host)
  // reaches into the arc of the hop #2 → #3.
  const climb = [std(150, 400, 140, { mushroom: { at: 0.5 } }), std(35, 185, 200), std(285, 435, 310)];
  assert.deepEqual(arcConflicts(climb, 2, 'jump', P), [0]);
});

test('a leaf followed by a mover that is only sometimes in reach is an error (found in the full test)', () => {
  // Like #635 leaf → #636 mover in the full test, but with a longer path whose start
  // is out of reach from the leaf: the pet would have to wait on the collapsing leaf.
  const leaf = { kind: 'leaf' as const, left: 563, right: 708, h: 83437 };
  const mover = { kind: 'mover' as const, left: 100, right: 219, h: 83556, mover: { axis: 'x' as const, range: 300 } };
  const issues = checkClimb({ platforms: [std(371, 514, 83327), leaf, mover], walls: [] }, P);
  assert.ok(issues.some((i) => i.severity === 'error' && i.platform === 3 && /leaf/.test(i.message)), JSON.stringify(issues));
  // The full test's own pair is in reach along the whole path, so it passes.
  const near = { ...mover, left: 335, right: 454, mover: { axis: 'x' as const, range: 152 } };
  const ok = checkClimb({ platforms: [std(371, 514, 83327), leaf, near], walls: [] }, P);
  assert.ok(!ok.some((i) => i.severity === 'error' && i.platform === 3), JSON.stringify(ok));
});

const trunkIssues = (issues: { message: string; platform: number }[]) => issues.filter((i) => /trunk/.test(i.message));

test("a trunk's solid body matches the game's: width and top in proportion to its height", () => {
  // 1215 px tall, like the source art: 431 px of solid width, top 16 px below the drawn top.
  const t = trunkBox({ faceX: 600, faceDir: -1, bottomH: 0, topH: 1215 }, P);
  assert.equal(Math.round(t.left), 600);
  assert.equal(Math.round(t.right), 1031);
  assert.equal(Math.round(t.h), 1199);
  // Facing right, the body is on the face's left.
  const r = trunkBox({ faceX: 250, faceDir: 1, bottomH: 0, topH: 1215 }, P);
  assert.equal(Math.round(r.left), -181);
  assert.equal(Math.round(r.right), 250);
});

test('a trunk hanging over a take-off is flagged (found at #658 in the 2k mechanics test)', () => {
  // #657 leaf, #658, #659 leaf from the test climb (heights less 87000), with the gap
  // trunk that reached 200 px below its start ledge: its underside sat 134 px above
  // #658 and stopped the jump to #659 dead.
  const platforms = [
    { kind: 'leaf' as const, left: 425, right: 542, h: 370 },
    std(568, 708, 488),
    { kind: 'leaf' as const, left: 367, right: 504, h: 611 },
  ];
  const hanging = trunkIssues(checkClimb({ platforms, walls: [{ faceX: 600, faceDir: -1, bottomH: 622, topH: 1272 }] }, P));
  assert.ok(hanging.some((i) => i.platform === 3 && /trunk 1 is in the way of the hop #2 → #3/.test(i.message)), JSON.stringify(hanging));
  // The test climb's fix (ending 40 px under its start ledge) is still flagged, rightly:
  // a straight jump from #658's right half, under the trunk, puts the head 21 px into it.
  const shortened = trunkIssues(checkClimb({ platforms, walls: [{ faceX: 600, faceDir: -1, bottomH: 782, topH: 1272 }] }, P));
  assert.ok(shortened.some((i) => i.platform === 3), JSON.stringify(shortened));
  // Starting level with its start ledge, it is clear of every jump from #658.
  const clear = trunkIssues(checkClimb({ platforms, walls: [{ faceX: 600, faceDir: -1, bottomH: 822, topH: 1272 }] }, P));
  assert.deepEqual(clear, []);
});

test('the wall section that played through in the 2k test raises no trunk warnings', () => {
  // Lead-in, start ledge, gap ledge, exit ledge, goal, next (test climb #660–#665).
  const platforms = [std(163, 301, 712), std(200, 380, 822), std(260, 410, 1122), std(30, 230, 1922), std(210, 510, 2062), std(12, 139, 2198)];
  const walls = [
    { faceX: 600, faceDir: -1 as const, bottomH: 782, topH: 1272 },
    { faceX: 250, faceDir: 1 as const, bottomH: 1172, topH: 1872 },
    { faceX: 470, faceDir: -1 as const, bottomH: 1282, topH: 2022 },
  ];
  const issues = checkClimb({ platforms, walls }, P);
  assert.deepEqual(trunkIssues(issues), []);
  // The two bounce hops are still flagged for test-playing.
  assert.ok(issues.some((i) => i.platform === 3 && /wall bounce/.test(i.message)));
  assert.ok(issues.some((i) => i.platform === 4 && /wall bounce/.test(i.message)));
});

test('a trunk beside a hop but below its take-off is not in the way', () => {
  const platforms = [std(100, 250, 500), std(300, 450, 600)];
  const issues = checkClimb({ platforms, walls: [{ faceX: 330, faceDir: -1, bottomH: 0, topH: 480 }] }, P);
  assert.deepEqual(trunkIssues(issues), []);
});

// A resized bounce (owner, 2026-10-28): its own cap width sets its cap and height; without
// one, half its host's width as before.
test('a bounce\'s own width sizes its cap and its height', () => {
  const host = { left: 100, right: 300, h: 500 };
  const usual = mushroomCap(P, host, { at: 0.5 });
  assert.ok(Math.abs(usual.right - usual.left - 200 * P.capOfHost * P.bodyOfCap) < 1e-9);
  assert.ok(Math.abs(mushroomHeight(P, host) - 200 * P.mushroomHeightPerHostWidth) < 1e-9);
  const big = mushroomCap(P, host, { at: 0.5, width: 200 });
  assert.ok(Math.abs(big.right - big.left - 200 * P.bodyOfCap) < 1e-9);
  assert.ok(Math.abs(mushroomHeight(P, host, { width: 200 }) - 2 * mushroomHeight(P, host)) < 1e-9, 'twice as wide, twice as tall');
  assert.equal((big.left + big.right) / 2, 200, 'still where it stands');
});
