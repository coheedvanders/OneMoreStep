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

// Placed storm clouds (owner, 2026-10-28): nothing comes by itself; a trigger queues its
// platform, and the cloud warns, strikes and leaves a trap that wears off.
test('nothing by itself; a trigger brings a warning, a strike, and a trap that wears off', () => {
  const s = new StormScheduler(STORM_CLOUD, () => 0);
  assert.equal(s.step(600000), null, 'no storm without a trigger');
  assert.equal(s.phase, 'off');
  s.trigger(802);
  assert.deepEqual(s.step(16), { type: 'warn', target: 802 });
  assert.equal(s.step(STORM_CLOUD.warnMs - 100), null);
  assert.deepEqual(s.step(200), { type: 'strike', target: 802, trap: 'hold' });
  assert.equal(s.step(STORM_CLOUD.trapMs - 100), null);
  assert.deepEqual(s.step(200), { type: 'expire', target: 802 });
  assert.equal(s.phase, 'off');
  assert.equal(s.step(600000), null, 'and nothing after');
});

test('one storm at a time: triggers wait their turn, the same platform once', () => {
  const s = new StormScheduler(STORM_CLOUD, () => 0);
  s.trigger(10);
  s.trigger(20);
  s.trigger(20);
  assert.deepEqual(s.step(16), { type: 'warn', target: 10 });
  s.trigger(10);
  s.step(STORM_CLOUD.warnMs);
  s.step(STORM_CLOUD.trapMs);
  assert.deepEqual(s.step(16), { type: 'warn', target: 20 }, 'the next one queued');
  s.cancel();
  assert.equal(s.step(16), null, 'nothing else queued (10 again was dropped while it played)');
  s.trigger(30);
  s.reset();
  assert.equal(s.step(16), null, 'reset drops the queue');
});

test('landing on the trap springs it once; elsewhere, or before the strike, nothing', () => {
  let roll = 0.75; // 'lightning'
  const s = new StormScheduler(STORM_CLOUD, () => roll);
  s.trigger(803);
  s.step(16);
  assert.equal(s.land(803), null, 'only a warning yet');
  s.step(STORM_CLOUD.warnMs);
  assert.equal(s.trap, 'lightning');
  assert.equal(s.land(802), null);
  assert.equal(s.land(803), 'lightning');
  assert.equal(s.land(803), null, 'once');
  assert.equal(s.phase, 'off');
  // Both kinds come up, by their weights.
  roll = 0.25;
  s.trigger(806);
  s.step(16);
  s.step(STORM_CLOUD.warnMs);
  assert.equal(s.trap, 'hold');
  s.cancel();
  assert.equal(s.phase, 'off');
});

test('lightning takes mana, never below 0', () => {
  const m = new ManaPool(100, 100);
  assert.equal(m.drain(STORM_CLOUD.manaLoss), 20);
  m.value = 12;
  assert.equal(m.drain(STORM_CLOUD.manaLoss), 12);
  assert.equal(m.value, 0);
  assert.equal(m.drain(STORM_CLOUD.manaLoss), 0);
});
