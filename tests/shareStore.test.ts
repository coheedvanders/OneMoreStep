import assert from 'node:assert/strict';
import { test } from 'node:test';
import { markShareRewarded, parseShareDay, SHARE_KEY, shareRewardDue } from '../game/src/state/shareStore.ts';

function memory() {
  const items = new Map<string, string>();
  return { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => void items.set(key, value) };
}

test('the share reward is due once per UTC day', () => {
  const storage = memory();
  assert.equal(shareRewardDue(new Date('2026-12-11T10:00:00Z'), storage), true);
  markShareRewarded(new Date('2026-12-11T10:00:00Z'), storage);
  assert.equal(shareRewardDue(new Date('2026-12-11T23:59:00Z'), storage), false);
  assert.equal(shareRewardDue(new Date('2026-12-12T00:01:00Z'), storage), true);
});

test('a damaged record is ignored', () => {
  assert.equal(parseShareDay('{'), null);
  assert.equal(parseShareDay(JSON.stringify({ v: 2, day: '2026-12-11' })), null);
  const storage = memory();
  storage.setItem(SHARE_KEY, '{"v":1,"day":"2026-12-10"}');
  assert.equal(shareRewardDue(new Date('2026-12-11T10:00:00Z'), storage), true);
});
