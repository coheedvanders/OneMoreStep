// Unit tests for the best-platform store's read/validate logic.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BEST_PLATFORM_KEY, loadBestPlatform, parseBestPlatform, saveBestPlatform, serializeBestPlatform } from '../src/game/state/bestPlatformStore.ts';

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

test('round-trips a saved platform', () => {
  assert.equal(parseBestPlatform(serializeBestPlatform(412)), 412);
  const storage = memoryStorage();
  assert.equal(saveBestPlatform(1003, storage), true);
  assert.equal(loadBestPlatform(storage), 1003);
});

test('missing value means no record', () => {
  assert.equal(parseBestPlatform(null), null);
  assert.equal(loadBestPlatform(memoryStorage()), null);
  assert.equal(loadBestPlatform(null), null);
});

test('invalid values mean no record', () => {
  for (const raw of ['', 'x', '42', 'null', '[]', '{}', '{"v":2,"platform":10}', '{"v":1}', '{"v":1,"platform":"10"}', '{"v":1,"platform":0}', '{"v":1,"platform":-3}', '{"v":1,"platform":2.5}', '{"v":1,"platform":1e12}']) {
    assert.equal(parseBestPlatform(raw), null, raw);
  }
});

test('blocked storage never throws', () => {
  assert.equal(loadBestPlatform(throwing), null);
  assert.equal(saveBestPlatform(5, throwing), false);
  assert.equal(saveBestPlatform(5, null), false);
});

test('rejects nonsense platforms on save', () => {
  const storage = memoryStorage();
  assert.equal(saveBestPlatform(0, storage), false);
  assert.equal(saveBestPlatform(1.5, storage), false);
  assert.equal(storage.data.has(BEST_PLATFORM_KEY), false);
});
