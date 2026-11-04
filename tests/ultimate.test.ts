// Unit tests for the ultimate's meter: charging (combo landings, skips, the store), the
// 5 s it runs, the 3 s of exhaustion, and how far a dash or boost aims.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ULTIMATE } from '../game/src/config/abilityConfig.ts';
import { pickSkip, UltimateMeter } from '../game/src/state/ultimate.ts';
import { buyItem, storeOffer } from '../game/src/state/store.ts';

test('the owner\'s values: max 75; a +1 combo landing adds nothing, a skip of +2 adds 1, +5 or more adds 10', () => {
  assert.equal(ULTIMATE.max, 75);
  assert.equal(ULTIMATE.perComboLanding, 0);
  assert.equal(ULTIMATE.skipFrom, 2);
  assert.equal(ULTIMATE.perSkip, 1);
  assert.equal(ULTIMATE.bigSkipFrom, 5);
  assert.equal(ULTIMATE.perBigSkip, 10);
});

test('only skips charge: +1 nothing, +2 to +4 one, +5 or more 10 instead', () => {
  const u = new UltimateMeter(ULTIMATE);
  assert.equal(u.chargeFor(0), 0);
  assert.equal(u.chargeFor(1), 0);
  assert.equal(u.chargeFor(2), 1);
  assert.equal(u.chargeFor(4), 1);
  assert.equal(u.chargeFor(5), 10, 'instead of the 1, not on top');
  assert.equal(u.chargeFor(9), 10);
  u.landing(1);
  u.landing(3);
  u.landing(6);
  assert.equal(u.charge, 11);
  assert.ok(Math.abs(u.fraction - 11 / 75) < 1e-9);
});

test('full at 75, never past it; ready until started', () => {
  const u = new UltimateMeter(ULTIMATE);
  for (let i = 0; i < 7; i++) assert.equal(u.landing(7), false); // 70
  assert.equal(u.start(), false, 'not full yet');
  for (let i = 0; i < 4; i++) assert.equal(u.landing(2), false); // 74
  assert.equal(u.landing(1), false, 'a +1 landing adds nothing');
  assert.equal(u.landing(3), true, 'the landing that fills it makes it ready');
  assert.equal(u.charge, 75, 'capped at the max');
  assert.equal(u.phase, 'ready');
  assert.equal(u.landing(9), false, 'no more charging while ready');
  assert.equal(u.fraction, 1);
});

test('5 s of ultimate, then 3 s exhausted (25% weaker), then charging again from 0', () => {
  const u = new UltimateMeter(ULTIMATE);
  u.add(75);
  assert.equal(u.start(), true);
  assert.equal(u.active, true);
  assert.equal(u.charge, 0);
  assert.equal(u.landing(8), false, 'no charging while active');
  assert.equal(u.update(4999), null);
  assert.equal(u.moveScale, 1);
  assert.equal(u.update(1), 'exhausted');
  assert.equal(u.moveScale, 0.75);
  assert.equal(u.jumpScale, 0.75);
  assert.equal(u.landing(8), false, 'no charging while exhausted');
  assert.equal(u.update(2999), null);
  assert.ok(u.fraction > 0 && u.fraction < 0.01);
  assert.equal(u.update(1), 'recovered');
  assert.equal(u.phase, 'charging');
  assert.equal(u.charge, 0);
  assert.equal(u.jumpScale, 1);
});

test('room: what is left to fill, only while charging', () => {
  const u = new UltimateMeter(ULTIMATE);
  assert.equal(u.room, 75);
  u.add(60);
  assert.equal(u.room, 15);
  assert.equal(u.add(25), true, 'a store purchase past full fills it');
  assert.equal(u.charge, 75);
  assert.equal(u.room, 0, 'nothing to buy while ready');
  u.start();
  assert.equal(u.room, 0, 'nor while it runs');
  u.update(5000);
  assert.equal(u.room, 0, 'nor while exhausted');
  u.update(3000);
  assert.equal(u.room, 75);
});

test('the ultimate store item: 25 treats for +25, cut short at full, FULL unless charging', () => {
  const item = { id: 'ultimate' as const, price: 25, amount: 25 };
  const b = { treats: 60, mana: 0, manaMax: 100, charges: 0, chargesMax: 125, chargesPerJump: 5, ultimateCharge: 10, ultimateRoom: 65 };
  assert.deepEqual(storeOffer(item, b), { item, restores: 25, affordable: true, full: false, left: null, soldOut: false, canBuy: true });
  const one = buyItem(item, b)!;
  assert.equal(one.treats, 35);
  assert.equal(one.ultimateCharge, 35);
  assert.equal(one.ultimateRoom, 40);
  assert.equal(one.charges, 0, 'double jumps untouched');
  assert.equal(storeOffer(item, { ...b, ultimateCharge: 65, ultimateRoom: 10 }).restores, 10, 'only up to full');
  assert.equal(buyItem(item, { ...one, treats: 20 }), null, 'too few treats');
  assert.equal(storeOffer(item, { ...b, ultimateRoom: 0 }).full, true, 'ready, running or exhausted: FULL');
});

test('a dash or boost aims 1 to 4 floors up by the weights, never more than 4', () => {
  const w = ULTIMATE.skipWeights;
  assert.equal(w.length, 4, '4 at most');
  assert.equal(pickSkip(w, 0), 1);
  assert.equal(pickSkip(w, 0.54), 1);
  assert.equal(pickSkip(w, 0.56), 2);
  assert.equal(pickSkip(w, 0.85), 3);
  assert.equal(pickSkip(w, 0.99), 4);
  assert.equal(pickSkip(w, 0.999999), 4);
  const counts = [0, 0, 0, 0, 0];
  for (let i = 0; i < 1000; i++) counts[pickSkip(w, i / 1000)]++;
  assert.deepEqual(counts, [0, 550, 250, 130, 70]);
  assert.equal(pickSkip([], 0.5), 1, 'no weights: one floor');
});
