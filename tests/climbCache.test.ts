// Played custom climb versions kept on the device (owner, 2026-11-14; game/src/custom/climbCache.ts):
// a saved copy comes back, the oldest played is dropped past the limit, bad or blocked storage
// means no cache, and the keys stay out of the phone's save mirror.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CLIMB_CACHE_INDEX_KEY, CLIMB_CACHE_PREFIX, ClimbCache, cacheId } from '../game/src/custom/climbCache.ts';
import { SAVE_PREFIX } from '../game/src/state/savesMirror.ts';

class MemoryStorage {
  readonly map = new Map<string, string>();
  quota = Infinity;
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    const used = [...this.map].reduce((sum, [k, v]) => sum + (k === key ? 0 : v.length), 0);
    if (used + value.length > this.quota) throw new Error('QuotaExceededError');
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

const clock = () => {
  let t = 1000;
  return () => ++t;
};
const value = (n: number) => ({ climb: { id: 'custom', platforms: [n] }, boardWorldId: `u-abc-v${n}` });

test('a saved version comes back; a miss is null', () => {
  const storage = new MemoryStorage();
  const cache = new ClimbCache(20, storage, clock());
  assert.equal(cache.get('u-abc', 1), null);
  cache.put('u-abc', 1, value(1));
  assert.deepEqual(cache.get('u-abc', 1), value(1));
  assert.equal(cache.get('u-abc', 2), null);
  // A new cache on the same storage (the next launch) still has it.
  assert.deepEqual(new ClimbCache(20, storage, clock()).get('u-abc', 1), value(1));
});

test('past the limit the oldest played is dropped, a hit counts as played', () => {
  const storage = new MemoryStorage();
  const cache = new ClimbCache(2, storage, clock());
  cache.put('a', 1, value(1));
  cache.put('b', 1, value(2));
  assert.ok(cache.get('a', 1));
  cache.put('c', 1, value(3));
  assert.equal(cache.get('b', 1), null);
  assert.ok(cache.get('a', 1));
  assert.ok(cache.get('c', 1));
  assert.equal(storage.getItem(CLIMB_CACHE_PREFIX + cacheId('b', 1)), null);
  assert.equal([...storage.map.keys()].length, 3);
});

test('a full storage drops the oldest and tries again, then gives up quietly', () => {
  const storage = new MemoryStorage();
  const cache = new ClimbCache(20, storage, clock());
  cache.put('a', 1, value(1));
  cache.put('b', 1, value(2));
  storage.quota = [...storage.map.values()].reduce((sum, v) => sum + v.length, 0) + 10;
  cache.put('c', 1, value(3));
  assert.equal(cache.get('a', 1), null);
  assert.ok(cache.get('c', 1));
  storage.quota = 0;
  assert.doesNotThrow(() => cache.put('d', 1, value(4)));
  assert.equal(cache.get('d', 1), null);
});

test('bad JSON, an old format or a bad index means a miss and the copy is dropped', () => {
  const storage = new MemoryStorage();
  const cache = new ClimbCache(20, storage, clock());
  storage.setItem(CLIMB_CACHE_PREFIX + cacheId('a', 1), '{not json');
  assert.equal(cache.get('a', 1), null);
  assert.equal(storage.getItem(CLIMB_CACHE_PREFIX + cacheId('a', 1)), null);
  storage.setItem(CLIMB_CACHE_PREFIX + cacheId('b', 1), JSON.stringify({ v: 9, climb: {}, boardWorldId: 'x' }));
  assert.equal(cache.get('b', 1), null);
  storage.setItem(CLIMB_CACHE_PREFIX + cacheId('c', 1), JSON.stringify({ v: 1, climb: {} }));
  assert.equal(cache.get('c', 1), null);
  storage.setItem(CLIMB_CACHE_INDEX_KEY, 'garbage');
  cache.put('d', 1, value(4));
  assert.ok(cache.get('d', 1));
  cache.forget(cacheId('d', 1));
  assert.equal(cache.get('d', 1), null);
});

test('blocked or missing storage never throws and caches nothing', () => {
  const blocked = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); }, removeItem: () => { throw new Error('blocked'); } };
  for (const storage of [blocked, null]) {
    const cache = new ClimbCache(20, storage, clock());
    assert.doesNotThrow(() => cache.put('a', 1, value(1)));
    assert.equal(cache.get('a', 1), null);
  }
  const off = new MemoryStorage();
  new ClimbCache(0, off, clock()).put('a', 1, value(1));
  assert.equal(off.map.size, 0);
});

test('the cache keys stay out of the phone save mirror', () => {
  assert.ok(!CLIMB_CACHE_PREFIX.startsWith(SAVE_PREFIX));
  assert.ok(!CLIMB_CACHE_INDEX_KEY.startsWith(SAVE_PREFIX));
});
