// Unit tests for fast play: charging, the 5 s of play, the 3 s of exhaustion.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FAST_PLAY } from '../src/game/config/abilityConfig.ts';
import { FastPlay, pickDashSkip } from '../src/game/state/fastPlay.ts';
import { buyItem, storeOffer } from '../src/game/state/store.ts';

test('three skips of +5 or more charge it; smaller ones do nothing', () => {
  const f = new FastPlay(FAST_PLAY);
  assert.equal(f.landing(4), false);
  assert.equal(f.charges, 0);
  assert.equal(f.landing(5), false);
  assert.equal(f.landing(9), false);
  assert.ok(Math.abs(f.fraction - 2 / 3) < 1e-9);
  assert.equal(f.start(), false, 'not ready yet');
  assert.equal(f.landing(6), true, 'the third makes it ready');
  assert.equal(f.phase, 'ready');
  assert.equal(f.landing(7), false, 'no more charging while ready');
});

test('5 s of fast play, then 3 s exhausted (25% weaker), then charging again', () => {
  const f = new FastPlay(FAST_PLAY);
  for (let i = 0; i < 3; i++) f.landing(5);
  assert.equal(f.start(), true);
  assert.equal(f.active, true);
  assert.equal(f.landing(8), false, 'no charging while active');
  assert.equal(f.update(4999), null);
  assert.equal(f.moveScale, 1);
  assert.equal(f.update(1), 'exhausted');
  assert.equal(f.moveScale, 0.75);
  assert.equal(f.jumpScale, 0.75);
  assert.equal(f.landing(8), false, 'no charging while exhausted');
  assert.equal(f.update(2999), null);
  assert.ok(f.fraction > 0 && f.fraction < 0.01);
  assert.equal(f.update(1), 'recovered');
  assert.equal(f.phase, 'charging');
  assert.equal(f.charges, 0);
  assert.equal(f.jumpScale, 1);
});

test('store charges: only while charging, the third makes it ready', () => {
  const f = new FastPlay(FAST_PLAY);
  assert.equal(f.room, 3);
  assert.equal(f.addCharges(1), false);
  assert.equal(f.room, 2);
  f.landing(5);
  assert.equal(f.addCharges(1), true, 'the third charge, bought, makes it ready');
  assert.equal(f.room, 0, 'nothing to buy while ready');
  assert.equal(f.addCharges(1), false);
  f.start();
  assert.equal(f.room, 0, 'nor while it runs');
  f.update(5000);
  assert.equal(f.room, 0, 'nor while exhausted');
  f.update(3000);
  assert.equal(f.room, 3);
});

test('the fast play store item: 25 treats a charge, FULL unless charging', () => {
  const item = { id: 'fastPlay' as const, price: 25, amount: 1 };
  const b = { treats: 60, mana: 0, manaMax: 100, charges: 0, chargesMax: 125, chargesPerJump: 5, fastCharges: 1, fastRoom: 2 };
  assert.deepEqual(storeOffer(item, b), { item, restores: 1, affordable: true, full: false, canBuy: true });
  const one = buyItem(item, b)!;
  assert.equal(one.treats, 35);
  assert.equal(one.fastCharges, 2);
  assert.equal(one.charges, 0, 'double jumps untouched');
  assert.equal(buyItem(item, { ...one, treats: 20 }), null, 'too few treats');
  assert.equal(storeOffer(item, { ...b, fastRoom: 0 }).full, true, 'ready, running or exhausted: FULL');
});

test('a dash goes up 1 to 4 floors by the weights, never more than 4', () => {
  const w = FAST_PLAY.dashSkipWeights;
  assert.equal(w.length, 4, '4 at most');
  assert.equal(pickDashSkip(w, 0), 1);
  assert.equal(pickDashSkip(w, 0.54), 1);
  assert.equal(pickDashSkip(w, 0.56), 2);
  assert.equal(pickDashSkip(w, 0.85), 3);
  assert.equal(pickDashSkip(w, 0.99), 4);
  assert.equal(pickDashSkip(w, 0.999999), 4);
  const counts = [0, 0, 0, 0, 0];
  for (let i = 0; i < 1000; i++) counts[pickDashSkip(w, i / 1000)]++;
  assert.deepEqual(counts, [0, 550, 250, 130, 70]);
  assert.equal(pickDashSkip([], 0.5), 1, 'no weights: one floor');
});
