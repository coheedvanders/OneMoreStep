import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RunState } from '../src/game/state/runState.ts';

const TIERS = [0, 0.15, 0.35, 0.55, 0.8];

test('height only goes up', () => {
  const run = new RunState(null, TIERS);
  run.stand(300, 0.1);
  run.stand(120, 0.04);
  assert.equal(run.heightPx, 300);
});

test('each tier is reported once, the first time it is reached', () => {
  const run = new RunState(null, TIERS);
  assert.equal(run.stand(10, 0.1), null);
  assert.equal(run.stand(10, 0.16), 1);
  assert.equal(run.stand(10, 0.2), null);
  assert.equal(run.stand(10, 0.1), null);
  assert.equal(run.stand(10, 0.16), null);
  assert.equal(run.stand(10, 0.9), 4); // skipping tiers reports the furthest one
  assert.equal(run.furthestTier, 4);
});

test('new best compares with the record from before the run', () => {
  assert.equal(new RunState(null, TIERS).isNewBest, false); // no height yet
  const first = new RunState(null, TIERS);
  first.stand(50, 0.01);
  assert.equal(first.isNewBest, true);
  const run = new RunState(400, TIERS);
  run.stand(400, 0.1);
  assert.equal(run.isNewBest, false);
  run.stand(401, 0.1);
  assert.equal(run.isNewBest, true);
});

test('a finished run stops changing', () => {
  const run = new RunState(null, TIERS);
  run.stand(200, 0.2);
  run.end('over');
  run.end('complete');
  assert.equal(run.status, 'over');
  assert.equal(run.stand(900, 0.9), null);
  assert.equal(run.heightPx, 200);
});
