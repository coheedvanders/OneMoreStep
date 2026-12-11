// A climb card's custom colour conversions and its random sets.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contrast, hexToHsl, hslToHex, randomLook, wordsOutline } from '../game/src/state/cardColors.ts';

test('card colours: slider values turn into hex and back', () => {
  assert.equal(hslToHex({ h: 0, s: 100, l: 50 }), '#ff0000');
  assert.equal(hslToHex({ h: 120, s: 100, l: 25 }), '#008000');
  assert.deepEqual(hexToHsl('#0000ff'), { h: 240, s: 100, l: 50 });
  assert.deepEqual(hexToHsl('#ffffff'), { h: 0, s: 0, l: 100 });
});

test('card colours: a random set keeps its words readable on the card', () => {
  let seed = 1;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 500; i++) {
    const look = randomLook(random);
    for (const color of Object.values(look)) assert.match(color, /^#[0-9a-f]{6}$/);
    assert.ok(contrast(look.textColor, look.cardColor) > 4.5, `${look.textColor} on ${look.cardColor}`);
  }
});

test('card colours: dark words are outlined light, pale words dark', () => {
  assert.equal(wordsOutline('#1a1a1a'), '#fff6e6');
  assert.equal(wordsOutline('#ffffff'), '#10261b');
});
