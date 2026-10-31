// Unit tests for the rewards of a combo landing that skips floors.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SKIP_REWARDS } from '../game/src/config/abilityConfig.ts';
import { RUN } from '../game/src/config/runConfig.ts';
import { bigJump, skipRewards } from '../game/src/state/skipRewards.ts';

test('a big jump: the landing 7 m or more above the take-off (owner, 2026-10-31; 7 m, +2, +1 since the balance pass)', () => {
  const rule = { metres: RUN.jumpReward.metres, pxPerMetre: RUN.jumpMeter.pxPerMetre };
  assert.deepEqual([RUN.jumpReward.metres, RUN.jumpReward.charges, RUN.jumpReward.mana], [7, 2, 1], "the owner's values");
  assert.equal(bigJump(699, rule), false);
  assert.equal(bigJump(700, rule), true, 'exactly 7.0 m counts');
  assert.equal(bigJump(940, rule), true);
  assert.equal(bigJump(0, rule), false, 'back onto the same platform');
  assert.equal(bigJump(-300, rule), false, 'landed lower');
});

test('a treat from +4, mana from +5 (3, then 1 more per floor)', () => {
  const at = (n: number) => skipRewards(n, SKIP_REWARDS);
  for (const n of [1, 2, 3]) assert.deepEqual(at(n), { mana: 0, treats: 0 }, `+${n}`);
  assert.deepEqual(at(4), { mana: 0, treats: 1 });
  assert.deepEqual(at(5), { mana: 3, treats: 1 });
  assert.deepEqual(at(6), { mana: 4, treats: 1 });
  assert.deepEqual(at(7), { mana: 5, treats: 1 }, "the owner's example: 3 + 2 mana and a treat");
  assert.deepEqual(at(12), { mana: 10, treats: 1 }, 'one treat per landing, however big');
});
