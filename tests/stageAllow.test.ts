// What each stage lets the generator place and the run bring (owner, 2026-10-27:
// world.json stage `platforms` and `dangers`): the file's lists, checked and
// normalised, and the generator leaving out what a stage leaves out.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { PLACEMENT } from '../shared/src/config/placementConfig.ts';
import { validateWorld } from '../shared/src/content/schema.ts';
import { defaultPlan, type WorldTier } from '../shared/src/levels/climb.ts';
import { generateClimbPlatforms, randomClimb } from '../shared/src/levels/generator.ts';
import { assistedReach, momentumReach, riseFor, type PlacementReach } from '../shared/src/levels/placement.ts';
import type { ReachParams } from '../shared/src/levels/reach.ts';
import { allowAt, allowsDanger, allowsPlatform } from '../shared/src/levels/stageAllow.ts';

const WORLD_FILE = 'game/content/worlds/the-sprout-trail/world.json';
const raw = () => JSON.parse(readFileSync(new URL(`../${WORLD_FILE}`, import.meta.url), 'utf8')) as Record<string, unknown> & { stages: Record<string, unknown>[] };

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
  trunkCorePerHeight: 431 / 1215,
  trunkTopInsetPerHeight: 16 / 1215,
  jumpEfficiency: 199 / 208,
  launchEfficiency: 389 / 433,
  riseSafety: 0.85,
  reachSafety: 0.8,
};
const REACH: PlacementReach = {
  normal: P,
  momentum: momentumReach(P, 0.5, 600),
  skill: assistedReach(P, { doubleJumps: 0, skillRise: riseFor(900, P) }),
  doubleJump: assistedReach(P, { doubleJumps: 1, skillRise: riseFor(900, P) }),
};

test('a stage without lists allows everything (the world as saved)', () => {
  const tiers = validateWorld(raw(), WORLD_FILE).tiers;
  assert.ok(tiers.every((t) => t.allow === undefined));
  assert.equal(allowsPlatform(undefined, 'temporary'), true);
  assert.equal(allowsDanger(undefined, 'chaser'), true);
});

test('stage lists are normalised onto the tiers, and wrong ones are rejected', () => {
  const w = raw();
  w.stages[1].platforms = ['moving', 'bouncy'];
  w.stages[1].dangers = [];
  const tiers = validateWorld(w, WORLD_FILE).tiers;
  assert.deepEqual(tiers[1].allow, { platforms: ['moving', 'bouncy'], dangers: [] });
  assert.equal(tiers[0].allow, undefined);
  for (const bad of [['leaves'], ['moving', 'moving'], 'moving']) {
    const broken = raw();
    broken.stages[0].platforms = bad;
    assert.throws(() => validateWorld(broken, WORLD_FILE), /stages\[0\]\.platforms/);
  }
  const broken = raw();
  broken.stages[0].dangers = ['storm'];
  assert.throws(() => validateWorld(broken, WORLD_FILE), /stages\[0\]\.dangers/);
});

test('allowAt finds the stage of a floor, the endless stage past the plan', () => {
  const base = validateWorld(raw(), WORLD_FILE).tiers;
  const last = base.length - 1;
  const tiers: WorldTier[] = base.map((t, i) => (i === 1 ? { ...t, allow: { dangers: [] } } : i === last ? { ...t, allow: { dangers: ['chaser'] } } : t));
  const at = allowAt(defaultPlan(tiers), tiers);
  assert.equal(allowsDanger(at(50), 'punisher'), true);
  assert.equal(allowsDanger(at(150), 'punisher'), false, 'stage 2 (101–300) leaves the storm out');
  assert.equal(allowsDanger(at(5000), 'punisher'), false, 'the endless stage lists only the bees');
  assert.equal(allowsDanger(at(5000), 'chaser'), true);
});

test('the generator leaves out what a stage leaves out, and keeps the rest', () => {
  const base = validateWorld(raw(), WORLD_FILE).tiers;
  const plan = defaultPlan(base);
  const none: WorldTier[] = base.map((t) => ({ ...t, allow: { platforms: [], dangers: [] } }));
  const strict = generateClimbPlatforms(plan, none, 7, PLACEMENT.rules, REACH);
  assert.ok(strict.platforms.every((p) => p.kind === 'standard' && !p.mushroom && !p.behavior), 'only standard floors (and stores)');
  assert.equal(strict.walls.length, 0, 'no wall-bounce gates');
  assert.ok(strict.platforms.some((p) => p.store), 'stores still come');
  const free = generateClimbPlatforms(plan, base, 7, PLACEMENT.rules, REACH);
  assert.ok(free.platforms.some((p) => p.kind === 'leaf') && free.platforms.some((p) => p.kind === 'mover') && free.platforms.some((p) => p.mushroom), 'without lists every type still comes');
  assert.ok(free.walls.length > 0);
  // Leaves only in stage 2: none elsewhere.
  const leavesIn2: WorldTier[] = base.map((t, i) => ({ ...t, allow: { platforms: i === 1 ? ['temporary'] : [] } }));
  const mixed = generateClimbPlatforms(plan, leavesIn2, 7, PLACEMENT.rules, REACH);
  const stage2 = plan[1];
  mixed.platforms.forEach((p, i) => {
    const n = i + 1;
    if (p.kind === 'leaf') assert.ok(n >= stage2.from && n <= stage2.to, `a leaf on #${n}, outside stage 2`);
  });
  assert.ok(mixed.platforms.some((p) => p.kind === 'leaf'));
});

test('the random run and the Peak keep to the stages too (no pushers where the endless stage leaves them out)', () => {
  const base = validateWorld(raw(), WORLD_FILE).tiers;
  const noPushers: WorldTier[] = base.map((t) => ({ ...t, allow: { dangers: ['punisher', 'chaser'] } }));
  const { climb, generator } = randomClimb('the-sprout-trail', noPushers, 3, PLACEMENT.rules, REACH);
  const more = generator.generate(climb.platforms, 600, climb.platforms.length + 1);
  assert.ok(more.length === 600);
  assert.equal(generator.pushers.length, 0);
  const { generator: withPushers, climb: c2 } = randomClimb('the-sprout-trail', base, 3, PLACEMENT.rules, REACH);
  withPushers.generate(c2.platforms, 600, c2.platforms.length + 1);
  assert.ok(withPushers.pushers.length > 0, 'without lists the Peak has pushers');
});
