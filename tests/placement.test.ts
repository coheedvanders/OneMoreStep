// Unit tests for the placement rules, through the random run (dev room): a playable
// random climb with an easy backbone and occasional gates that need help (momentum,
// skill, double jump, wall bounce).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { savedWorld } from './savedLayout.ts';
import { PLACEMENT } from '../shared/src/config/placementConfig.ts';
import { validateWorld } from '../shared/src/content/schema.ts';
import { mulberry32, randomClimb } from '../shared/src/levels/generator.ts';
import { assistedReach, HELP_GAPS, momentumReach, PlatformGenerator, reachesTrunk, riseFor, type PlacementReach, type PlacementRules } from '../shared/src/levels/placement.ts';
import { wallBury } from '../shared/src/levels/wallAnchor.ts';
import { STAGE_GAPS } from '../shared/src/content/schema.ts';
import type { ClimbPlatform, ClimbType } from '../shared/src/levels/climb.ts';
import { difficultyAt, easeBand } from '../shared/src/levels/difficulty.ts';
import { arcConflicts, BASE_SURFACE, canHop, jumpRise, trunkConflicts, type ReachParams } from '../shared/src/levels/reach.ts';

// The game's physics values (reachConfig.ts), without Phaser.
const P: ReachParams = {
  jumpVelocity: 1040, gravity: 2600, runSpeed: 400, bodyWidth: 72, bodyHeight: 116, launchVelocity: 1500,
  capOfHost: 0.5, bodyOfCap: 0.8, mushroomHeightPerHostWidth: 0.5 * 0.9229, trunkCorePerHeight: 431 / 1215, trunkTopInsetPerHeight: 16 / 1215,
  jumpEfficiency: 199 / 208, launchEfficiency: 389 / 433, riseSafety: 0.85, reachSafety: 0.8,
};
const reachFor = (skillUp: number): PlacementReach => ({
  normal: P,
  momentum: momentumReach(P, 0.5, 600),
  skill: assistedReach(P, { doubleJumps: 0, skillRise: riseFor(skillUp, P) }),
  doubleJump: assistedReach(P, { doubleJumps: 1, skillRise: riseFor(skillUp, P) }),
});
const BOBA = reachFor(900);
const CHOCO = reachFor(1150);
// The shipped rules.
const RULES: PlacementRules = PLACEMENT.rules;
// The world with the stage sizes its saved climbs use (tests/savedLayout.ts).
const world = savedWorld();

test('assisted reach: a normal jump plus a double jump plus the skill; momentum: 1.5× height at run speed', () => {
  const pounce = riseFor(900, P);
  assert.ok(Math.abs(jumpRise(assistedReach(P, { doubleJumps: 1, skillRise: pounce })) - (2 * jumpRise(P) + pounce)) < 1e-6);
  assert.ok(Math.abs(jumpRise(momentumReach(P, 0.5, 600)) - 1.5 * jumpRise(P)) < 1e-6);
});

for (const [pet, reach] of [['Boba', BOBA], ['Choco', CHOCO]] as const) {
  test(`${pet}: the backbone is normal jumps; gates are rare, need exactly their help, and come after a runway`, () => {
    const variants = new Set<string>();
    for (const seed of [1, 77, 2026]) {
      const { climb, generator } = randomClimb(world.id, world.tiers, seed, RULES, reach);
      const ps = climb.platforms;
      assert.equal(ps.length, 999);
      const gateFloors = new Map(generator.gates.map((g) => [g.floor, g.kind]));
      let normal = 0;
      ps.forEach((pl, i) => {
        const floor = i + 1;
        const prev = i === 0 ? BASE_SURFACE : ps[i - 1];
        assert.ok(pl.left >= 0 && pl.right <= 720, `seed ${seed}: #${floor} inside the world`);
        const kind = gateFloors.get(floor);
        if (!kind) {
          assert.ok(canHop(prev, pl, P).ok, `seed ${seed}: #${floor} a normal jump`);
          normal++;
          return;
        }
        assert.equal(canHop(prev, pl, P).ok, false, `seed ${seed}: gate #${floor} needs help`);
        if (kind === 'wall') {
          // A trunk on a side (owner, 2026-10-28): its back in the edge (0–50% of its solid
          // width buried), its face into the playable area; the launch platform before it
          // and the receiver after it at the owner's gaps; the approach as planned.
          const launch = ps[i - 1];
          const cfg = RULES.gates.wall;
          const trunk = climb.walls.find((w) => w.bottomH - launch.h >= cfg.launch.rise[0] - 0.5 && w.bottomH - launch.h <= cfg.launch.rise[1] + 0.5 && pl.h - w.bottomH >= cfg.receiver.rise[0] - 0.5 && pl.h - w.bottomH <= cfg.receiver.rise[1] + 0.5);
          assert.ok(trunk, `seed ${seed}: a trunk between launch #${floor - 1} and receiver #${floor}`);
          const height = trunk!.topH - trunk!.bottomH;
          assert.ok(height >= cfg.height[0] && height <= cfg.height[1], `seed ${seed}: trunk ${height} px tall`);
          const bury = wallBury(trunk!, P.trunkCorePerHeight * height);
          assert.ok(bury >= cfg.bury[0] - 0.01 && bury <= cfg.bury[1] + 0.01, `seed ${seed}: trunk #${floor} ${Math.round(bury * 100)}% buried`);
          const gapOf = (q: { left: number; right: number }) => (trunk!.faceDir > 0 ? q.left - trunk!.faceX : trunk!.faceX - q.right);
          assert.ok(gapOf(launch) >= cfg.launch.gap[0] - 0.5 && gapOf(launch) <= cfg.launch.gap[1] + 0.5, `seed ${seed}: launch #${floor - 1} ${gapOf(launch)} px from the face`);
          assert.ok(gapOf(pl) >= cfg.receiver.gap[0] - 0.5 && gapOf(pl) <= cfg.receiver.gap[1] + 0.5, `seed ${seed}: receiver #${floor} ${gapOf(pl)} px from the face`);
          assert.equal(canHop(prev, pl, reach.momentum).ok, false, `seed ${seed}: wall gate #${floor} needs more than momentum`);
          const approach = generator.gates.find((g) => g.floor === floor)!.approach!;
          variants.add(approach === 'normal' ? 'normal' : 'help');
          const help = approach === 'normal' ? P : HELP_GAPS[approach].help === 'doubleJumpOnly' ? assistedReach(P, { doubleJumps: 1, skillRise: 0 }) : reach[HELP_GAPS[approach].help];
          assert.ok(reachesTrunk(launch, trunk!, help), `seed ${seed}: trunk of #${floor} reachable by its approach (${approach})`);
          if (approach !== 'normal') assert.equal(reachesTrunk(launch, trunk!, P), false, `seed ${seed}: trunk of #${floor} needs ${approach}`);
        } else if (kind === 'momentum') assert.ok(canHop(prev, pl, reach.momentum).ok, `seed ${seed}: gate #${floor} reachable with momentum`);
        else assertHelpGap(ps, i, generator.gates.find((g) => g.floor === floor)!.gap!, reach, `seed ${seed}`);
        // The runway before a gate: a wide plain standard platform.
        const runway = ps[i - 1];
        assert.ok(runway.kind === 'standard' && !runway.mover && !runway.mushroom && runway.right - runway.left >= (kind === 'wall' ? RULES.backbone.minWidth : 220), `seed ${seed}: runway before #${floor}`);
        assert.ok(floor >= RULES.gates.fromFloor, `seed ${seed}: no gate before #${RULES.gates.fromFloor}`);
      });
      const gates = generator.gates;
      assert.ok(normal / ps.length > 0.85, `seed ${seed}: ${normal} normal hops`);
      assert.ok(gates.length >= 30 && gates.length <= 110, `seed ${seed}: ${gates.length} gates`);
      for (let k = 1; k < gates.length; k++) assert.ok(gates[k].floor - gates[k - 1].floor > RULES.gates.minHopsBetween, `seed ${seed}: gates apart`);
      assert.ok(gates.filter((g) => g.kind === 'wall').length >= 10, `seed ${seed}: wall gates`);
      assert.ok(climb.walls.length >= gates.filter((g) => g.kind === 'wall').length, `seed ${seed}: trunks for every wall gate`);
      // No normal hop runs into a trunk.
      ps.forEach((pl, i) => {
        if (gateFloors.has(i + 1)) return;
        const how = canHop(i === 0 ? BASE_SURFACE : ps[i - 1], pl, P).how ?? 'jump';
        assert.deepEqual(trunkConflicts(climb, i, how, P), [], `seed ${seed}: the hop to #${i + 1} hits a trunk`);
      });
      const doubles = gates.filter((g) => g.kind === 'doubleJump').map((g) => g.floor);
      assert.ok(doubles.length > 0 && doubles[0] >= RULES.gates.doubleJump.minHops, `seed ${seed}: double-jump gates`);
      for (let k = 1; k < doubles.length; k++) assert.ok(doubles[k] - doubles[k - 1] >= RULES.gates.doubleJump.minHops);
      // Breathers every 50 floors (a store takes every 200th), types phased in.
      for (let f = 50; f <= 999; f += 50) if (f % 200) assert.ok(ps[f - 1].right - ps[f - 1].left >= 400, `seed ${seed}: breather #${f}`);
      assert.deepEqual(ps.flatMap((pl, i) => (pl.store ? [i + 1] : [])), [200, 400, 600, 800]);
      assert.ok(ps.slice(0, 29).every((pl) => pl.kind === 'standard' && !pl.mushroom), `seed ${seed}: only standard before #30`);
      assert.ok(ps.some((pl) => pl.kind === 'leaf') && ps.some((pl) => pl.mover?.axis === 'y') && ps.some((pl) => pl.kind === 'mover' && pl.mushroom));
    }
    assert.deepEqual([...variants].sort(), ['help', 'normal'], 'trunks reached by a normal jump and with help over the seeds');
  });
}

// A help gap (owner, 2026-10-28; HELP_GAPS): its target rises its band above the floor
// before the runway, and its help reaches it from the runway.
function assertHelpGap(ps: readonly ClimbPlatform[], i: number, gap: keyof typeof HELP_GAPS, reach: PlacementReach, label: string): void {
  const { band, help } = HELP_GAPS[gap];
  const rise = ps[i].h - (i >= 2 ? ps[i - 2].h : 0);
  const [lo, hi] = RULES.gaps[band];
  assert.ok(rise >= lo - 0.5 && rise <= hi + 0.5, `${label}: ${gap} gap #${i - 1} → #${i + 1} rises ${rise}`);
  const helpReach = help === 'doubleJumpOnly' ? assistedReach(P, { doubleJumps: 1, skillRise: 0 }) : reach[help];
  assert.ok(canHop(ps[i - 1], ps[i], helpReach).ok, `${label}: ${gap} gap #${i + 1} reachable with its help`);
}

// Normal gaps (owner, 2026-10-28): #n to #n+2 rises RULES.gaps.normal on the backbone,
// widened with the floor's difficulty (owner, 2026-10-30; the random run is endless).
// Not around a gate (its own gap), and not where an up-and-down mover or a mushroom sits
// one or two floors back (the next floor clears the mover's peak or the launch's arc).
function normalGapShare(ps: readonly { h: number; mover?: { axis: string }; mushroom?: unknown }[], gates: ReadonlySet<number>, type: ClimbType = 'endless'): number {
  let inBand = 0;
  let n = 0;
  for (let i = 2; i < ps.length; i++) {
    const floor = i + 1;
    if (gates.has(floor) || gates.has(floor - 1)) continue;
    if ([ps[i - 1], ps[i - 2]].some((q) => q.mover?.axis === 'y' || q.mushroom)) continue;
    n++;
    const rise = ps[i].h - ps[i - 2].h;
    const [lo, hi] = easeBand(RULES.gaps.normal, RULES.difficulty.hard.normalGap, difficultyAt(floor, type, RULES.difficulty));
    if (rise >= lo - 0.5 && rise <= hi + 0.5) inBand++;
  }
  return inBand / n;
}

test('normal gaps: alternate floors (#n to #n+2) rise in the normal band on the backbone (growing with the floor)', () => {
  for (const [reach, seed] of [[BOBA, 1], [CHOCO, 77], [BOBA, 2026]] as const) {
    const { climb, generator } = randomClimb(world.id, world.tiers, seed, RULES, reach);
    const share = normalGapShare(climb.platforms, new Set(generator.gates.map((g) => g.floor)));
    assert.ok(share > 0.95, `seed ${seed}: ${(share * 100).toFixed(1)}% of backbone floors in the normal band`);
  }
});

test("a stage's gap toggles: without double-jump and skill gaps none come; without normal gaps the backbone keeps its old spacing", () => {
  const only = (gaps: ('normal' | 'double-jump' | 'skill')[]) => world.tiers.map((t) => ({ ...t, allow: { ...t.allow, gaps } }));
  const plain = randomClimb(world.id, only(['normal']), 5, RULES, BOBA);
  assert.deepEqual(plain.generator.gates.filter((g) => g.kind === 'doubleJump' || g.kind === 'skill'), []);
  assert.ok(plain.generator.gates.some((g) => g.kind === 'momentum') && plain.generator.gates.some((g) => g.kind === 'wall'), 'momentum and wall gates stay');
  const old = randomClimb(world.id, only(['double-jump', 'skill']), 5, RULES, BOBA);
  const share = normalGapShare(old.climb.platforms, new Set(old.generator.gates.map((g) => g.floor)));
  assert.ok(share < 0.5, `${(share * 100).toFixed(1)}% in the band without normal gaps`);
  assert.ok(old.generator.gates.some((g) => g.kind === 'doubleJump') && old.generator.gates.some((g) => g.kind === 'skill'));
});

test('the combinations (normal + double jump, + skill, + both) are gaps of their own, each in its band, picked among those turned on', () => {
  const allOn = world.tiers.map((t) => ({ ...t, allow: { ...t.allow, gaps: [...STAGE_GAPS] } }));
  const seen = new Set<string>();
  for (const [reach, seed] of [[BOBA, 1], [CHOCO, 77], [BOBA, 2026]] as const) {
    const { climb, generator } = randomClimb(world.id, allOn, seed, RULES, reach);
    for (const g of generator.gates) {
      if (!g.gap) continue;
      seen.add(g.gap);
      assert.equal(HELP_GAPS[g.gap].gate, g.kind);
      assertHelpGap(climb.platforms, g.floor - 1, g.gap, reach, `seed ${seed}`);
    }
  }
  assert.deepEqual([...seen].sort(), STAGE_GAPS.filter((g) => g !== 'normal').sort(), 'every help gap comes');
  // Only the combinations on: no plain double-jump or skill gaps.
  const combos = world.tiers.map((t) => ({ ...t, allow: { ...t.allow, gaps: ['normal', 'normal-double-jump', 'normal-skill', 'normal-double-jump-skill'] as const } }));
  const only = randomClimb(world.id, combos as unknown as typeof world.tiers, 9, RULES, BOBA).generator.gates;
  assert.ok(only.some((g) => g.gap) && only.every((g) => !g.gap || g.gap.startsWith('normal-')));
});

// Side anchors (owner, 2026-10-28: generated, some with a bounce): with the world's
// side-anchor art they come from their unlock floor, flush with an edge, as normal hops;
// those with a bounce later; never falling or fading; none where a stage's list leaves
// them out.
test('generated side anchors: flush with an edge, some with a bounce, normal hops, never falling or fading', () => {
  const art = world.platforms.sideAnchor!;
  const gap = (art.surfaceX[0] - art.bbox[0]) / (art.surfaceX[1] - art.surfaceX[0]);
  const rules: PlacementRules = { ...RULES, sideAnchorGap: gap };
  const from = (k: string) => RULES.unlocks.find((u) => u.kind === k)!.from;
  for (const [reach, seed] of [[BOBA, 4], [CHOCO, 21]] as const) {
    const { climb, generator } = randomClimb(world.id, world.tiers, seed, rules, reach);
    const ps = climb.platforms;
    const gates = new Set(generator.gates.map((g) => g.floor));
    const anchors = ps.map((p, i) => ({ p, floor: i + 1 })).filter(({ p }) => p.anchor);
    assert.ok(anchors.length >= 20, `seed ${seed}: ${anchors.length} side anchors`);
    assert.ok(anchors.some(({ p }) => p.mushroom), `seed ${seed}: some with a bounce`);
    for (const { p, floor } of anchors) {
      assert.ok(floor >= from('anchor'), `seed ${seed}: #${floor} not before #${from('anchor')}`);
      if (p.mushroom) assert.ok(floor >= from('anchorMushroom'), `seed ${seed}: bounce on #${floor}`);
      const w = p.right - p.left;
      const expected = p.anchor === 'left' ? Math.round(w * gap) : Math.round(720 - w * gap - w);
      assert.ok(Math.abs(p.left - expected) <= 1, `seed ${seed}: #${floor} flush with the ${p.anchor} edge`);
      assert.equal(p.behavior, undefined);
      if (!gates.has(floor)) assert.ok(canHop(ps[floor - 2] ?? BASE_SURFACE, p, P).ok, `seed ${seed}: #${floor} a normal hop`);
    }
  }
  const none = world.tiers.map((t) => ({ ...t, allow: { ...t.allow, platforms: (t.allow?.platforms ?? []).filter((k) => k !== 'side-anchor') } }));
  assert.ok(!randomClimb(world.id, none, 4, rules, BOBA).climb.platforms.some((p) => p.anchor), 'none where the lists leave them out');
});

test('a normal jump never skips a floor: no higher platform sits in the arc of a normal hop', () => {
  for (const [reach, seed] of [[BOBA, 3], [CHOCO, 11]] as const) {
    const { climb, generator } = randomClimb(world.id, world.tiers, seed, RULES, reach);
    const ps = climb.platforms;
    const gates = new Set(generator.gates.map((g) => g.floor));
    let checked = 0;
    for (let i = 0; i < ps.length; i++) {
      if (gates.has(i + 1)) continue; // a gate's hop isn't a normal jump
      const how = canHop(i === 0 ? BASE_SURFACE : ps[i - 1], ps[i], P).how ?? 'jump';
      const skipped = arcConflicts(ps, i, how, P).filter((j) => j > i);
      assert.deepEqual(skipped, [], `seed ${seed}: the hop to #${i + 1} could land on #${skipped.map((j) => j + 1).join(', #')}`);
      checked++;
    }
    assert.ok(checked > 850);
  }
});

test('readable spacing: zig-zag, no squeezed stacks, nothing above a store, movers spaced from their peak', () => {
  const { stackedMinRise, side } = RULES.backbone;
  const top = (p: { h: number; mover?: { axis: string; range: number } }) => (p.mover?.axis === 'y' ? p.h + Math.max(0, p.mover.range) : p.h);
  const span = (p: { left: number; right: number; mover?: { axis: string; range: number } }) => {
    const dx = p.mover?.axis === 'x' ? p.mover.range : 0;
    return [p.left + Math.min(0, dx), p.right + Math.max(0, dx)];
  };
  for (const [reach, seed] of [[BOBA, 4], [CHOCO, 21], [BOBA, 988122761]] as const) {
    const { climb, generator } = randomClimb(world.id, world.tiers, seed, RULES, reach);
    const ps = climb.platforms;
    const gates = new Set(generator.gates.map((g) => g.floor));
    let atWall = 0;
    let shortSteps = 0;
    for (let i = 1; i < ps.length; i++) {
      const p = ps[i];
      const below = ps[i - 1];
      if (p.left <= 12 || p.right >= 708) atWall++;
      if (gates.has(i + 1)) continue;
      const [a0, a1] = span(p);
      const [b0, b1] = span(below);
      const overlaps = a0 < b1 && a1 > b0;
      const rise = p.h - top(below);
      assert.ok(rise >= RULES.backbone.rise[0] - 1 || !overlaps, `seed ${seed}: #${i + 1} at least the least rise above #${i}'s top`);
      if (overlaps) assert.ok(rise >= stackedMinRise, `seed ${seed}: #${i + 1} squeezed ${rise} px over #${i}`);
      if (below.store) assert.ok(!overlaps, `seed ${seed}: #${i + 1} sits above the store #${i}`);
      if (Math.abs((p.left + p.right) / 2 - (below.left + below.right) / 2) < side[0]) shortSteps++;
    }
    assert.ok(atWall / ps.length < 0.3, `seed ${seed}: ${atWall} floors at a wall`);
    assert.ok(shortSteps / ps.length < 0.1, `seed ${seed}: ${shortSteps} short sideways steps`);
    // The first 20 floors spread across the screen, not along one wall: both halves, at
    // least 240 px apart.
    const centers = ps.slice(0, 20).map((p) => (p.left + p.right) / 2);
    const spread = Math.max(...centers) - Math.min(...centers);
    assert.ok(centers.some((c) => c < 360) && centers.some((c) => c > 360) && spread >= 240, `seed ${seed}: first floors zig-zag (${Math.round(spread)} px)`);
  }
});

test('the same seed gives the same climb; the endless part keeps going playably', () => {
  assert.deepEqual(randomClimb(world.id, world.tiers, 5, RULES, BOBA).climb, randomClimb(world.id, world.tiers, 5, RULES, BOBA).climb);
  const gen = new PlatformGenerator(RULES, BOBA, mulberry32(9));
  const first = gen.generate([], 999, 1);
  const more = gen.generate(first.slice(-20), 300, 1000);
  const gateFloors = new Set(gen.gates.map((g) => g.floor));
  const wallFloors = new Set(gen.gates.filter((g) => g.kind === 'wall').map((g) => g.floor));
  let prev = first[first.length - 1];
  more.forEach((pl, k) => {
    const floor = 1000 + k;
    if (!wallFloors.has(floor)) assert.ok(canHop(prev, pl, gateFloors.has(floor) ? BOBA.doubleJump : P).ok, `#${floor}`);
    prev = pl;
  });
  // Past the ramp's last step, widths and rises stop changing.
  assert.ok(more.every((pl) => pl.right - pl.left >= 90));
});
