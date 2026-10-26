// Unit tests for the found atlases (owner, 2026-10-26): saved per world, safe fallback.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ATLAS_KEY, hasAtlas, markAtlasFound, parseAtlases, serializeAtlases } from '../game/src/state/atlasStore.ts';

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};

test('found atlases round-trip per world', () => {
  const s = memory();
  assert.equal(hasAtlas('the-sprout-trail', s), false);
  assert.equal(markAtlasFound('the-sprout-trail', s), true);
  assert.equal(hasAtlas('the-sprout-trail', s), true);
  assert.equal(s.m.get(ATLAS_KEY), '{"v":1,"worlds":["the-sprout-trail"]}');
  assert.equal(hasAtlas('the-frost-peak', s), false);
});

test('bad values mean none found; foreign entries are dropped', () => {
  for (const raw of ['', 'nope', '{}', '{"v":2,"worlds":["a"]}', '{"v":1,"worlds":"a"}', '[1]']) assert.equal(parseAtlases(raw), raw === '' ? null : null, raw);
  assert.deepEqual([...parseAtlases('{"v":1,"worlds":["ok-world",3,"Bad World"]}')!], ['ok-world']);
  assert.equal(serializeAtlases(['b', 'a', 'b']), '{"v":1,"worlds":["a","b"]}');
});

test('blocked storage never throws, and a find still holds for the session', () => {
  const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
  assert.equal(hasAtlas('lost-world', broken), false);
  assert.equal(markAtlasFound('lost-world', broken), false);
  assert.equal(hasAtlas('lost-world', broken), true);
});
