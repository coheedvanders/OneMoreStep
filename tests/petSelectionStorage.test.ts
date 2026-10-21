// Unit tests for the selected-pet store's read/validate logic (TECH_STACK.md §16).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  loadSelectedPet,
  parseSelectedPet,
  saveSelectedPet,
  SELECTED_PET_KEY,
  serializeSelectedPet,
} from '../src/game/state/petSelectionStorage.ts';

const PETS = ['boba', 'choco'] as const;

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

test('round-trips each pet', () => {
  for (const pet of PETS) {
    assert.equal(parseSelectedPet(serializeSelectedPet(pet), PETS), pet);
    const storage = memoryStorage();
    assert.equal(saveSelectedPet(pet, storage), true);
    assert.equal(loadSelectedPet(PETS, storage), pet);
  }
});

test('missing value means no previous selection', () => {
  assert.equal(parseSelectedPet(null, PETS), null);
  assert.equal(loadSelectedPet(PETS, memoryStorage()), null);
  assert.equal(loadSelectedPet(PETS, null), null);
});

test('invalid values mean no previous selection', () => {
  for (const raw of ['', 'boba', '"boba"', 'null', '{}', '[]', '{"v":2,"pet":"boba"}', '{"v":1}', '{"v":1,"pet":"cat"}', '{"v":1,"pet":"BOBA"}', '{"v":1,"pet":1}']) {
    assert.equal(parseSelectedPet(raw, PETS), null, raw);
  }
});

test('blocked storage never throws', () => {
  assert.equal(loadSelectedPet(PETS, throwing), null);
  assert.equal(saveSelectedPet('choco', throwing), false);
  assert.equal(saveSelectedPet('choco', null), false);
});

test('saves under one namespaced key', () => {
  const storage = memoryStorage();
  saveSelectedPet('choco', storage);
  assert.deepEqual([...storage.data.keys()], [SELECTED_PET_KEY]);
});
