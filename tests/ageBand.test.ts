import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bandFromYear, isChildPlayer, parseAgeBand, serializeAgeBand, setAgeBand } from '../game/src/state/ageBand.ts';

test('adult only when the year means 13 or over for sure', () => {
  assert.equal(bandFromYear(2027, 2027), 'child');
  assert.equal(bandFromYear(2014, 2027), 'child'); // 12 or 13
  assert.equal(bandFromYear(2013, 2027), 'adult'); // 13 or 14
  assert.equal(bandFromYear(1980, 2027), 'adult');
});

test('a player is a child until an adult answer', () => {
  assert.equal(isChildPlayer(), true);
  setAgeBand('child');
  assert.equal(isChildPlayer(), true);
  setAgeBand('adult');
  assert.equal(isChildPlayer(), false);
});

test('the saved answer round-trips; anything else asks again', () => {
  assert.equal(parseAgeBand(serializeAgeBand('child')), 'child');
  assert.equal(parseAgeBand(serializeAgeBand('adult')), 'adult');
  for (const raw of [null, '', 'adult', '{"v":2,"band":"adult"}', '{"v":1,"band":"teen"}']) assert.equal(parseAgeBand(raw), null);
});
