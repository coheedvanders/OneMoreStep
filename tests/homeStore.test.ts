import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ATLAS_TIMES_KEY, CLIMB_MODE_KEY, atlasBestTime, noteAtlasTime, guideSeen, noteRateOpened, rateOpened, setGuideSeen, playMode, saveClimbMode, savedClimbMode } from '../game/src/state/homeStore.ts';

const memory = (start: Record<string, string> = {}) => {
  const data = new Map(Object.entries(start));
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
};

test('PLAY starts the atlas until it is found, then the last climb picked, else endless', () => {
  assert.equal(playMode(false, true, 'endless'), 'atlas');
  assert.equal(playMode(true, true, null), 'endless');
  assert.equal(playMode(true, true, 'atlas'), 'atlas');
  assert.equal(playMode(true, true, 'custom'), 'custom');
  assert.equal(playMode(true, false, 'custom'), 'endless');
});

test('the picked climb is saved; a broken value is ignored', () => {
  const storage = memory({ [CLIMB_MODE_KEY]: '{"v":1,"mode":"sideways"}' });
  assert.equal(savedClimbMode(storage), null);
  saveClimbMode('custom', storage);
  assert.equal(savedClimbMode(storage), 'custom');
});

test('the atlas time kept is the fastest, per world', () => {
  const storage = memory();
  assert.equal(atlasBestTime('one', storage), null);
  noteAtlasTime('one', 90_000.7, storage);
  noteAtlasTime('one', 120_000, storage);
  noteAtlasTime('two', 5_000, storage);
  noteAtlasTime('one', 0, storage);
  assert.equal(atlasBestTime('one', storage), 90_000);
  // The beaten time comes back, for its celebration; a slower or first time gives null.
  assert.equal(noteAtlasTime('one', 60_000, storage), 90_000);
  assert.equal(noteAtlasTime('one', 70_000, storage), null);
  assert.equal(noteAtlasTime('three', 8_000, storage), null);
  assert.equal(atlasBestTime('one', storage), 60_000);
  assert.equal(atlasBestTime('two', storage), 5_000);
});

test('broken atlas times read as none', () => {
  assert.equal(atlasBestTime('one', memory({ [ATLAS_TIMES_KEY]: 'nonsense' })), null);
  assert.equal(atlasBestTime('one', memory({ [ATLAS_TIMES_KEY]: '{"v":1,"worlds":{"one":"fast"}}' })), null);
});

test('the Rate star stops once it has been used', () => {
  const storage = memory();
  assert.equal(rateOpened(storage), false);
  noteRateOpened(storage);
  assert.equal(rateOpened(storage), true);
});

test('the wisp tour shows once, and again when asked', () => {
  const storage = memory();
  assert.equal(guideSeen(storage), false);
  setGuideSeen(true, storage);
  assert.equal(guideSeen(storage), true);
  setGuideSeen(false, storage);
  assert.equal(guideSeen(storage), false);
});
