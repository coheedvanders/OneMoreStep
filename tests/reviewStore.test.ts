// Unit tests for the rating card's "asked" flag (owner, 2026-11-12): asked once ever, safe fallback.
// The session flag is module-wide, so these run in order: values first, then saving, then blocked storage.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { markReviewAsked, parseReviewAsked, REVIEW_KEY, reviewAsked, serializeReviewAsked } from '../game/src/state/reviewStore.ts';

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};

test('only a valid saved value means asked', () => {
  for (const raw of [null, '', 'nope', '{}', '[1]', '{"v":2,"at":1}', '{"v":1,"at":"1"}', '{"v":1}']) assert.equal(parseReviewAsked(raw), false, String(raw));
  assert.equal(parseReviewAsked(serializeReviewAsked(1762900000000)), true);
  assert.equal(serializeReviewAsked(5), '{"v":1,"at":5}');
});

test('asking is saved, so it happens once', () => {
  const s = memory();
  assert.equal(reviewAsked(s), false);
  assert.equal(markReviewAsked(42, s), true);
  assert.equal(s.m.get(REVIEW_KEY), '{"v":1,"at":42}');
  assert.equal(reviewAsked(s), true);
  assert.equal(reviewAsked(memory()), true, 'still asked for the rest of the session');
});

test('blocked storage never throws', () => {
  const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
  assert.equal(markReviewAsked(1, broken), false);
  assert.equal(reviewAsked(broken), true);
  assert.equal(markReviewAsked(1, null), false);
});
