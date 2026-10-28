import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { withSavedLayout } from './savedLayout.ts';
import { PLACEMENT } from '../shared/src/config/placementConfig.ts';
import { validateWorld } from '../shared/src/content/schema.ts';
import { defaultPlan, WORLD_WIDTH, type ClimbWall } from '../shared/src/levels/climb.ts';
import { endlessChunk, generateClimbPlatforms, mulberry32 } from '../shared/src/levels/generator.ts';
import { assistedReach, momentumReach, PlatformGenerator, riseFor, type PlacementReach } from '../shared/src/levels/placement.ts';
import { checkClimb, trunkBox, type ReachParams } from '../shared/src/levels/reach.ts';

// The World Generator's Generate and the endless Peak, by the placement rules (owner,
// 2026-10-23: the random run's rules for every generated climb).

// The real world's tiers (content/worlds/the-sprout-trail/world.json).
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
const generate = (seed: number, plan = defaultPlan(TIERS)) => generateClimbPlatforms(plan, TIERS, seed, RULES, CLIMB);
const errorsOf = (platforms: Parameters<typeof checkClimb>[0]['platforms'], walls: ClimbWall[], reach = CLIMB) =>
  checkClimb({ platforms, walls }, P, reach).filter((i) => i.severity === 'error');

test('a full default climb has no errors, with gates checked by their help, for several seeds', () => {
  for (const seed of [1, 2, 3, 42, 1234]) {
    const { platforms, walls } = generate(seed);
    assert.equal(platforms.length, 999);
    assert.deepEqual(errorsOf(platforms, walls), [], `seed ${seed}`);
    // Choco's Pawquake rises higher than Boba's Pounce, so Choco makes every gate too.
    assert.deepEqual(errorsOf(platforms, walls, reachFor(1150)), [], `seed ${seed}, Choco`);
    const kinds = new Set(platforms.flatMap((p) => (p.gate ? [p.gate] : [])));
    assert.deepEqual([...kinds].sort(), ['doubleJump', 'momentum', 'skill', 'wall'], `seed ${seed}: every kind of gate`);
    assert.ok(walls.length > 0 && walls.every((w) => w.generated), `seed ${seed}: generated trunks, marked`);
  }
});

test('generated platforms stay inside the world and keep climbing', () => {
  const { platforms } = generate(7);
  for (const [i, pl] of platforms.entries()) {
    const path = pl.mover?.axis === 'x' ? [pl.left + Math.min(0, pl.mover.range), pl.right + Math.max(0, pl.mover.range)] : [pl.left, pl.right];
    assert.ok(path[0] >= 0 && path[1] <= WORLD_WIDTH, `#${i + 1} leaves the world: ${JSON.stringify(pl)}`);
    if (i > 0) assert.ok(pl.h > platforms[i - 1].h, `#${i + 1} is not higher than #${i}`);
  }
});

test('types unlock with height, a store every 200 floors, and manual drafts have no gates', () => {
  const plan = defaultPlan(TIERS);
  const { platforms } = generate(99, plan);
  for (const [i, pl] of platforms.entries()) {
    const n = i + 1;
    if (n < 30) assert.ok(pl.kind === 'standard' && !pl.mushroom, `#${n}: only standard platforms before #30`);
    if (n < 150) assert.ok(pl.mover?.axis !== 'y', `#${n}: no up-and-down mover before #150`);
    if (n < 250) assert.ok(!(pl.mover && pl.mushroom), `#${n}: no mushroom on a mover before #250`);
  }
  assert.deepEqual(platforms.flatMap((p, i) => (p.store ? [i + 1] : [])), [200, 400, 600, 800]);
  for (const tier of plan) {
    for (const r of tier.ranges.filter((r) => r.mode === 'manual')) {
      for (let n = r.from; n <= r.to; n++) assert.equal(platforms[n - 1].gate, undefined, `#${n} is in a manual range`);
    }
  }
  assert.ok(platforms.some((pl) => pl.mushroom) && platforms.some((pl) => pl.kind === 'leaf') && platforms.some((pl) => pl.mover?.axis === 'y'), 'every type turns up');
});

test('no mover right after a leaf or a mover, and no two mushrooms in a row', () => {
  for (const seed of [3, 9, 27]) {
    const { platforms } = generate(seed);
    for (let i = 1; i < platforms.length; i++) {
      const prev = platforms[i - 1];
      if (platforms[i].kind === 'mover') assert.ok(prev.kind !== 'leaf' && prev.kind !== 'mover', `seed ${seed} #${i + 1}`);
      if (platforms[i].mushroom) assert.ok(!prev.mushroom, `seed ${seed} #${i + 1}`);
    }
  }
});

test('same seed, same climb; regenerating keeps edited manual ranges', () => {
  const plan = defaultPlan(TIERS);
  const a = generate(5, plan);
  assert.deepEqual(generate(5, plan), a);
  const edited = structuredClone(a.platforms);
  edited[3] = { ...edited[3], left: edited[3].left + 5, right: edited[3].right + 5 }; // #4 is in the manual range 1–20
  const again = generateClimbPlatforms(plan, TIERS, 6, RULES, CLIMB, { plan, platforms: edited }).platforms;
  assert.deepEqual(again[3], edited[3]);
  assert.notDeepEqual(again[50], a.platforms[50]); // an auto platform, new seed
});

test('generated floors keep out of hand-placed trunks', () => {
  const plan = defaultPlan(TIERS);
  const { platforms } = generate(13, plan);
  // A tall hand-placed trunk in the middle of the auto range 21–100.
  const hand: ClimbWall = { faceX: 360, faceDir: 1, bottomH: platforms[40].h, topH: platforms[40].h + 600 };
  const again = generateClimbPlatforms(plan, TIERS, 13, RULES, CLIMB, undefined, undefined, [hand]);
  const box = trunkBox(hand, P);
  for (const pl of again.platforms) assert.ok(!(pl.right > box.left && pl.left < box.right && pl.h > box.bottomH && pl.h < box.h), `a floor inside the trunk: ${JSON.stringify(pl)}`);
  assert.deepEqual(errorsOf(again.platforms, [hand, ...again.walls]), []);
});

test('the endless Peak keeps going in chunks after a climb, with its own trunks', () => {
  const { platforms: climb, walls } = generate(11);
  const gen = new PlatformGenerator(RULES, reachFor(1150), mulberry32(77), { walls });
  const all = [...climb];
  for (let chunk = 0; chunk < 4; chunk++) all.push(...endlessChunk(gen, all.slice(-20), 50, all.length + 1));
  assert.equal(all.length, 1199);
  assert.deepEqual(all.flatMap((p, i) => (i >= 999 && p.store ? [i + 1] : [])), [1000], 'the Peak keeps a store every 200 floors (#1000, then #1200)');
  assert.ok(gen.gates.length > 0, 'the Peak has gates');
  assert.deepEqual(errorsOf(all, [...walls, ...gen.walls], reachFor(1150)), []);
});

test('after adding a manual platform, regenerating keeps every range joined and the later tiers the same shape', () => {
  const plan = defaultPlan(TIERS);
  const a = generate(21, plan).platforms;
  // Add a platform on top of the manual range 1–20 (as the World Generator's toolbox
  // does): that range grows to 1–21 and every later number shifts by one.
  const added = { kind: 'standard' as const, left: 300, right: 460, h: a[19].h + 150 };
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
  const again = generateClimbPlatforms(shifted, TIERS, 21, RULES, CLIMB, { plan: shifted, platforms: edited }, (m) => moves.push(m.delta));
  assert.equal(again.platforms.length, 1000);
  assert.deepEqual(again.platforms[20], added); // the added platform is kept
  // The auto range right after the edit (22–101) is regenerated from the added
  // platform. The next manual range (102–116) moves with it and keeps its layout, so
  // it stays joined…
  for (let i = 101; i < 116; i++) {
    assert.equal(again.platforms[i].left, a[i - 1].left, `#${i + 1} x`);
    assert.equal(again.platforms[i].h - again.platforms[100].h, a[i - 1].h - a[99].h, `#${i + 1} height`);
  }
  // …and the auto ranges after it keep their shape: the rules count floors as if the
  // first tier had its default size, so breathers and the ramp don't move.
  for (let i = 117; i < 300; i++) {
    assert.equal(again.platforms[i].left, a[i - 1].left, `#${i + 1} x`);
    assert.equal(again.platforms[i].h - again.platforms[i - 1].h, a[i - 1].h - a[i - 2].h, `#${i + 1} rise`);
  }
  assert.ok(moves.length > 0 && moves.every((d) => d !== 0));
  assert.deepEqual(errorsOf(again.platforms, again.walls), []);
});

test('falling platforms from #100 and fading from #500, on plain floors only, by the configured chances', () => {
  let eligible500 = 0;
  let fading500 = 0;
  let falling = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const { platforms } = generate(seed);
    platforms.forEach((pl, i) => {
      const n = i + 1;
      if (!pl.behavior) return;
      assert.ok(pl.kind === 'standard' && !pl.mover && !pl.mushroom && !pl.store && !pl.gate, `seed ${seed} #${n}: a behaviour on a plain floor only`);
      if (pl.behavior === 'falling') {
        falling++;
        assert.ok(n >= 100, `seed ${seed} #${n}: no falling platform before #100`);
      }
      if (pl.behavior === 'fading') assert.ok(n >= 500, `seed ${seed} #${n}: no fading platform before #500`);
      const prev = platforms[i - 1];
      if (pl.behavior === 'fading') assert.ok(prev.kind !== 'leaf' && !prev.behavior, `seed ${seed} #${n}: a fading platform after something the pet can wait on`);
    });
    for (let i = 1; i < platforms.length; i++) {
      const prev = platforms[i - 1];
      if (platforms[i].kind === 'mover') assert.ok(prev.kind !== 'leaf' && !prev.behavior && prev.kind !== 'mover', `seed ${seed} #${i + 1}: no mover after a time-limited platform`);
    }
    // Around #500-#599: about 10% of the platforms that could fade do.
    for (let i = 499; i < 599; i++) {
      const pl = platforms[i];
      const prev = platforms[i - 1];
      const couldFade = pl.kind === 'standard' && !pl.mover && !pl.mushroom && !pl.store && !pl.gate && prev.kind !== 'leaf' && !prev.behavior && (pl.behavior !== 'falling');
      if (couldFade || pl.behavior === 'fading') eligible500++;
      if (pl.behavior === 'fading') fading500++;
    }
  }
  const share = fading500 / eligible500;
  assert.ok(share > 0.05 && share < 0.2, `fading share near #500: ${(share * 100).toFixed(1)}% of ${eligible500}`);
  assert.ok(falling > 30, `falling platforms appear: ${falling}`);
});

test('below #100 the climb is unchanged by the behaviours (no dice rolled there)', () => {
  const plan = defaultPlan(TIERS);
  const withHazards = generateClimbPlatforms(plan, TIERS, 31, RULES, CLIMB).platforms.slice(0, 99);
  const without = generateClimbPlatforms(plan, TIERS, 31, { ...RULES, hazards: { falling: { from: 99999, chance: [[0, 0]] }, fading: { from: 99999, chance: [[0, 0]] } } }, CLIMB).platforms.slice(0, 99);
  assert.deepEqual(withHazards, without);
});
