// Unit tests for the best-platform store's read/validate logic.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BEST_PLATFORM_KEY, loadBestPlatform, loadBestPlatforms, parseBestPlatforms, saveBestPlatform, serializeBestPlatforms } from '../src/game/state/bestPlatformStore.ts';

const LEGACY = 'the-sprout-trail';

function memoryStorage() {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), data };
}
const throwing = {
  getItem: () => {
    throw new Error('SecurityError');
  },
  setItem: () => {
    throw new Error('QuotaExceededError');
  },
};

test('round-trips each world separately', () => {
  assert.deepEqual(parseBestPlatforms(serializeBestPlatforms({ a: 412, b: 7 }), LEGACY), { a: 412, b: 7 });
  const storage = memoryStorage();
  assert.equal(saveBestPlatform('a', 1003, LEGACY, storage), true);
  assert.equal(saveBestPlatform('b', 40, LEGACY, storage), true);
  assert.equal(loadBestPlatform('a', LEGACY, storage), 1003);
  assert.equal(loadBestPlatform('b', LEGACY, storage), 40);
  assert.equal(loadBestPlatform('c', LEGACY, storage), null);
});

test('a version 1 value is the legacy world best, and saving keeps it', () => {
  const storage = memoryStorage();
  storage.setItem(BEST_PLATFORM_KEY, '{"v":1,"platform":697}');
  assert.deepEqual(loadBestPlatforms(LEGACY, storage), { [LEGACY]: 697 });
  saveBestPlatform('other', 12, LEGACY, storage);
  assert.deepEqual(loadBestPlatforms(LEGACY, storage), { [LEGACY]: 697, other: 12 });
});

test('missing value means no record', () => {
  assert.deepEqual(parseBestPlatforms(null, LEGACY), {});
  assert.equal(loadBestPlatform(LEGACY, LEGACY, memoryStorage()), null);
  assert.equal(loadBestPlatform(LEGACY, LEGACY, null), null);
});

test('invalid values mean no record', () => {
  for (const raw of ['', 'x', '42', 'null', '[]', '{}', '{"v":3,"worlds":{"a":1}}', '{"v":2}', '{"v":2,"worlds":[]}', '{"v":1}', '{"v":1,"platform":"10"}', '{"v":1,"platform":0}', '{"v":1,"platform":2.5}', '{"v":1,"platform":1e12}']) {
    assert.deepEqual(parseBestPlatforms(raw, LEGACY), {}, raw);
  }
  // Bad entries are dropped, good ones kept.
  assert.deepEqual(parseBestPlatforms('{"v":2,"worlds":{"a":5,"b":-1,"c":"7","d":2.5,"e":1e12}}', LEGACY), { a: 5 });
});

test('blocked storage never throws', () => {
  assert.equal(loadBestPlatform('a', LEGACY, throwing), null);
  assert.equal(saveBestPlatform('a', 5, LEGACY, throwing), false);
  assert.equal(saveBestPlatform('a', 5, LEGACY, null), false);
});

test('rejects nonsense platforms on save', () => {
  const storage = memoryStorage();
  assert.equal(saveBestPlatform('a', 0, LEGACY, storage), false);
  assert.equal(saveBestPlatform('a', 1.5, LEGACY, storage), false);
  assert.equal(storage.data.has(BEST_PLATFORM_KEY), false);
});
