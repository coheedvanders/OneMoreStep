// Unit tests for the World Generator's process (owner, 2026-10-25): a number of platforms
// split evenly into the world's tiers, a store on every multiple of a tier's share, and
// Range generate.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { withSavedLayout } from './savedLayout.ts';
import { PLACEMENT } from '../shared/src/config/placementConfig.ts';
import { validateWorld } from '../shared/src/content/schema.ts';
import { climbStoreEvery, defaultPlan, evenPlan, planFromFloors, planLength, planProblems, progressForPlatform, storeEveryOf, tierOf } from '../shared/src/levels/climb.ts';
import { generateClimbPlatforms, generateRange } from '../shared/src/levels/generator.ts';
import { generateClimbTreats } from '../shared/src/levels/treats.ts';
import { assistedReach, momentumReach, riseFor, type PlacementReach } from '../shared/src/levels/placement.ts';
import { checkClimb, type ReachParams } from '../shared/src/levels/reach.ts';

const WORLD_FILE = 'game/content/worlds/the-sprout-trail/world.json';
// The tiers with the stage sizes the saved climbs use (tests/savedLayout.ts).
const TIERS = withSavedLayout(validateWorld(JSON.parse(readFileSync(new URL(`../${WORLD_FILE}`, import.meta.url), 'utf8')), WORLD_FILE).tiers);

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
const reachFor = (skillUp: number): PlacementReach => ({
  normal: P,
  momentum: momentumReach(P, 0.5, 600),
  skill: assistedReach(P, { doubleJumps: 0, skillRise: riseFor(skillUp, P) }),
  doubleJump: assistedReach(P, { doubleJumps: 1, skillRise: riseFor(skillUp, P) }),
});
// Saved climbs use the weakest pet's skill (Boba's Nitro Pounce, 900 px/s up).
const CLIMB = reachFor(900);
const RULES = PLACEMENT.rules;
const stores = (ps: readonly { store?: boolean }[]) => ps.flatMap((p, i) => (p.store ? [i + 1] : []));
const errors = (platforms: Parameters<typeof checkClimb>[0]['platforms'], walls: Parameters<typeof checkClimb>[0]['walls']) =>
  checkClimb({ platforms, walls }, P, CLIMB).filter((i) => i.severity === 'error');

test('N platforms make five tiers of N/5, the endless one included, endless after N', () => {
  const plan = evenPlan(TIERS, 1000);
  assert.deepEqual(
    plan.map((t) => [t.tier, t.from, t.to]),
    TIERS.map((t, i) => [t.id, i * 200 + 1, (i + 1) * 200]),
  );
  assert.deepEqual(planProblems(plan), []);
  assert.equal(planLength(plan), 1000);
  assert.equal(tierOf(plan, 801, TIERS), TIERS[4].id, 'the Peak is the last fifth');
  assert.equal(tierOf(plan, 1500, TIERS), TIERS[4].id, 'and endless after');
  assert.ok(progressForPlatform(plan, 800, TIERS) < progressForPlatform(plan, 801, TIERS));
  assert.ok(progressForPlatform(plan, 801, TIERS) >= TIERS[4].backgroundStart);
  // A remainder goes to the last tier.
  const odd = evenPlan(TIERS, 1003);
  assert.equal(odd[3].to, 800);
  assert.equal(odd[4].to, 1003);
  assert.equal(storeEveryOf(plan, TIERS, 200), 200);
  assert.equal(storeEveryOf(evenPlan(TIERS, 500), TIERS, 200), 100);
  assert.equal(storeEveryOf(defaultPlan(TIERS), TIERS, 200), 200, 'an old plan keeps the rules spacing');
});

test('Generate: a store on every multiple of N/5, and no errors', () => {
  for (const [total, seed] of [[1000, 3], [500, 8]]) {
    const plan = evenPlan(TIERS, total);
    const every = storeEveryOf(plan, TIERS, RULES.stores.everyFloors);
    const made = generateClimbPlatforms(plan, TIERS, seed, RULES, CLIMB, undefined, undefined, [], { storeEvery: every, reference: plan });
    assert.equal(made.platforms.length, total);
    assert.deepEqual(stores(made.platforms), [1, 2, 3, 4, 5].map((k) => k * every), `${total}: stores on every ${every}th floor`);
    assert.deepEqual(errors(made.platforms, made.walls), [], `${total} (seed ${seed})`);
  }
});

test('Range generate carries on from the floor below, and past the end grows the climb', () => {
  const plan = evenPlan(TIERS, 1000);
  const { platforms, walls } = generateClimbPlatforms(plan, TIERS, 5, RULES, CLIMB, undefined, undefined, [], { storeEvery: 200, reference: plan });
  // A middle range: as many floors as asked, the store kept on its multiple.
  const mid = generateRange(platforms.slice(0, 389), 390, 410, 77, RULES, CLIMB, 200, walls);
  assert.equal(mid.platforms.length, 21);
  assert.deepEqual(stores(mid.platforms).map((i) => i + 389), [400]);
  // Past the end: #1001–#1100 (no store until #1200).
  const more = generateRange(platforms, 1001, 1100, 9, RULES, CLIMB, 200, walls);
  assert.equal(more.platforms.length, 100);
  assert.deepEqual(stores(more.platforms), []);
  const grown = [...platforms, ...more.platforms];
  assert.ok(grown[1000].h > grown[999].h, 'carries on above the old top');
  assert.deepEqual(errors(grown, [...walls, ...more.walls]), []);
  const toStore = generateRange(grown, 1101, 1200, 4, RULES, CLIMB, 200, walls);
  assert.equal(toStore.platforms[99].store, true, '#1200 is a store');
});

// The World Generator's stage table (owner, 2026-10-27): each climb sets its own floors per
// stage and its store spacing; every floor is generated.
test('a climb\'s stage table makes its plan, all generated; 0 leaves a stage out', () => {
  const plan = planFromFloors(TIERS, [50, 0, 120, 30]);
  assert.deepEqual(plan.map((t) => [t.tier, t.from, t.to]), [[TIERS[0].id, 1, 50], [TIERS[2].id, 51, 170], [TIERS[3].id, 171, 200]]);
  assert.ok(plan.every((t) => t.ranges.length === 1 && t.ranges[0].mode === 'auto'), 'no hand-made stretch');
  assert.deepEqual(planProblems(plan), []);
  assert.equal(planLength(plan), 200);
  assert.equal(tierOf(plan, 201, TIERS), TIERS[TIERS.length - 1].id, 'the endless stage after the last floor');
  const made = generateClimbPlatforms(plan, TIERS, 3, RULES, CLIMB, undefined, undefined, [], { storeEvery: 40, reference: plan });
  assert.equal(made.platforms.length, 200);
  assert.deepEqual(made.platforms.flatMap((p, i) => (p.store ? [i + 1] : [])), [40, 80, 120, 160, 200], 'a store every 40 floors');
});

// Treats per stage (owner, 2026-10-28): the table's count is placed exactly (one per
// platform at most, none on movers, mushrooms or stores); a stage without one, by chance.
test('a stage\'s treat count: exactly that many treats there', () => {
  const plan = planFromFloors(TIERS, [100, 0, 150, 50], [12, 99, 0, 25]);
  assert.deepEqual(plan.map((t) => t.treats), [12, 0, 25], 'the left-out stage drops its count');
  const made = generateClimbPlatforms(plan, TIERS, 8, RULES, CLIMB, undefined, undefined, [], { reference: plan });
  const rules = { route: 0.15, bonus: 0.04, aboveSurface: 48, bonusFeetRise: 1.4, hitRadius: 24 };
  const treats = generateClimbTreats(plan, made.platforms, 8, rules, P);
  const inStage = (from: number, to: number) => {
    const low = from > 1 ? made.platforms[from - 2].h : -Infinity;
    return treats.filter((t) => t.h > low && t.h <= made.platforms[to - 1].h + 500 && (to === 300 || t.h < made.platforms[to].h + 1)).length;
  };
  assert.equal(treats.length, 37);
  assert.equal(inStage(1, 100), 12);
  // Each treat over a platform that can have one, one per platform.
  const hosts = treats.map((t) => made.platforms.findIndex((p) => Math.round((p.left + p.right) / 2) === t.x && t.h > p.h && t.h - p.h < 600));
  assert.ok(hosts.every((i) => i >= 0 && made.platforms[i].kind !== 'mover' && !made.platforms[i].mushroom && !made.platforms[i].store));
  assert.equal(new Set(hosts).size, hosts.length);
  // The same seed, the same treats; no count, by chance as before.
  assert.deepEqual(generateClimbTreats(plan, made.platforms, 8, rules, P), treats);
  const byChance = generateClimbTreats(plan.map(({ treats: _t, ...rest }) => rest), made.platforms, 8, rules, P);
  assert.ok(byChance.length > 20, `${byChance.length} by chance`);
  // More than the stage has platforms for: one on each that can have one.
  const many = generateClimbTreats(planFromFloors(TIERS, [100], [500]), made.platforms, 8, rules, P);
  const eligible = made.platforms.slice(0, 100).filter((p) => p.kind !== 'mover' && !p.mushroom && !p.store).length;
  assert.equal(many.length, eligible);
});

test('a climb\'s own store spacing wins; without one, the old rule', () => {
  assert.equal(climbStoreEvery({ plan: defaultPlan(TIERS), storeEvery: 75 }, TIERS, 200), 75);
  assert.equal(climbStoreEvery({ plan: defaultPlan(TIERS) }, TIERS, 200), 200);
});
