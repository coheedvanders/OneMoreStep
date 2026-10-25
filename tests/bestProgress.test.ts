// Unit tests for the "floors to best" badge's progress toward the previous best.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bestProgress } from '../game/src/state/bestProgress.ts';
import { RunState } from '../game/src/state/runState.ts';

test('floors to best: the previous best minus the current floor, never below zero', () => {
  assert.deepEqual(bestProgress(650, 400), { kind: 'toGo', floors: 250 });
  assert.deepEqual(bestProgress(650, 649), { kind: 'toGo', floors: 1 });
  assert.deepEqual(bestProgress(650, 0), { kind: 'toGo', floors: 650 }, 'on the starting ground');
  assert.deepEqual(bestProgress(650, 650), { kind: 'tied' }, 'reaching it');
  assert.deepEqual(bestProgress(650, 651), { kind: 'beaten' }, 'passing it');
  assert.deepEqual(bestProgress(650, 2000), { kind: 'beaten' });
});

test('floors to best: no previous best (a first run, or practice) shows nothing', () => {
  assert.deepEqual(bestProgress(null, 0), { kind: 'none' });
  assert.deepEqual(bestProgress(null, 120), { kind: 'none' });
  assert.deepEqual(bestProgress(0, 5), { kind: 'none' });
});

test('floors to best: the target is the best captured at the run start, so it never moves during a record run', () => {
  const run = new RunState(300);
  for (const n of [100, 250, 299, 300, 301, 450]) run.stand(n, 0);
  // The run is past its old record, but the target is still the record from the start.
  assert.equal(run.bestAtStart, 300);
  assert.deepEqual(bestProgress(run.bestAtStart, run.platform), { kind: 'beaten' });
  assert.equal(run.isNewBest, true);
  // The next run starts from the new record (saved at game over) and counts toward it.
  const next = new RunState(450);
  assert.deepEqual(bestProgress(next.bestAtStart, next.platform), { kind: 'toGo', floors: 450 });
  next.stand(12, 0);
  assert.deepEqual(bestProgress(next.bestAtStart, next.platform), { kind: 'toGo', floors: 438 });
});
