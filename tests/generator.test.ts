import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultPlan, tierOf, WORLD_WIDTH } from '../src/game/levels/climb.ts';
import { generateClimbPlatforms, generatePlatforms, mulberry32 } from '../src/game/levels/generator.ts';
import { checkClimb, type ReachParams } from '../src/game/levels/reach.ts';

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

test('a full default climb has no reachability errors, for several seeds', () => {
  for (const seed of [1, 2, 3, 42, 1234]) {
    const platforms = generateClimbPlatforms(defaultPlan(), seed, P);
    assert.equal(platforms.length, 999);
    const errors = checkClimb({ platforms, walls: [] }, P).filter((i) => i.severity === 'error');
    assert.deepEqual(errors, [], `seed ${seed}`);
  }
});

test('generated platforms stay inside the world and keep climbing', () => {
  const platforms = generateClimbPlatforms(defaultPlan(), 7, P);
  for (const [i, pl] of platforms.entries()) {
    const path = pl.mover?.axis === 'x' ? [pl.left + Math.min(0, pl.mover.range), pl.right + Math.max(0, pl.mover.range)] : [pl.left, pl.right];
    assert.ok(path[0] >= 0 && path[1] <= WORLD_WIDTH, `#${i + 1} leaves the world: ${JSON.stringify(pl)}`);
    if (i > 0) assert.ok(pl.h > platforms[i - 1].h, `#${i + 1} is not higher than #${i}`);
  }
});

test('tiers only use their own platform types', () => {
  const plan = defaultPlan();
  const platforms = generateClimbPlatforms(plan, 99, P);
  for (const [i, pl] of platforms.entries()) {
    const tier = tierOf(plan, i + 1);
    if (tier === 'starting') assert.ok(pl.kind === 'standard' && !pl.mushroom, `#${i + 1}`);
    if (tier === 'lower') assert.ok(pl.kind === 'standard', `#${i + 1}`);
    if (tier === 'mid') assert.ok(pl.kind !== 'mover', `#${i + 1}`);
  }
  assert.ok(platforms.some((pl) => pl.mushroom), 'some mushrooms');
  assert.ok(platforms.some((pl) => pl.kind === 'leaf'), 'some leaves');
  assert.ok(platforms.some((pl) => pl.kind === 'mover'), 'some movers');
});

test('same seed, same climb; regenerating keeps edited manual ranges', () => {
  const plan = defaultPlan();
  const a = generateClimbPlatforms(plan, 5, P);
  assert.deepEqual(generateClimbPlatforms(plan, 5, P), a);
  const edited = structuredClone(a);
  edited[3] = { ...edited[3], left: edited[3].left + 5, right: edited[3].right + 5 }; // #4 is in the manual range 1–20
  const again = generateClimbPlatforms(plan, 6, P, { plan, platforms: edited });
  assert.deepEqual(again[3], edited[3]);
  assert.notDeepEqual(again[50], a[50]); // an auto platform, new seed
});

test('the endless peak can be generated in chunks after a climb', () => {
  const plan = defaultPlan();
  const climb = generateClimbPlatforms(plan, 11, P);
  const rng = mulberry32(77);
  const peak1 = generatePlatforms(climb, 50, 'peak', rng, P);
  const peak2 = generatePlatforms([...climb, ...peak1], 50, 'peak', rng, P);
  const all = [...climb, ...peak1, ...peak2];
  assert.equal(all.length, 1099);
  assert.deepEqual(checkClimb({ platforms: all, walls: [] }, P).filter((i) => i.severity === 'error'), []);
});

test('no mover right after a leaf or a mover', () => {
  for (const seed of [3, 9, 27]) {
    const platforms = generateClimbPlatforms(defaultPlan(), seed, P);
    for (let i = 1; i < platforms.length; i++) {
      if (platforms[i].kind === 'mover') assert.ok(platforms[i - 1].kind !== 'leaf' && platforms[i - 1].kind !== 'mover', `seed ${seed} #${i + 1}`);
    }
  }
});
