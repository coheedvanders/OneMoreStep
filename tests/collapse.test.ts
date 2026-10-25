// Unit tests for the collapse wave: its pace by floor, and which platform goes next.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COLLAPSE_WAVE } from '../game/src/config/platformConfig.ts';
import { CollapseWave, collapseGraceMs, collapseGravity, collapseIntervalMs, collapseShakeMs } from '../shared/src/levels/collapse.ts';

test('the wave speeds up with the floor, then holds, and the dominoes overlap', () => {
  const at = (n: number) => 1000 / collapseIntervalMs(n, COLLAPSE_WAVE);
  assert.ok(Math.abs(at(300) - 1.43) < 0.05, `#300: ${at(300).toFixed(2)}/s`);
  assert.ok(Math.abs(at(1000) - 3.33) < 0.05, `#1000: ${at(1000).toFixed(2)}/s`);
  assert.ok(Math.abs(at(2000) - 6.67) < 0.05, `#2000: ${at(2000).toFixed(2)}/s`);
  assert.equal(at(5000), at(2000));
  assert.ok(at(650) > at(300) && at(650) < at(1000));
  // Forgiving at #300, harder with every floor: a longer shake and a gentler drop.
  assert.equal(collapseShakeMs(300, COLLAPSE_WAVE), 600);
  assert.equal(collapseShakeMs(1000, COLLAPSE_WAVE), 300);
  assert.ok(collapseGravity(300, COLLAPSE_WAVE) < collapseGravity(650, COLLAPSE_WAVE) && collapseGravity(650, COLLAPSE_WAVE) < collapseGravity(1000, COLLAPSE_WAVE) && collapseGravity(1000, COLLAPSE_WAVE) < collapseGravity(2000, COLLAPSE_WAVE));
  // Dominoes: the next starts before the one before has fallen 100 px.
  for (const n of [300, 650, 1000, 2000]) {
    const fall100 = 1000 * Math.sqrt((2 * 100) / collapseGravity(n, COLLAPSE_WAVE));
    assert.ok(collapseIntervalMs(n, COLLAPSE_WAVE) < collapseShakeMs(n, COLLAPSE_WAVE) + fall100, `overlap at #${n}`);
  }
});

test('from the first floor, one by one, in order, up to the platform stood on after its grace', () => {
  const wave = new CollapseWave(COLLAPSE_WAVE);
  const all = () => true;
  assert.equal(wave.step(16, 1, 99999, all), null);
  assert.equal(wave.step(16, 300, 0, all), null, 'the platform stood on waits its grace');
  const grace = collapseGraceMs(300, COLLAPSE_WAVE);
  assert.equal(wave.step(16, 300, grace - 1, all), null);
  assert.equal(wave.step(16, 300, grace, all), 300, 'then it goes');
  const w2 = new CollapseWave(COLLAPSE_WAVE);
  assert.equal(w2.step(16, 304, 0, all), 300);
  assert.equal(w2.step(16, 304, 0, all), null, 'waits for #300 to fall');
  const gap = collapseIntervalMs(300, COLLAPSE_WAVE);
  assert.equal(w2.step(gap, 304, 0, all), 301);
  // It reaches the pet and waits for the grace, then takes its platform too.
  const got: number[] = [];
  for (let i = 0; i < 20; i++) {
    const n = w2.step(1000, 304, 100, all);
    if (n !== null) got.push(n);
  }
  assert.deepEqual(got, [302, 303]);
  assert.equal(w2.step(1000, 304, collapseGraceMs(304, COLLAPSE_WAVE), all), 304);
  // The grace shrinks with the floor.
  assert.equal(collapseGraceMs(300, COLLAPSE_WAVE), 800);
  assert.equal(collapseGraceMs(2000, COLLAPSE_WAVE), 300);
  assert.ok(collapseGraceMs(1000, COLLAPSE_WAVE) < 800 && collapseGraceMs(1000, COLLAPSE_WAVE) > 300);
});

test('a store waits while the pet stands on it, up to its stay; left behind, it goes in turn', () => {
  const store = (n: number) => n === 301;
  const all = () => true;
  const wave = new CollapseWave(COLLAPSE_WAVE);
  assert.equal(wave.step(16, 301, 5000, all, store), 300);
  assert.equal(wave.step(5000, 301, 5000, all, store), null, 'shopping time');
  assert.equal(wave.step(16, 301, COLLAPSE_WAVE.storeStayMs - 1, all, store), null);
  assert.equal(wave.step(16, 301, COLLAPSE_WAVE.storeStayMs, all, store), 301, 'stayed too long');
  const left = new CollapseWave(COLLAPSE_WAVE, 301);
  assert.equal(left.step(16, 302, 0, all, store), 301, 'jumped off: the store goes at once');
});

test('off-screen and gone platforms are passed over at once', () => {
  const wave = new CollapseWave(COLLAPSE_WAVE);
  const visible = (n: number) => n >= 340 && n !== 342;
  assert.equal(wave.step(16, 345, 0, visible), 340, 'skips #300–#339, already below the screen');
  assert.equal(wave.step(collapseIntervalMs(340, COLLAPSE_WAVE), 345, 0, visible), 341);
  assert.equal(wave.step(collapseIntervalMs(341, COLLAPSE_WAVE), 345, 0, visible), 343, 'skips the gone #342');
});

test('a run starting above #300 starts the wave at its starting floor', () => {
  const wave = new CollapseWave(COLLAPSE_WAVE, 500);
  assert.equal(wave.step(16, 499, 99999, () => true), null);
  assert.equal(wave.step(16, 502, 0, () => true), 500);
});
