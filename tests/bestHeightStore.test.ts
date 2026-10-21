// Unit tests for the best-height store's read/validate logic (TECH_STACK.md §16).
// Run with: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BEST_HEIGHT_KEY,
  loadBestHeight,
  parseBestHeight,
  saveBestHeight,
  serializeBestHeight,
} from '../src/game/state/bestHeightStore.ts';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    data,
  };
}

const throwing = {
  getItem: () => {
    throw new Error('SecurityError');
  },
  setItem: () => {
    throw new Error('QuotaExceededError');
  },
};

test('round-trips a saved height', () => {
  assert.equal(parseBestHeight(serializeBestHeight(1234)), 1234);
  const storage = memoryStorage();
  assert.equal(saveBestHeight(2500.4, storage), true);
  assert.equal(loadBestHeight(storage), 2500);
});

test('missing value means no record', () => {
  assert.equal(parseBestHeight(null), null);
  assert.equal(loadBestHeight(memoryStorage()), null);
  assert.equal(loadBestHeight(null), null);
});

test('invalid values mean no record', () => {
  for (const raw of [
    '',
    'not json',
    '42',
    'null',
    '[]',
    '{}',
    '{"v":2,"heightPx":10}',
    '{"v":1}',
    '{"v":1,"heightPx":"10"}',
    '{"v":1,"heightPx":-5}',
    '{"v":1,"heightPx":1e300}',
    '{"v":1,"heightPx":null}',
  ]) {
    assert.equal(parseBestHeight(raw), null, raw);
  }
});

test('blocked storage never throws', () => {
  assert.equal(loadBestHeight(throwing), null);
  assert.equal(saveBestHeight(100, throwing), false);
  assert.equal(saveBestHeight(100, null), false);
});

test('rejects nonsense heights on save', () => {
  const storage = memoryStorage();
  assert.equal(saveBestHeight(Number.NaN, storage), false);
  assert.equal(saveBestHeight(-1, storage), false);
  assert.equal(storage.data.has(BEST_HEIGHT_KEY), false);
});
