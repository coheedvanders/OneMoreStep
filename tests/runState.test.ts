import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RunState } from '../src/game/state/runState.ts';

test('the score only goes up', () => {
  const run = new RunState(null);
  run.stand(12, 0);
  run.stand(9, 0);
  assert.equal(run.platform, 12);
});

test('each tier is reported once, the first time it is reached', () => {
  const run = new RunState(null);
  assert.equal(run.stand(50, 0), null);
  assert.equal(run.stand(101, 1), 1);
  assert.equal(run.stand(120, 1), null);
  assert.equal(run.stand(99, 0), null);
  assert.equal(run.stand(1002, 4), 4); // skipping tiers reports the furthest one
  assert.equal(run.furthestTier, 4);
});

test('a test-play starting mid-climb starts in that tier', () => {
  const run = new RunState(null, 2);
  assert.equal(run.stand(320, 2), null);
  assert.equal(run.stand(601, 3), 3);
});

test('new best compares with the record from before the run', () => {
  assert.equal(new RunState(null).isNewBest, false); // still on the ground
  const first = new RunState(null);
  first.stand(1, 0);
  assert.equal(first.isNewBest, true);
  const run = new RunState(40);
  run.stand(40, 0);
  assert.equal(run.isNewBest, false);
  run.stand(41, 0);
  assert.equal(run.isNewBest, true);
});

test('a finished run stops changing', () => {
  const run = new RunState(null);
  run.stand(30, 0);
  run.end();
  assert.equal(run.status, 'over');
  assert.equal(run.stand(900, 3), null);
  assert.equal(run.platform, 30);
});
