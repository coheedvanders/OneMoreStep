// Unit tests for the smart platform floors (owner, 2026-10-30): one difficulty 0–1 by
// floor, scaled by the climb type; as it rises the normal gap grows, platforms narrow and
// leaves, falling and fading platforms, storms and bees come more often. Atlas climbs
// barely feel it.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { DANGERS } from '../shared/src/config/dangerConfig.ts';
import { PLACEMENT } from '../shared/src/config/placementConfig.ts';
import { validateWorld } from '../shared/src/content/schema.ts';
import { defaultPlan, type ClimbPlatform, type ClimbType } from '../shared/src/levels/climb.ts';
import { difficultyAt, easeBand, risingChance } from '../shared/src/levels/difficulty.ts';
import { generateClimbPlatforms } from '../shared/src/levels/generator.ts';
import { behaviorChance } from '../shared/src/levels/hazards.ts';
import { assistedReach, momentumReach, riseFor, type PlacementReach } from '../shared/src/levels/placement.ts';
import type { ReachParams } from '../shared/src/levels/reach.ts';

const RULES = PLACEMENT.rules;
const D = RULES.difficulty;
// The game's physics values (reachConfig.ts), without Phaser.
const P: ReachParams = {
  jumpVelocity: 1040, gravity: 2600, runSpeed: 400, bodyWidth: 72, bodyHeight: 116, launchVelocity: 1500,
  capOfHost: 0.5, bodyOfCap: 0.8, mushroomHeightPerHostWidth: 0.5 * 0.9229, trunkCorePerHeight: 431 / 1215, trunkTopInsetPerHeight: 16 / 1215,
  jumpEfficiency: 199 / 208, launchEfficiency: 389 / 433, riseSafety: 0.85, reachSafety: 0.8,
};
const REACH: PlacementReach = {
  normal: P,
  momentum: momentumReach(P, 0.5, 600),
  skill: assistedReach(P, { doubleJumps: 0, skillRise: riseFor(900, P) }),
  doubleJump: assistedReach(P, { doubleJumps: 1, skillRise: riseFor(900, P) }),
};
const world = validateWorld(JSON.parse(readFileSync(new URL('../game/content/worlds/the-sprout-trail/world.json', import.meta.url), 'utf8')), 'world.json');
const at = (type: ClimbType) => (floor: number) => difficultyAt(floor, type, D);

test('difficulty: from the floor alone, full at #1000 in endless climbs, 0.3 of it in atlas climbs', () => {
  assert.equal(difficultyAt(1, 'endless', D), 0.001);
  assert.equal(difficultyAt(500, 'endless', D), 0.5);
  assert.equal(difficultyAt(1000, 'endless', D), 1);
  assert.equal(difficultyAt(5000, 'endless', D), 1, 'held at full past #1000');
  assert.ok(Math.abs(difficultyAt(442, 'atlas', D) - 0.1326) < 1e-9, 'atlas climb 1 tops out near 0.13');
  assert.equal(difficultyAt(5000, 'atlas', D), 0.3);
  for (const type of ['atlas', 'endless'] as const) {
    for (let f = 1; f < 1500; f += 7) assert.ok(at(type)(f + 7) >= at(type)(f), `${type}: never easier higher up`);
  }
});

test('the bands ease from easy to hard: the normal gap 240–255 → 315–330, widths 130–240 → 90–160', () => {
  assert.deepEqual(easeBand(RULES.gaps.normal, D.hard.normalGap, 0), [240, 255]);
  assert.deepEqual(easeBand(RULES.gaps.normal, D.hard.normalGap, 0.5), [277.5, 292.5]);
  assert.deepEqual(easeBand(RULES.gaps.normal, D.hard.normalGap, 1), [315, 330]);
  assert.deepEqual(easeBand(RULES.backbone.width, D.hard.width, 1), [90, 160]);
  // Two hops of at most a comfortable normal jump (199 × 0.85 − 4 px) still make the hardest gap.
  assert.ok(D.hard.normalGap[1] <= 2 * (199 * P.riseSafety - 4) + 0.5);
  assert.ok(D.hard.width[0] >= RULES.backbone.minWidth);
});

test('chances rise with the difficulty from their first floor; atlas climbs barely rise', () => {
  assert.equal(risingChance([0.1, 0.22], 0.5, 0.5), 0.1, 'its first-floor chance');
  assert.ok(Math.abs(risingChance([0.1, 0.22], 1, 0.5) - 0.22) < 1e-9, 'its hard chance at full difficulty');
  assert.equal(risingChance([0.05, 0.1], 1, 1), 0.1, 'starting at full difficulty: hard at once');
  const H = RULES.hazards;
  assert.equal(behaviorChance('fading', 500, H, at('endless')), 0.1, 'fading 10% at #500 (owner)');
  assert.ok(Math.abs(behaviorChance('fading', 1000, H, at('endless')) - 0.22) < 1e-9);
  assert.ok(Math.abs(behaviorChance('falling', 1000, H, at('endless')) - 0.25) < 1e-9);
  assert.ok(behaviorChance('falling', 442, H, at('atlas')) < 0.1, 'atlas: falling still near its 8% at the top of atlas climb 1');
  const storm = DANGERS.generate.punisher;
  const stormAt = (type: ClimbType, f: number) => risingChance(storm.chance, at(type)(f), at(type)(storm.from));
  assert.equal(stormAt('endless', 800), 0.06);
  assert.ok(Math.abs(stormAt('endless', 1000) - 0.12) < 1e-9);
  assert.ok(stormAt('atlas', 1000) < 0.07);
});

// Generated climbs over the world's default plan (800 floors), three seeds each.
function stats(type: ClimbType, from: number, to: number) {
  const gaps: number[] = [];
  const widths: number[] = [];
  let leaves = 0;
  let timed = 0;
  let n = 0;
  for (const seed of [1, 7, 2026]) {
    const ps: ClimbPlatform[] = generateClimbPlatforms(defaultPlan(world.tiers), world.tiers, seed, RULES, REACH, undefined, undefined, [], { type }).platforms;
    for (let i = from - 1; i < to && i < ps.length; i++) {
      const p = ps[i];
      n++;
      if (p.kind === 'leaf') leaves++;
      if (p.behavior) timed++;
      if (i >= 2 && !p.gate && !ps[i - 1].gate && !ps[i - 1].mover && !ps[i - 2].mover && !ps[i - 1].mushroom && !ps[i - 2].mushroom) gaps.push(p.h - ps[i - 2].h);
      if (!p.store && !p.gate && !p.anchor && (i + 1) % RULES.breather.everyFloors !== 0) widths.push(p.right - p.left);
    }
  }
  const median = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
  return { gap: median(gaps), width: median(widths), leaves: leaves / n, timed: timed / n };
}

test('generated endless climbs: gaps grow, widths shrink, leaves and falling/fading platforms rise with the floor', () => {
  const low = stats('endless', 1, 200);
  const high = stats('endless', 601, 800);
  assert.ok(high.gap >= low.gap + 12, `normal gap median ${low.gap} → ${high.gap} px`);
  assert.ok(high.width <= low.width - 20, `width median ${low.width} → ${high.width} px`);
  assert.ok(high.leaves > low.leaves * 1.2, `leaves ${(low.leaves * 100).toFixed(1)}% → ${(high.leaves * 100).toFixed(1)}%`);
  assert.ok(high.timed > low.timed * 2, `falling/fading ${(low.timed * 100).toFixed(1)}% → ${(high.timed * 100).toFixed(1)}%`);
});

// The owner's bug report (2026-10-30): "lower floors still getting the max alternate
// distance". The actual #n → #n+2 gaps of a generated endless climb: small and easy at the
// bottom (the easy band, hops ~120–128 px), growing step by step to the hard band at the top.
test('generated endless climbs: low floors get small gaps, growing gradually to the max higher up', () => {
  const ranges = [[1, 50], [51, 200], [201, 400], [401, 600], [601, 800]] as const;
  const medians = ranges.map(([a, b]) => stats('endless', a, b).gap);
  const [lo, hi] = RULES.gaps.normal;
  assert.ok(medians[0] >= lo - 1 && medians[0] <= hi + 3, `#1–50 median ${medians[0]} px, in the easy band ${lo}–${hi}`);
  assert.ok(medians[0] <= D.hard.normalGap[0] - 50, `#1–50 well under the max (${medians[0]} px)`);
  for (let k = 1; k < medians.length; k++) assert.ok(medians[k] > medians[k - 1], `medians rise range by range: ${medians.join(' → ')} px`);
  assert.ok(medians[medians.length - 1] >= 295, `#601–800 median ${medians[medians.length - 1]} px, near the max`);
});

test('generated atlas climbs stay light: high floors close to the easy values, easier than endless', () => {
  // Atlas climb 1 is 442 floors: its bottom and its top 200.
  const low = stats('atlas', 1, 200);
  const high = stats('atlas', 243, 442);
  const endless = stats('endless', 243, 442);
  assert.ok(high.gap - low.gap <= 10, `atlas gap median ${low.gap} → ${high.gap} px`);
  assert.ok(low.width - high.width <= 15, `atlas width median ${low.width} → ${high.width} px`);
  assert.ok(high.gap < endless.gap && high.width > endless.width, 'easier than endless at the same floors');
  assert.ok(high.timed < endless.timed, 'fewer falling/fading platforms than endless');
});
