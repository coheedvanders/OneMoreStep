// Unit tests for the share sheet's message (owner, 2026-11-12): the best floor when there is one.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RATING } from '../game/src/config/ratingConfig.ts';
import { shareMessage } from '../game/src/rating/shareMessage.ts';

const url = 'https://example.test/app';

test('a best floor goes in the message, with the link', () => {
  assert.equal(shareMessage(612, RATING.share, url), `I reached floor 612 in ONE MORE STEP! Can you climb higher? ${url}`);
});

test('no best, or a value that is not a floor, uses the plain message', () => {
  for (const best of [null, 0, -3, 2.5, Number.NaN]) assert.equal(shareMessage(best, RATING.share, url), `Climb a giant tree with Choco and Boba in ONE MORE STEP! ${url}`, String(best));
});

test('the real message carries the store link', () => {
  assert.ok(shareMessage(null, RATING.share, RATING.storeUrl).endsWith('id=com.onemorestepatlas.game'));
});
