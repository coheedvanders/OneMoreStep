// Unit tests for the share sheet's message (owner, 2026-11-12): the best floor when there is one.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RATING } from '../game/src/config/ratingConfig.ts';
import { scoreMessage, shareMessage } from '../game/src/rating/shareMessage.ts';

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

test('a finished climb’s message leads with the score; a name is taken as written', () => {
  const score = { floors: 60, time: '1:23', where: 'My {url} $& climb', top: true };
  const said = scoreMessage(score, RATING.score, 'https://example.test/c');
  assert.ok(said.startsWith('🏆 60 FLOORS in ⏱ 1:23!'));
  assert.ok(said.includes('the top of My {url} $& climb in'));
  assert.ok(said.endsWith('https://example.test/c'));
  assert.ok(scoreMessage({ ...score, top: false }, RATING.score, 'u').startsWith('🧗 FLOOR 60'));
});
