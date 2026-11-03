// Unit tests for the menu's saved switches.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_SETTINGS, loadSettings, parseSettings, saveSettings, SETTINGS_KEY } from '../game/src/state/settingsStore.ts';

function memoryStorage() {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), data };
}

test('settings round-trip; nothing saved means the defaults (all on, right-handed)', () => {
  const storage = memoryStorage();
  assert.deepEqual(loadSettings(storage), DEFAULT_SETTINGS);
  assert.equal(DEFAULT_SETTINGS.leftHanded, false);
  const off = { sound: false, shake: false, warnings: true, bestBadge: false, leftHanded: true, showNpcs: false, showDialogues: true };
  assert.equal(saveSettings(off, storage), true);
  assert.equal(storage.data.get(SETTINGS_KEY), '{"v":1,"sound":false,"shake":false,"warnings":true,"bestBadge":false,"leftHanded":true,"showNpcs":false,"showDialogues":true}');
  assert.deepEqual(loadSettings(storage), off);
});

test('a missing or odd switch keeps its default; foreign values fall back to the defaults', () => {
  assert.deepEqual(parseSettings('{"v":1,"sound":false}'), { ...DEFAULT_SETTINGS, sound: false });
  assert.deepEqual(parseSettings('{"v":1,"shake":"no","old":false}'), DEFAULT_SETTINGS);
  for (const raw of ['', 'nope', '{}', '{"v":2,"sound":false}', 'null', '[]']) assert.equal(parseSettings(raw), null, raw);
});

test('blocked storage never crashes', () => {
  const throwing = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
  assert.deepEqual(loadSettings(throwing), DEFAULT_SETTINGS);
  assert.equal(saveSettings(DEFAULT_SETTINGS, throwing), false);
  assert.equal(saveSettings(DEFAULT_SETTINGS, null), false);
});
