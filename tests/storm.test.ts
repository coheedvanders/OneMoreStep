// Unit tests for the storm cloud: which platforms it may target, and its cycle.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STORM_CLOUD } from '../game/src/config/platformConfig.ts';
import type { ClimbPlatform } from '../shared/src/levels/climb.ts';
import { canTarget, StormScheduler } from '../shared/src/levels/storm.ts';
import { ManaPool } from '../game/src/state/manaPool.ts';

const plain = (h: number): ClimbPlatform => ({ kind: 'standard', left: 100, right: 300, h });

test('targets plain platforms with a take-off the pet can wait on', () => {
  const ps = [plain(0), plain(100), plain(200)];
  assert.equal(canTarget(ps, 2), true);
  assert.equal(canTarget(ps, 1), false, 'no take-off before #1');
  assert.equal(canTarget(ps, 4), false, 'no such platform');
  const with_ = (i: number, extra: Partial<ClimbPlatform>) => ps.map((p, j) => (j === i ? { ...p, ...extra } : p));
  for (const extra of [{ store: true as const }, { gate: 'skill' as const }, { mushroom: { at: 0.5 } }, { behavior: 'falling' as const }, { kind: 'leaf' as const }, { kind: 'mover' as const, mover: { axis: 'x' as const, range: 50 } }]) {
    assert.equal(canTarget(with_(2, extra), 3), false, `target ${JSON.stringify(extra)}`);
  }
  for (const extra of [{ kind: 'leaf' as const }, { behavior: 'falling' as const }, { behavior: 'fading' as const }]) {
    assert.equal(canTarget(with_(1, extra), 3), false, `take-off ${JSON.stringify(extra)}`);
  }
  assert.equal(canTarget(with_(1, { store: true }), 3), true, 'waiting on a store is fine');
});

test('nothing before #800; then a wait, a warning, a strike, and a trap that wears off', () => {
  const s = new StormScheduler(STORM_CLOUD, () => 0);
  const all = () => true;
  assert.equal(s.step(60000, 799, all), null);
  assert.equal(s.phase, 'off');
  assert.equal(s.step(16, 800, all), null);
  assert.equal(s.phase, 'waiting');
  assert.equal(s.step(STORM_CLOUD.waitMs[0] - 100, 800, all), null, 'still waiting');
  assert.deepEqual(s.step(200, 800, all), { type: 'warn', target: 802 });
  assert.equal(s.step(STORM_CLOUD.warnMs - 100, 801, all), null);
  assert.deepEqual(s.step(200, 801, all), { type: 'strike', target: 802, trap: 'hold' });
  assert.equal(s.step(STORM_CLOUD.trapMs - 100, 801, all), null);
  assert.deepEqual(s.step(200, 801, all), { type: 'expire', target: 802 });
  assert.equal(s.phase, 'waiting');
});

test('the target is 2–6 floors ahead and eligible; none fits → it tries again soon', () => {
  let roll = 0.99;
  const s = new StormScheduler(STORM_CLOUD, () => roll);
  s.step(16, 900, () => true);
  roll = 0;
  assert.equal(s.step(STORM_CLOUD.waitMs[1] + 1, 900, () => false), null);
  assert.equal(s.phase, 'waiting');
  assert.equal(s.step(STORM_CLOUD.retryMs - 10, 900, (n) => n === 905), null);
  const ev = s.step(20, 900, (n) => n === 905 || n === 910);
  assert.deepEqual(ev, { type: 'warn', target: 905 });
});

test('landing on the trap springs it once; elsewhere, or before the strike, nothing', () => {
  let roll = 0.75; // the waits, then 'lightning'
  const s = new StormScheduler(STORM_CLOUD, () => roll);
  s.step(16, 800, () => true);
  s.step(STORM_CLOUD.waitMs[1], 800, (n) => n === 803);
  assert.equal(s.land(803), null, 'only a warning yet');
  s.step(STORM_CLOUD.warnMs, 801, () => true);
  assert.equal(s.trap, 'lightning');
  assert.equal(s.land(802), null);
  assert.equal(s.land(803), 'lightning');
  assert.equal(s.land(803), null, 'once');
  assert.equal(s.phase, 'waiting');
  // Both kinds come up, by their weights.
  roll = 0.25;
  s.step(STORM_CLOUD.waitMs[1], 803, (n) => n === 806);
  s.step(STORM_CLOUD.warnMs, 803, () => true);
  assert.equal(s.trap, 'hold');
  s.cancel();
  assert.equal(s.phase, 'waiting');
});

test('lightning takes mana, never below 0', () => {
  const m = new ManaPool(100, 100);
  assert.equal(m.drain(STORM_CLOUD.manaLoss), 20);
  m.value = 12;
  assert.equal(m.drain(STORM_CLOUD.manaLoss), 12);
  assert.equal(m.value, 0);
  assert.equal(m.drain(STORM_CLOUD.manaLoss), 0);
});
