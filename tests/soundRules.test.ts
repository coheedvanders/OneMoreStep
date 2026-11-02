// Unit tests for when sounds play and how they're pitched.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { auraRise, comboTickRate, StepTimer } from '../game/src/audio/soundRules.ts';

test('the combo note rises a semitone a floor from its own pitch, up to the cap', () => {
  const cfg = { semitonesPerFloor: 1, maxSemitones: 12 };
  assert.equal(comboTickRate(1, cfg), 1);
  assert.equal(comboTickRate(13, cfg), 2);
  assert.equal(comboTickRate(50, cfg), 2);
  assert.ok(comboTickRate(2, cfg) > 1 && comboTickRate(2, cfg) < comboTickRate(3, cfg));
});

test('only a rise of the aura has a sound', () => {
  assert.equal(auraRise('none', 'min'), 'min');
  assert.equal(auraRise('none', 'mid'), 'mid');
  assert.equal(auraRise('mid', 'max'), 'max');
  assert.equal(auraRise('max', 'max'), null);
  assert.equal(auraRise('max', 'none'), null);
  assert.equal(auraRise('mid', 'min'), null);
});

test('footsteps: one at once, then one per interval, each file in turn, none when not walking', () => {
  const t = new StepTimer(100, 3);
  assert.equal(t.update(false, 16), null);
  assert.equal(t.update(true, 16), 0);
  assert.equal(t.update(true, 50), null);
  assert.equal(t.update(true, 50), 1);
  assert.equal(t.update(true, 100), 2);
  assert.equal(t.update(true, 100), 0);
  // Stopping and walking again steps at once, carrying on with the next file.
  assert.equal(t.update(false, 16), null);
  assert.equal(t.update(true, 16), 1);
});
