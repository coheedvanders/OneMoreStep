import test from 'node:test';
import assert from 'node:assert/strict';
import { floorNumber } from '../game/src/state/runState.ts';

test('a bounce wall counts as a floor once it is passed', () => {
  const walls = [{ topH: 500 }, { topH: 900 }];
  assert.equal(floorNumber(0, 0, walls), 0);
  assert.equal(floorNumber(4, 400, walls), 4);
  assert.equal(floorNumber(5, 500, walls), 6);
  assert.equal(floorNumber(9, 1200, walls), 11);
});
