// Unit tests for the rewards of a combo landing that skips floors.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SKIP_REWARDS } from '../game/src/config/abilityConfig.ts';
import { skipRewards } from '../game/src/state/skipRewards.ts';

test('a treat from +4, mana from +5 (3, then 1 more per floor)', () => {
  const at = (n: number) => skipRewards(n, SKIP_REWARDS);
  for (const n of [1, 2, 3]) assert.deepEqual(at(n), { mana: 0, treats: 0 }, `+${n}`);
  assert.deepEqual(at(4), { mana: 0, treats: 1 });
  assert.deepEqual(at(5), { mana: 3, treats: 1 });
  assert.deepEqual(at(6), { mana: 4, treats: 1 });
  assert.deepEqual(at(7), { mana: 5, treats: 1 }, "the owner's example: 3 + 2 mana and a treat");
  assert.deepEqual(at(12), { mana: 10, treats: 1 }, 'one treat per landing, however big');
});
