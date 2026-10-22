import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { validateWorld } from '../src/game/content/schema.ts';
import { defaultPlan, endlessTier, tierOf, WORLD_WIDTH } from '../src/game/levels/climb.ts';
import { generateClimbPlatforms, generatePlatforms, mulberry32, tierRules } from '../src/game/levels/generator.ts';
import { checkClimb, type ReachParams } from '../src/game/levels/reach.ts';

// The real world's tiers (content/worlds/the-sprout-trail/world.json).
const WORLD_FILE = 'content/worlds/the-sprout-trail/world.json';
const TIERS = validateWorld(JSON.parse(readFileSync(new URL(`../${WORLD_FILE}`, import.meta.url), 'utf8')), WORLD_FILE).tiers;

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
    const platforms = generateClimbPlatforms(defaultPlan(TIERS), TIERS, seed, P);
    assert.equal(platforms.length, 999);
    const errors = checkClimb({ platforms, walls: [] }, P).filter((i) => i.severity === 'error');
    assert.deepEqual(errors, [], `seed ${seed}`);
  }
});

test('generated platforms stay inside the world and keep climbing', () => {
  const platforms = generateClimbPlatforms(defaultPlan(TIERS), TIERS, 7, P);
  for (const [i, pl] of platforms.entries()) {
    const path = pl.mover?.axis === 'x' ? [pl.left + Math.min(0, pl.mover.range), pl.right + Math.max(0, pl.mover.range)] : [pl.left, pl.right];
    assert.ok(path[0] >= 0 && path[1] <= WORLD_WIDTH, `#${i + 1} leaves the world: ${JSON.stringify(pl)}`);
    if (i > 0) assert.ok(pl.h > platforms[i - 1].h, `#${i + 1} is not higher than #${i}`);
  }
});

test('tiers only use their own platform types', () => {
  const plan = defaultPlan(TIERS);
  const platforms = generateClimbPlatforms(plan, TIERS, 99, P);
  for (const [i, pl] of platforms.entries()) {
    const tier = tierOf(plan, i + 1, TIERS);
    if (tier === 'starting') assert.ok(pl.kind === 'standard' && !pl.mushroom, `#${i + 1}`);
    if (tier === 'lower') assert.ok(pl.kind === 'standard', `#${i + 1}`);
    if (tier === 'mid') assert.ok(pl.kind !== 'mover', `#${i + 1}`);
  }
  assert.ok(platforms.some((pl) => pl.mushroom), 'some mushrooms');
  assert.ok(platforms.some((pl) => pl.kind === 'leaf'), 'some leaves');
  assert.ok(platforms.some((pl) => pl.kind === 'mover'), 'some movers');
});

test('same seed, same climb; regenerating keeps edited manual ranges', () => {
  const plan = defaultPlan(TIERS);
  const a = generateClimbPlatforms(plan, TIERS, 5, P);
  assert.deepEqual(generateClimbPlatforms(plan, TIERS, 5, P), a);
  const edited = structuredClone(a);
  edited[3] = { ...edited[3], left: edited[3].left + 5, right: edited[3].right + 5 }; // #4 is in the manual range 1–20
  const again = generateClimbPlatforms(plan, TIERS, 6, P, { plan, platforms: edited });
  assert.deepEqual(again[3], edited[3]);
  assert.notDeepEqual(again[50], a[50]); // an auto platform, new seed
});

test('the endless peak can be generated in chunks after a climb', () => {
  const plan = defaultPlan(TIERS);
  const climb = generateClimbPlatforms(plan, TIERS, 11, P);
  const rng = mulberry32(77);
  const peak1 = generatePlatforms(climb, 50, tierRules(endlessTier(TIERS)), rng, P);
  const peak2 = generatePlatforms([...climb, ...peak1], 50, tierRules(endlessTier(TIERS)), rng, P);
  const all = [...climb, ...peak1, ...peak2];
  assert.equal(all.length, 1099);
  assert.deepEqual(checkClimb({ platforms: all, walls: [] }, P).filter((i) => i.severity === 'error'), []);
});

test('no mover right after a leaf or a mover', () => {
  for (const seed of [3, 9, 27]) {
    const platforms = generateClimbPlatforms(defaultPlan(TIERS), TIERS, seed, P);
    for (let i = 1; i < platforms.length; i++) {
      if (platforms[i].kind === 'mover') assert.ok(platforms[i - 1].kind !== 'leaf' && platforms[i - 1].kind !== 'mover', `seed ${seed} #${i + 1}`);
    }
  }
});

test('after adding a manual platform, regenerating keeps every range joined and the auto shapes the same', () => {
  const plan = defaultPlan(TIERS);
  const a = generateClimbPlatforms(plan, TIERS, 21, P);
  // Add a platform on top of the manual range 1–20 (as the World Generator's toolbox
  // does): that range grows to 1–21 and every later number shifts by one.
  const added = { kind: 'standard' as const, left: 300, right: 460, h: a[19].h + 90 };
  const edited = [...a.slice(0, 20), added, ...a.slice(20)];
  const shifted = structuredClone(plan);
  shifted[0].ranges[0].to += 1;
  shifted[0].to += 1;
  for (const r of shifted[0].ranges.slice(1)) {
    r.from += 1;
    r.to += 1;
  }
  for (const t of shifted.slice(1)) {
    t.from += 1;
    t.to += 1;
    for (const r of t.ranges) {
      r.from += 1;
      r.to += 1;
    }
  }
  const moves: number[] = [];
  const again = generateClimbPlatforms(shifted, TIERS, 21, P, { plan: shifted, platforms: edited }, (m) => moves.push(m.delta));
  assert.equal(again.length, 1000);
  assert.deepEqual(again[20], added); // the added platform is kept
  // The auto range right after the edit (22–101) is regenerated from the added
  // platform, so its shape may change. The next manual range (102–116) moves with it
  // and keeps its own layout, so it stays joined…
  for (let i = 101; i < 116; i++) {
    assert.equal(again[i].left, a[i - 1].left, `#${i + 1} x`);
    assert.equal(again[i].h - again[100].h, a[i - 1].h - a[99].h, `#${i + 1} height`);
  }
  // …and the auto ranges after it keep their shape (same random stream, same start).
  for (let i = 117; i < 300; i++) {
    assert.equal(again[i].left, a[i - 1].left, `#${i + 1} x`);
    assert.equal(again[i].h - again[i - 1].h, a[i - 1].h - a[i - 2].h, `#${i + 1} rise`);
  }
  assert.ok(moves.length > 0 && moves.every((d) => d !== 0));
  const errors = checkClimb({ platforms: again, walls: [] }, P).filter((i) => i.severity === 'error');
  assert.deepEqual(errors, []);
});
