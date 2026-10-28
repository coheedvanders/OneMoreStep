// Unit tests for the chaser bees' speed and what a side anchor shakes loose
// (owner, 2026-10-26).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHASER, SIDE_ANCHOR } from '../game/src/config/platformConfig.ts';
import { chaserSpeed } from '../shared/src/levels/chaser.ts';
import { spitFor } from '../shared/src/levels/sideAnchor.ts';

test('bees get faster with the floor, up to their max', () => {
  assert.equal(chaserSpeed(0, CHASER), CHASER.speed.base);
  assert.ok(chaserSpeed(500, CHASER) > chaserSpeed(100, CHASER));
  assert.equal(chaserSpeed(1_000_000, CHASER), CHASER.speed.max);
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
