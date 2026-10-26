// Unit tests for the chaser bees' timing, the storm's punisher ranges, and what a side
// anchor shakes loose (owner, 2026-10-26).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHASER, SIDE_ANCHOR, STORM_CLOUD } from '../game/src/config/platformConfig.ts';
import { ChaserScheduler, chaserSpeed } from '../shared/src/levels/chaser.ts';
import { inRanges } from '../shared/src/levels/climb.ts';
import { spitFor } from '../shared/src/levels/sideAnchor.ts';
import { StormScheduler } from '../shared/src/levels/storm.ts';

test('floor ranges: inclusive, open-ended without a "to"', () => {
  assert.equal(inRanges(undefined, 5), false);
  assert.equal(inRanges([{ from: 10, to: 20 }], 10), true);
  assert.equal(inRanges([{ from: 10, to: 20 }], 20), true);
  assert.equal(inRanges([{ from: 10, to: 20 }], 21), false);
  assert.equal(inRanges([{ from: 10, to: 20 }, { from: 500 }], 90000), true);
});

test('bees come only in their ranges, never more than the most at once', () => {
  const s = new ChaserScheduler(CHASER, () => 0, [{ from: 50, to: 60 }]);
  assert.equal(s.step(60000, 40, 0), false, 'below the range');
  assert.equal(s.step(CHASER.waitMs[0], 55, 0), true, 'in range, after the wait');
  assert.equal(s.step(CHASER.waitMs[0], 55, CHASER.maxLive), false, 'already the most');
  assert.equal(s.step(60000, 61, 0), false, 'above the range');
  const none = new ChaserScheduler(CHASER, () => 0, undefined);
  assert.equal(none.anyRange, false);
  assert.equal(none.step(60000, 55, 0), false, 'a climb without chaser ranges has no bees');
});

test('bees get faster with the floor, up to their max', () => {
  assert.equal(chaserSpeed(0, CHASER), CHASER.speed.base);
  assert.ok(chaserSpeed(500, CHASER) > chaserSpeed(100, CHASER));
  assert.equal(chaserSpeed(1_000_000, CHASER), CHASER.speed.max);
});

test('the storm keeps to its punisher ranges; without them it starts at #800', () => {
  const ranged = new StormScheduler(STORM_CLOUD, () => 0, [{ from: 50, to: 60 }]);
  assert.equal(ranged.step(1, 49, () => true), null);
  assert.equal(ranged.phase, 'off');
  ranged.step(1, 50, () => true);
  assert.equal(ranged.phase, 'waiting', 'starts in its range');
  assert.equal(ranged.step(60000, 80, () => true), null, 'no new storm out of range');
  assert.equal(ranged.phase, 'waiting');
  const warn = ranged.step(60000, 55, () => true);
  assert.equal(warn?.type, 'warn', 'back in range, it comes');
  const plain = new StormScheduler(STORM_CLOUD, () => 0);
  plain.step(1, 799, () => true);
  assert.equal(plain.phase, 'off');
  plain.step(1, 800, () => true);
  assert.equal(plain.phase, 'waiting');
});

test('a side anchor: ultimate 10%, then a leaf, a mote, or nothing', () => {
  const c = SIDE_ANCHOR.chances;
  assert.equal(c.ultimate, 0.1, "the owner's 10%");
  assert.equal(spitFor(0, c), 'ultimate');
  assert.equal(spitFor(0.099, c), 'ultimate');
  assert.equal(spitFor(0.1, c), 'falling');
  assert.equal(spitFor(0.1 + c.falling, c), 'floating');
  assert.equal(spitFor(0.1 + c.falling + c.floating, c), null);
  assert.equal(spitFor(0.999, c), null);
  const counts: Record<string, number> = {};
  for (let i = 0; i < 1000; i++) {
    const k = String(spitFor(i / 1000, c));
    counts[k] = (counts[k] ?? 0) + 1;
  }
  assert.deepEqual(counts, { ultimate: 100, falling: 300, floating: 250, null: 350 });
});
