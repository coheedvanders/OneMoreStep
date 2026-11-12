// Unit tests for the tutorial tips' saved progress.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadTipsSeen, parseTipsSeen, resetTipsSeen, saveTipsSeen, serializeTipsSeen, TIP_IDS, TIPS_KEY } from '../game/src/state/tipsStore.ts';

function memoryStorage() {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), data };
}

test('tips seen round-trip, in a fixed order, unknown ids dropped', () => {
  const storage = memoryStorage();
  assert.deepEqual([...loadTipsSeen(storage)], [], 'nothing saved: none seen');
  assert.equal(saveTipsSeen(new Set(['shop', 'treat'] as const), storage), true);
  assert.equal(storage.data.get(TIPS_KEY), '{"v":1,"seen":["treat","shop"]}');
  assert.deepEqual([...loadTipsSeen(storage)].sort(), ['shop', 'treat']);
  assert.deepEqual([...parseTipsSeen('{"v":1,"seen":["treat","gone","skill"]}')!].sort(), ['skill', 'treat']);
  assert.equal(serializeTipsSeen(TIP_IDS), JSON.stringify({ v: 1, seen: [...TIP_IDS] }));
});

test('invalid or blocked storage falls back to none seen', () => {
  for (const raw of ['', 'nope', '{}', '{"v":2,"seen":[]}', '{"v":1,"seen":"treat"}', 'null', '[]']) {
    assert.equal(parseTipsSeen(raw), null, raw);
  }
  const throwing = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
  assert.deepEqual([...loadTipsSeen(throwing)], []);
  assert.equal(saveTipsSeen(new Set(['treat'] as const), throwing), false);
  assert.equal(saveTipsSeen(new Set(['treat'] as const), null), false);
});

test('the control tips (owner, 2026-11-12) are saved after the older ones', () => {
  const storage = memoryStorage();
  assert.equal(saveTipsSeen(new Set(['wall', 'treat', 'move', 'jump'] as const), storage), true);
  assert.equal(storage.data.get(TIPS_KEY), '{"v":1,"seen":["treat","move","jump","wall"]}');
  assert.deepEqual([...parseTipsSeen('{"v":1,"seen":["treat","skill","mana","charge","doubleJump","shop","combo"]}')!].includes('move'), false, 'an older save has not seen them');
});

test('Show tips again clears every seen tip, and blocked storage never throws', () => {
  const storage = memoryStorage();
  saveTipsSeen(TIP_IDS, storage);
  assert.equal(resetTipsSeen(storage), true);
  assert.equal(storage.data.get(TIPS_KEY), '{"v":1,"seen":[]}');
  assert.deepEqual([...loadTipsSeen(storage)], []);
  const throwing = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
  assert.equal(resetTipsSeen(throwing), false);
  assert.equal(resetTipsSeen(null), false);
});
