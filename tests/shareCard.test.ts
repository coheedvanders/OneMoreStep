// Unit tests for what the shared picture says (GAME_DESIGN §2 "Rating and sharing").
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RATING } from '../game/src/config/ratingConfig.ts';
import { climbCard, gameCard, helpCard, scoreCard, treatCard } from '../game/src/rating/shareCard.ts';

const copy = RATING.card.copy;

test('a score card has the floors, the time and the place', () => {
  assert.deepEqual(scoreCard(copy, { floors: 60, time: '1:23', where: 'Happy Trees', top: true }), { title: copy.top, floors: 60, floorsWord: copy.floors, time: '1:23', where: 'Happy Trees' });
  const endless = scoreCard(copy, { floors: 1, time: '0:04', where: 'The Sprout Trail', top: false });
  assert.equal(endless.title, copy.endless);
  assert.equal(endless.floorsWord, copy.floor);
});

test('the game’s card shows a best floor only when there is one', () => {
  assert.equal(gameCard(copy, 612, 'W').floors, 612);
  assert.equal(gameCard(copy, 612, 'W').title, copy.best);
  for (const best of [null, 0, -3, 2.5, Number.NaN]) {
    const card = gameCard(copy, best, 'W');
    assert.equal(card.floors, null, String(best));
    assert.equal(card.title, copy.challenge);
  }
});

test('the other cards have no number; an unnamed climb has no name line', () => {
  assert.equal(climbCard(copy, '').where, null);
  assert.equal(helpCard(copy, 'W').title, copy.help);
  assert.deepEqual(treatCard(copy), { title: copy.treat, floors: null, floorsWord: copy.floors, time: null, where: null });
});
