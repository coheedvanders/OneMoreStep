// Unit tests for the placement rules, through the random run (dev room): a playable
// random climb with an easy backbone and occasional gates that need help (momentum,
// skill, double jump, wall bounce).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { PLACEMENT } from '../shared/src/config/placementConfig.ts';
import { validateWorld } from '../shared/src/content/schema.ts';
import { mulberry32, randomClimb } from '../shared/src/levels/generator.ts';
import { assistedReach, momentumReach, PlatformGenerator, riseFor, type PlacementReach, type PlacementRules } from '../shared/src/levels/placement.ts';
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
const world = validateWorld(JSON.parse(readFileSync(new URL('../game/content/worlds/the-sprout-trail/world.json', import.meta.url), 'utf8')), 'world.json');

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
          const runway = ps[i - 1];
          const variant = generator.gates.find((g) => g.floor === floor)!.variant!;
          variants.add(variant);
          if (variant === 'shaft') {
            // Two facing trunks above the runway; the target spans the shaft above them.
            const left = climb.walls.find((w) => w.faceDir === 1 && w.faceX <= runway.left && w.bottomH > runway.h && w.topH <= pl.h && pl.left > w.faceX);
            const right = climb.walls.find((w) => w.faceDir === -1 && w.faceX >= runway.right && w.bottomH > runway.h && w.topH <= pl.h && pl.right < w.faceX);
            assert.ok(left && right, `seed ${seed}: a shaft over the runway of #${floor}`);
            const inner = right!.faceX - left!.faceX;
            assert.ok(inner >= 199 && inner <= 231, `seed ${seed}: shaft #${floor} ${inner} px wide`);
            assert.ok(pl.h - runway.h >= 490, `seed ${seed}: shaft #${floor} two bounces up or more`);
          } else {
            // One trunk out across a 80–180 px gap from the runway, from below the runway
            // up past the target; the target back on the runway's side.
            const gapOf = (w: { faceX: number; faceDir: number }) => (w.faceDir < 0 ? w.faceX - runway.right : runway.left - w.faceX);
            const trunk = climb.walls.find((w) => gapOf(w) >= 80 && gapOf(w) <= 180 && w.bottomH <= runway.h && w.topH > pl.h);
            assert.ok(trunk, `seed ${seed}: a trunk across the gap from the runway of #${floor}`);
            assert.ok(trunk!.faceDir < 0 ? pl.right <= trunk!.faceX - 20 : pl.left >= trunk!.faceX + 20, `seed ${seed}: #${floor} on the runway's side of the trunk`);
            assert.equal(canHop(prev, pl, reach.momentum).ok, false, `seed ${seed}: wall gate #${floor} needs more than momentum`);
            const back = trunk!.faceX - trunk!.faceDir * 0.355 * (trunk!.topH - trunk!.bottomH);
            const edgeRoom = trunk!.faceDir < 0 ? 708 - back : back - 12;
            if (variant === 'side') assert.ok(edgeRoom < 3, `seed ${seed}: side trunk #${floor} against the edge (${edgeRoom} px)`);
            else assert.ok(edgeRoom >= 80, `seed ${seed}: gap trunk #${floor} free-standing (${edgeRoom} px)`);
          }
        } else assert.ok(canHop(prev, pl, reach[kind]).ok, `seed ${seed}: gate #${floor} reachable with ${kind}`);
        if (kind !== 'momentum' && kind !== 'wall') assert.equal(canHop(prev, pl, reach.momentum).ok, false, `seed ${seed}: gate #${floor} needs more than momentum`);
        if (kind === 'doubleJump') assert.equal(canHop(prev, pl, reach.skill).ok, false, `seed ${seed}: gate #${floor} needs the double jump`);
        // The runway before a gate: a wide plain standard platform.
        const runway = ps[i - 1];
        assert.ok(runway.kind === 'standard' && !runway.mover && !runway.mushroom && runway.right - runway.left >= (kind === 'wall' ? 160 : 220), `seed ${seed}: runway before #${floor}`);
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
    assert.deepEqual([...variants].sort(), ['gap', 'shaft', 'side'], 'all three wall layouts over the seeds');
  });
}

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
    // The first 20 floors spread across the screen, not along one wall.
    const centers = ps.slice(0, 20).map((p) => (p.left + p.right) / 2);
    assert.ok(centers.some((c) => c < 240) && centers.some((c) => c > 480), `seed ${seed}: first floors zig-zag`);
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
