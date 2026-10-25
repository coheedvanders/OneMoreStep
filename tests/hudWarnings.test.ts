// Unit tests for the counter warnings: when each fires and when it re-arms.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HudWarnings } from '../game/src/state/hudWarnings.ts';

const RULES = { lowArmAt: 5, lowAt: 2 };

test('mana: once when it stops paying for the skill, again only after it pays again', () => {
  const w = new HudWarnings(RULES);
  assert.deepEqual(w.update(true, 0), []);
  assert.deepEqual(w.update(false, 0), ['manaShort']);
  assert.deepEqual(w.update(false, 0), [], 'not again while still short');
  assert.deepEqual(w.update(true, 0), []);
  assert.deepEqual(w.update(false, 0), ['manaShort'], 're-armed after a refill');
  assert.deepEqual(new HudWarnings(RULES).update(null, 0), [], 'a pet without a skill: never');
});

test('double jumps: none at the start; "out" when they run out after having some', () => {
  const w = new HudWarnings(RULES);
  assert.deepEqual(w.update(true, 0), [], 'starting with none is not running out');
  assert.deepEqual(w.update(true, 1), []);
  assert.deepEqual(w.update(true, 0), ['doubleJumpsOut']);
  assert.deepEqual(w.update(true, 0), []);
  assert.deepEqual(w.update(true, 2), []);
  assert.deepEqual(w.update(true, 0), ['doubleJumpsOut'], 'again after earning more');
});

test('double jumps: "fewer" when they fall to 2 or fewer after reaching 5', () => {
  const w = new HudWarnings(RULES);
  for (const n of [1, 2, 3, 4, 3, 2]) assert.deepEqual(w.update(true, n), [], `never reached 5 (${n})`);
  for (const n of [3, 4, 5, 4, 3]) assert.deepEqual(w.update(true, n), []);
  assert.deepEqual(w.update(true, 2), ['doubleJumpsLow']);
  assert.deepEqual(w.update(true, 1), [], 'once');
  assert.deepEqual(w.update(true, 0), ['doubleJumpsOut'], 'running out still warns');
  for (const n of [1, 3, 6]) w.update(true, n);
  assert.deepEqual(w.update(true, 2), ['doubleJumpsLow'], 're-armed at 5 again');
});

test('two at once: both come, mana first', () => {
  const w = new HudWarnings(RULES);
  w.update(true, 1);
  assert.deepEqual(w.update(false, 0), ['manaShort', 'doubleJumpsOut']);
});
