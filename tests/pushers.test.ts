// Unit tests for wall pushers: the arm's cycle and sweep, and where the placement
// rules put them (from #1000, like a gate).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { PUSHER } from '../game/src/config/platformConfig.ts';
import { PLACEMENT } from '../shared/src/config/placementConfig.ts';
import { validateWorld } from '../shared/src/content/schema.ts';
import { surfacePositions, WORLD_WIDTH, type ClimbPlatform, type ClimbPusher } from '../shared/src/levels/climb.ts';
import { endlessChunk, randomClimb } from '../shared/src/levels/generator.ts';
import { isTimeLimited } from '../shared/src/levels/hazards.ts';
import { assistedReach, momentumReach, riseFor, type PlacementReach } from '../shared/src/levels/placement.ts';
import { pusherCycleMs, pusherExtension, pusherFor, pusherRulesFor, pusherZone } from '../shared/src/levels/pushers.ts';
import { isPusher, pusherArm, pusherArmLength } from '../shared/src/levels/dangers.ts';
import type { ReachParams } from '../shared/src/levels/reach.ts';

const P: ReachParams = {
  jumpVelocity: 1040, gravity: 2600, runSpeed: 400, bodyWidth: 72, bodyHeight: 116, launchVelocity: 1500,
  capOfHost: 0.5, bodyOfCap: 0.8, mushroomHeightPerHostWidth: 0.5 * 0.9229, trunkCorePerHeight: 431 / 1215, trunkTopInsetPerHeight: 16 / 1215,
  jumpEfficiency: 199 / 208, launchEfficiency: 389 / 433, riseSafety: 0.85, reachSafety: 0.8,
};
const REACH: PlacementReach = {
  normal: P,
  momentum: momentumReach(P, 0.5, 600),
  skill: assistedReach(P, { doubleJumps: 0, skillRise: riseFor(1150, P) }),
  doubleJump: assistedReach(P, { doubleJumps: 1, skillRise: riseFor(1150, P) }),
};
const world = validateWorld(JSON.parse(readFileSync(new URL('../game/content/worlds/the-sprout-trail/world.json', import.meta.url), 'utf8')), 'world.json');
// The world's rules: the arm fully out is its own length (owner, 2026-10-31).
const R = pusherRulesFor(PLACEMENT.rules.pushers, world.pusher);
const RULES = { ...PLACEMENT.rules, pushers: R };

test('the arm: in the wall, out over 0.5 s, holds 1.2 s, back over 0.5 s', () => {
  const p: ClimbPusher = { side: -1, h: 1000, reach: 300, waitMs: 2000, offsetMs: 0 };
  assert.equal(pusherCycleMs(p, PUSHER), 2000 + 500 + 1200 + 500);
  assert.equal(pusherExtension(1999, p, PUSHER), 0);
  assert.ok(pusherExtension(2250, p, PUSHER) > 0.5, 'eases out: past half way at half time');
  assert.equal(pusherExtension(2500, p, PUSHER), 1);
  assert.equal(pusherExtension(3699, p, PUSHER), 1);
  assert.ok(Math.abs(pusherExtension(3950, p, PUSHER) - 0.5) < 0.01);
  assert.equal(pusherExtension(4200, p, PUSHER), 0);
  assert.equal(pusherExtension(4200 + 2000 + 500, p, PUSHER), 1, 'and again');
  // The sweep: from the wall to the tip.
  assert.deepEqual(pusherZone(p, 1, 42), { left: 0, right: 300, bottomH: 958, topH: 1042 });
  assert.deepEqual(pusherZone({ ...p, side: 1 }, 0.5, 42), { left: WORLD_WIDTH - 150, right: WORLD_WIDTH, bottomH: 958, topH: 1042 });
});

test('a pusher guards a plain platform near a wall, with a take-off to wait on and a clear band', () => {
  const take: ClimbPlatform = { kind: 'standard', left: 420, right: 560, h: 870 };
  const target: ClimbPlatform = { kind: 'standard', left: 30, right: 200, h: 1000 };
  const above: ClimbPlatform = { kind: 'standard', left: 400, right: 560, h: 1130 };
  assert.equal(R.armLength, pusherArmLength(world.pusher!.arm.box, R.halfBand), "the world's arm length");
  const fit = pusherFor(target, take, [take, above], [], R, 116, 2000, 0);
  assert.ok(fit);
  assert.equal(fit.side, -1);
  assert.equal(fit.reach, R.armLength, 'fully out: its own length');
  assert.equal(fit.h, 1000 + R.centreAbove);
  assert.equal(pusherFor({ ...target, left: 300, right: R.armLength - R.margin + 1 }, take, [take, above], [], R, 116, 2000, 0), null, 'its far edge past the arm');
  assert.ok(pusherFor({ ...target, left: 300, right: R.armLength - R.margin }, take, [take, above], [], R, 116, 2000, 0), 'its far edge just within the arm');
  assert.equal(pusherFor({ ...target, store: true }, take, [], [], R, 116, 0, 0), null, 'not on a store');
  assert.equal(pusherFor(target, { ...take, kind: 'leaf' }, [], [], R, 116, 0, 0), null, 'the take-off must be one to wait on');
  assert.equal(pusherFor(target, take, [take, { ...above, left: 250, h: 1050 }], [], R, 116, 0, 0), null, 'another platform in its band, within its length');
  assert.equal(pusherFor(target, take, [take, above], [{ faceX: 260, faceDir: -1, bottomH: 900, topH: 1200 }], R, 116, 0, 0), null, 'a trunk by its band');
  // The right wall, mirrored.
  const right = pusherFor({ ...target, left: 540, right: 700 }, { ...take, left: 160, right: 300 }, [take, { ...above, left: 160, right: 300 }], [], R, 116, 0, 0);
  assert.equal(right?.side, 1);
  assert.equal(right?.reach, R.armLength);
});

test('the generator places them from #1000 only, like a gate, and leaves lower floors unchanged', () => {
  // How many come is chance (about one in three of the platforms that fit): over 40 seeds
  // 5–21 in 601 Peak floors, 12.6 on average (2026-10-30; 18.7 before the smart floors
  // made more leaves, falling and fading platforms, which pushers skip). So: a few in every
  // climb, and about 10 or more on average.
  const counts: number[] = [];
  for (const seed of [3, 41, 2026, 7, 8, 9, 10, 11]) {
    const { climb, generator } = randomClimb(world.id, world.tiers, seed, RULES, REACH);
    const pushersOf = () => generator.dangers.filter(isPusher);
    assert.equal(pushersOf().length, 0, `seed ${seed}: none in the first 999`);
    const all = [...climb.platforms];
    for (let k = 0; k < 16; k++) all.push(...endlessChunk(generator, all.slice(-20), 50, all.length + 1));
    // In a wall at the height of the floor it guards (owner, 2026-10-31), always Time visible.
    assert.ok(pushersOf().every((d) => d.generated && d.trigger.on === 'visible'), 'generated, Time visible');
    const pushers = pushersOf().map((d) => ({ arm: pusherArm(d, R.armLength, R.waitMs[0]), floor: all.findIndex((p) => p.h + R.centreAbove === d.h) + 1 }));
    counts.push(pushers.length);
    assert.ok(pushers.length >= 3, `seed ${seed}: ${pushers.length} pushers over ${all.length - 999} Peak floors`);
    let last = -Infinity;
    for (const { arm: pu, floor } of pushers) {
      assert.ok(floor >= R.from, `a pusher over floor #${floor}`);
      assert.ok(floor - last >= R.minHopsBetween, `#${floor} too close to #${last}`);
      last = floor;
      const target = all[floor - 1];
      const before = all[floor - 2];
      assert.ok(target.kind === 'standard' && !target.mover && !target.mushroom && !target.store && !target.gate && !target.behavior, `#${floor} plain`);
      assert.ok(!isTimeLimited(before), `#${floor}'s take-off can be waited on`);
      assert.ok(!all[floor].gate, `#${floor} is not a gate's runway`);
      assert.equal(pu.reach, R.armLength, 'its own length');
      // The arm, fully out, covers the target's far edge and stays clear of the
      // neighbours' standing room.
      const zone = pusherZone(pu, 1, R.halfBand);
      assert.ok(pu.side < 0 ? zone.right > target.right : zone.left < target.left);
      for (const n of [floor - 1, floor + 1]) {
        for (const s of surfacePositions(all[n - 1])) {
          const hit = s.right > zone.left && s.left < zone.right && s.h < zone.topH && s.h + P.bodyHeight > zone.bottomH;
          assert.ok(!hit, `#${n} sits in #${floor}'s arm`);
        }
      }
    }
    // No pushers rule → the same first 999 floors (dice are only rolled from #1000).
    const plain = randomClimb(world.id, world.tiers, seed, { ...RULES, pushers: { ...R, from: Infinity } }, REACH).climb;
    assert.deepEqual(plain.platforms, climb.platforms);
  }
  const mean = counts.reduce((a, b) => a + b, 0) / counts.length;
  assert.ok(mean >= 10, `${mean.toFixed(1)} pushers per 601 Peak floors on average (${counts.join(', ')})`);
});
