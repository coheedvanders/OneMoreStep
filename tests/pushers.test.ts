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
import { pusherCycleMs, pusherExtension, pusherFor, pusherZone } from '../shared/src/levels/pushers.ts';
import { pusherArm } from '../shared/src/levels/dangers.ts';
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
const R = PLACEMENT.rules.pushers;
const world = validateWorld(JSON.parse(readFileSync(new URL('../game/content/worlds/the-sprout-trail/world.json', import.meta.url), 'utf8')), 'world.json');

test('the arm: in the wall, out over 0.5 s, holds 1.2 s, back over 0.5 s', () => {
  const p: ClimbPusher = { side: -1, h: 1000, reach: 300, floor: 1000, waitMs: 2000, offsetMs: 0 };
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
  const take: ClimbPlatform = { kind: 'standard', left: 300, right: 450, h: 870 };
  const target: ClimbPlatform = { kind: 'standard', left: 30, right: 200, h: 1000 };
  const above: ClimbPlatform = { kind: 'standard', left: 250, right: 400, h: 1130 };
  const fit = pusherFor(target, take, [take, above], [], R, 116, 1000, 2000, 0);
  assert.ok(fit);
  assert.equal(fit.side, -1);
  assert.equal(fit.reach, 200 + R.margin);
  assert.equal(fit.h, 1000 + R.centreAbove);
  assert.equal(pusherFor({ ...target, left: 300, right: 450 }, take, [take, above], [], R, 116, 1000, 2000, 0), null, 'too far from a wall');
  assert.equal(pusherFor({ ...target, store: true }, take, [], [], R, 116, 1000, 0, 0), null, 'not on a store');
  assert.equal(pusherFor(target, { ...take, kind: 'leaf' }, [], [], R, 116, 1000, 0, 0), null, 'the take-off must be one to wait on');
  assert.equal(pusherFor(target, take, [take, { ...above, left: 0, h: 1050 }], [], R, 116, 1000, 0, 0), null, 'another platform in its band');
  assert.equal(pusherFor(target, take, [take, above], [{ faceX: 260, faceDir: -1, bottomH: 900, topH: 1200 }], R, 116, 1000, 0, 0), null, 'a trunk by its band');
  // The right wall, mirrored.
  const right = pusherFor({ ...target, left: 540, right: 700 }, take, [take, above], [], R, 116, 1000, 0, 0);
  assert.equal(right?.side, 1);
  assert.equal(right?.reach, WORLD_WIDTH - 540 + R.margin);
});

test('the generator places them from #1000 only, like a gate, and leaves lower floors unchanged', () => {
  // How many come is chance (about one in three of the platforms that fit): over 40 seeds
  // 5–21 in 601 Peak floors, 12.6 on average (2026-10-30; 18.7 before the smart floors
  // made more leaves, falling and fading platforms, which pushers skip). So: a few in every
  // climb, and about 10 or more on average.
  const counts: number[] = [];
  for (const seed of [3, 41, 2026, 7, 8, 9, 10, 11]) {
    const { climb, generator } = randomClimb(world.id, world.tiers, seed, PLACEMENT.rules, REACH);
    const pushersOf = () => generator.dangers.filter((d) => d.kind === 'pusher-blocker');
    assert.equal(pushersOf().length, 0, `seed ${seed}: none in the first 999`);
    const all = [...climb.platforms];
    for (let k = 0; k < 16; k++) all.push(...endlessChunk(generator, all.slice(-20), 50, all.length + 1));
    // Placed by platforms since 2026-10-28 (levels/dangers.ts), each with a trigger.
    const pushers = pushersOf().map((d) => pusherArm(d, all[d.platform - 1], R, R.waitMs[0]));
    assert.ok(pushersOf().every((d) => d.generated && ['visible', 'touched', 'collision'].includes(d.trigger.on)), 'generated, with a trigger');
    counts.push(pushers.length);
    assert.ok(pushers.length >= 5, `seed ${seed}: ${pushers.length} pushers over ${all.length - 999} Peak floors`);
    let last = -Infinity;
    for (const pu of pushers) {
      assert.ok(pu.floor >= R.from);
      assert.ok(pu.floor - last >= R.minHopsBetween, `#${pu.floor} too close to #${last}`);
      last = pu.floor;
      const target = all[pu.floor - 1];
      const before = all[pu.floor - 2];
      assert.ok(target.kind === 'standard' && !target.mover && !target.mushroom && !target.store && !target.gate && !target.behavior, `#${pu.floor} plain`);
      assert.ok(!isTimeLimited(before), `#${pu.floor}'s take-off can be waited on`);
      assert.ok(!all[pu.floor].gate, `#${pu.floor} is not a gate's runway`);
      assert.ok(pu.reach <= R.maxReach);
      // The arm, fully out, covers the target's far edge and stays clear of the
      // neighbours' standing room.
      const zone = pusherZone(pu, 1, R.halfBand);
      assert.ok(pu.side < 0 ? zone.right > target.right : zone.left < target.left);
      for (const n of [pu.floor - 1, pu.floor + 1]) {
        for (const s of surfacePositions(all[n - 1])) {
          const hit = s.right > zone.left && s.left < zone.right && s.h < zone.topH && s.h + P.bodyHeight > zone.bottomH;
          assert.ok(!hit, `#${n} sits in #${pu.floor}'s arm`);
        }
      }
    }
    // No pushers rule → the same first 999 floors (dice are only rolled from #1000).
    const plain = randomClimb(world.id, world.tiers, seed, { ...PLACEMENT.rules, pushers: { ...R, from: Infinity } }, REACH).climb;
    assert.deepEqual(plain.platforms, climb.platforms);
  }
  const mean = counts.reduce((a, b) => a + b, 0) / counts.length;
  assert.ok(mean >= 10, `${mean.toFixed(1)} pushers per 601 Peak floors on average (${counts.join(', ')})`);
});
