// What each stage lets the generator place and the run bring (owner, 2026-10-27:
// world.json stage `platforms` and `dangers`): the file's lists, checked and
// normalised; the generator leaving out what a stage leaves out and bringing what it
// turns on from the stage's start; the storm and bees by the lists and climb ranges.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { withSavedLayout } from './savedLayout.ts';
import { PLACEMENT } from '../shared/src/config/placementConfig.ts';
import { DANGERS } from '../shared/src/config/dangerConfig.ts';
import { validateWorld } from '../shared/src/content/schema.ts';
import { defaultPlan, evenPlan, type WorldTier } from '../shared/src/levels/climb.ts';
import { generateClimbPlatforms, randomClimb } from '../shared/src/levels/generator.ts';
import { assistedReach, momentumReach, riseFor, type PlacementReach } from '../shared/src/levels/placement.ts';
import type { ReachParams } from '../shared/src/levels/reach.ts';
import { canTarget } from '../shared/src/levels/storm.ts';
import { allowsDanger, gapAllowed, platformStart, stageAt, typeStart } from '../shared/src/levels/stageAllow.ts';

const WORLD_FILE = 'game/content/worlds/the-sprout-trail/world.json';
const saved = () => JSON.parse(readFileSync(new URL(`../${WORLD_FILE}`, import.meta.url), 'utf8')) as Record<string, unknown> & { stages: Record<string, unknown>[] };
// The world without its stage lists (the usual rules).
const raw = () => {
  const w = saved();
  for (const s of w.stages) {
    delete s.platforms;
    delete s.dangers;
    delete s.gaps;
  }
  return w;
};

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

test('the saved world\'s stage lists generate the same climbs as the usual rules', () => {
  const listed = withSavedLayout(validateWorld(saved(), WORLD_FILE).tiers);
  const usual = withSavedLayout(validateWorld(raw(), WORLD_FILE).tiers);
  assert.ok(listed.every((t) => t.allow?.platforms && t.allow.dangers), 'every stage has its lists');
  for (const plan of [defaultPlan(usual), evenPlan(usual, 1000)]) {
    for (const seed of [7, 99]) {
      const a = generateClimbPlatforms(plan, listed, seed, PLACEMENT.rules, REACH);
      const b = generateClimbPlatforms(plan, usual, seed, PLACEMENT.rules, REACH);
      assert.deepEqual(a, b, `seed ${seed}`);
    }
    // And the storm comes where it did: from #800 only.
    const at = stageAt(plan, listed);
    for (const f of [1, 300, 700, 799, 800, 999, 1500]) assert.equal(f >= typeStart(at(f), 'punisher', 800, 'dangers'), f >= 800, `storm at #${f}`);
    for (const f of [1, 999, 1500]) assert.equal(f >= typeStart(at(f), 'chaser', Infinity, 'dangers'), false, `no bees at #${f}`);
  }
});

test('a stage without lists allows everything (the usual rules)', () => {
  const tiers = withSavedLayout(validateWorld(raw(), WORLD_FILE).tiers);
  assert.ok(tiers.every((t) => t.allow === undefined));
  const stage = stageAt(defaultPlan(tiers), tiers)(10);
  assert.equal(platformStart(stage, 'temporary', 30), 30, 'its usual floor');
  assert.equal(allowsDanger(stage, 'chaser'), true);
  assert.equal(799 >= typeStart(stage, 'punisher', 800, 'dangers'), false);
  assert.equal(800 >= typeStart(stage, 'punisher', 800, 'dangers'), true, 'the usual rule');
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
  // Floor gaps (owner, 2026-10-28): a toggle each, normalised like the lists.
  const gaps = raw();
  gaps.stages[2].gaps = ['normal', 'skill'];
  const gapTiers = validateWorld(gaps, WORLD_FILE).tiers;
  assert.deepEqual(gapTiers[2].allow, { gaps: ['normal', 'skill'] });
  assert.equal(gapAllowed({ allow: gapTiers[2].allow, from: 1, to: 2 }, 'double-jump'), false);
  assert.equal(gapAllowed({ allow: gapTiers[2].allow, from: 1, to: 2 }, 'skill'), true);
  assert.equal(gapAllowed(undefined, 'double-jump'), true, 'no list: normal, double jump, skill');
  assert.equal(gapAllowed(undefined, 'normal-skill'), false, 'no list: no combinations');
  for (const bad of [['jump'], ['normal', 'normal'], 'normal']) {
    const wrong = raw();
    wrong.stages[0].gaps = bad;
    assert.throws(() => validateWorld(wrong, WORLD_FILE), /stages\[0\]\.gaps/);
  }
});

test('a list keeps a type from its usual floor inside the stage, brings it from the stage start otherwise, or leaves it out', () => {
  const base = withSavedLayout(validateWorld(raw(), WORLD_FILE).tiers);
  const last = base.length - 1;
  const tiers: WorldTier[] = base.map((t, i) => (i === 0 ? { ...t, allow: { platforms: ['temporary', 'fading'], dangers: ['punisher'] } } : i === last ? { ...t, allow: { dangers: ['chaser'] } } : t));
  const at = stageAt(defaultPlan(tiers), tiers);
  const first = at(5); // #1–100
  assert.deepEqual([first.from, first.to], [1, 100]);
  assert.equal(platformStart(first, 'temporary', 30), 30, 'leaves keep #30, inside the stage');
  assert.equal(platformStart(first, 'fading', 500), 1, 'fading, usually #500, comes from #1');
  assert.equal(platformStart(first, 'moving', 60), Infinity, 'movers left out');
  assert.equal(platformStart(at(150), 'fading', 500), 500, 'a stage without a list: the usual floor');
  assert.equal(3 >= typeStart(first, 'punisher', 800, 'dangers'), true, 'the storm turned on in stage 1');
  assert.equal(5000 >= typeStart(at(5000), 'punisher', 800, 'dangers'), false, 'the endless stage lists only the bees');
  assert.equal(5000 >= typeStart(at(5000), 'chaser', Infinity, 'dangers'), true, 'the bees, listed');
});

// Placed dangers (owner, 2026-10-28): the generator puts storm clouds and bees by platforms
// only where a stage lists them, the storm from #800 by the usual rule, the bees only where
// listed; each with a trigger and a side its kind can take. In endless climbs the bees
// also come unlisted from their endlessFrom (owner, 2026-10-30).
test('generated storms and bees keep to the stage lists, each with a trigger and a side', () => {
  const base = withSavedLayout(validateWorld(raw(), WORLD_FILE).tiers);
  const plan = defaultPlan(base);
  const first = plan[0];
  const tiers: WorldTier[] = base.map((t, i) => ({ ...t, allow: { dangers: i === 0 ? ['chaser'] : [] } }));
  const atlas = { type: 'atlas' } as const;
  const made = generateClimbPlatforms(plan, tiers, 4, PLACEMENT.rules, REACH, undefined, undefined, [], atlas);
  assert.ok(made.dangers.length > 0, 'bees in stage 1');
  for (const d of made.dangers) {
    assert.equal(d.kind, 'chaser');
    assert.ok(d.platform >= first.from && d.platform <= first.to, `bees by #${d.platform}, in stage 1`);
    assert.ok(['above', 'left', 'right'].includes(d.side) && ['visible', 'passed', 'touched', 'collision'].includes(d.trigger.on));
    assert.equal(d.generated, true);
  }
  // Without lists: the storm from #800, no bees (they come only where listed).
  const climb = generateClimbPlatforms(plan, base, 4, PLACEMENT.rules, REACH, undefined, undefined, [], atlas);
  const usual = climb.dangers;
  assert.ok(usual.some((d) => d.kind === 'punisher'));
  assert.ok(usual.every((d) => d.kind !== 'chaser' && (d.kind !== 'punisher' || d.platform >= 800)));
  // An endless climb: bees too, unlisted, from #800 (DANGERS.generate.chaser.endlessFrom).
  const endless = generateClimbPlatforms(plan, tiers.map((t) => ({ ...t, allow: { dangers: [] } })), 4, PLACEMENT.rules, REACH, undefined, undefined, [], { type: 'endless' }).dangers;
  assert.ok(endless.some((d) => d.kind === 'chaser'), 'bees in an endless climb');
  assert.ok(endless.every((d) => d.kind === 'chaser' && d.platform >= DANGERS.generate.chaser.endlessFrom!), 'unlisted bees from #800 only');
  // A storm only by a plain platform whose take-off can be waited on.
  for (const d of usual) if (d.kind === 'punisher') assert.ok(canTarget(climb.platforms, d.platform), `storm by #${d.platform}`);
});

test('the generator leaves out what a stage leaves out, and keeps the rest', () => {
  const base = withSavedLayout(validateWorld(raw(), WORLD_FILE).tiers);
  const plan = defaultPlan(base);
  const none: WorldTier[] = base.map((t) => ({ ...t, allow: { platforms: [], dangers: [] } }));
  const strict = generateClimbPlatforms(plan, none, 7, PLACEMENT.rules, REACH);
  assert.ok(strict.platforms.every((p) => p.kind === 'standard' && !p.mushroom && !p.behavior), 'only standard floors (and stores)');
  assert.equal(strict.walls.length, 0, 'no wall-bounce gates');
  assert.ok(strict.platforms.some((p) => p.store), 'stores still come');
  const free = generateClimbPlatforms(plan, base, 7, PLACEMENT.rules, REACH);
  assert.ok(free.platforms.some((p) => p.kind === 'leaf') && free.platforms.some((p) => p.kind === 'mover') && free.platforms.some((p) => p.mushroom), 'without lists every type still comes');
  assert.ok(free.walls.length > 0);
  // Fading platforms turned on in the first stage come below #500 (from its start).
  const fadingEarly: WorldTier[] = base.map((t, i) => (i === 0 ? { ...t, allow: { platforms: ['fading'] } } : t));
  const early = generateClimbPlatforms(plan, fadingEarly, 7, PLACEMENT.rules, REACH);
  assert.ok(early.platforms.slice(0, plan[0].to).some((p) => p.behavior === 'fading'), 'a fading platform in stage 1');
  assert.ok(early.platforms.slice(0, plan[0].to).every((p) => p.kind === 'standard' && !p.mushroom), 'and nothing else it left out');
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
  const base = withSavedLayout(validateWorld(raw(), WORLD_FILE).tiers);
  const noPushers: WorldTier[] = base.map((t) => ({ ...t, allow: { dangers: ['punisher', 'chaser'] } }));
  const { climb, generator } = randomClimb('the-sprout-trail', noPushers, 3, PLACEMENT.rules, REACH);
  const more = generator.generate(climb.platforms, 600, climb.platforms.length + 1);
  assert.ok(more.length === 600);
  assert.equal(generator.dangers.filter((d) => d.kind === 'pusher-blocker').length, 0);
  const { generator: withPushers, climb: c2 } = randomClimb('the-sprout-trail', base, 3, PLACEMENT.rules, REACH);
  withPushers.generate(c2.platforms, 600, c2.platforms.length + 1);
  assert.ok(withPushers.dangers.some((d) => d.kind === 'pusher-blocker'), 'without lists the Peak has pushers');
});
