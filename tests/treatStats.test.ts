// Unit tests for the treat counts sent with runs (custom climbs' Phase 0, owner, 2026-11-12):
// the store's totals and safe fallback, the run snapshot, and how a queued run carries it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isTreatSnapshot, MAX_TREAT_COUNT, parseTreatStats, serializeTreatStats, TREAT_STATS_KEY, TreatStatsStore } from '../game/src/state/treatStats.ts';
import { makeRun, parseQueue, treatFields } from '../game/src/online/runQueue.ts';

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};

test('only a valid saved value is read', () => {
  const good = { since: 1000, earned: 1, spent: 2, gift: 3, runs: 4 };
  for (const raw of [null, '', 'nope', '{}', '{"v":2,"since":1,"earned":0,"spent":0,"gift":0,"runs":0}', '{"v":1,"since":1,"earned":-1,"spent":0,"gift":0,"runs":0}', '{"v":1,"since":1,"earned":1.5,"spent":0,"gift":0,"runs":0}', '{"v":1,"earned":0,"spent":0,"gift":0,"runs":0}'])
    assert.equal(parseTreatStats(raw), null, String(raw));
  assert.deepEqual(parseTreatStats(serializeTreatStats(good)), good);
});

test('counting starts on first use and every kind adds up', () => {
  const s = memory();
  const store = new TreatStatsStore(s, () => 5000);
  assert.deepEqual(store.current(), { since: 5000, earned: 0, spent: 0, gift: 0, runs: 0 });
  store.runStarted();
  store.earned(7);
  store.earned(2.9);
  store.spent(15);
  store.gift(10);
  store.earned(-4);
  assert.deepEqual(store.current(), { since: 5000, earned: 9, spent: 15, gift: 10, runs: 1 });
  assert.deepEqual(parseTreatStats(s.m.get(TREAT_STATS_KEY) ?? null), store.current());
  // Another store on the same storage (a later session) keeps the start and the totals.
  assert.deepEqual(new TreatStatsStore(s, () => 9999).current(), { since: 5000, earned: 9, spent: 15, gift: 10, runs: 1 });
});

test('a bad saved value starts counting afresh', () => {
  const s = memory();
  s.setItem(TREAT_STATS_KEY, 'garbage');
  assert.equal(new TreatStatsStore(s, () => 77).current().since, 77);
});

test('totals stop at the API limit', () => {
  const store = new TreatStatsStore(memory());
  store.earned(MAX_TREAT_COUNT);
  store.earned(5);
  assert.equal(store.current().earned, MAX_TREAT_COUNT);
});

test('blocked storage counts for the session and never throws', () => {
  const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
  const store = new TreatStatsStore(broken, () => 1);
  store.runStarted();
  store.earned(3);
  assert.deepEqual(store.current(), { since: 1, earned: 3, spent: 0, gift: 0, runs: 1 });
  const none = new TreatStatsStore(null, () => 2);
  none.gift(10);
  assert.equal(none.current().gift, 10);
});

test('a run snapshot has its own counts, the balance and the totals', () => {
  const store = new TreatStatsStore(memory(), () => 1000);
  store.runStarted();
  store.earned(12);
  store.spent(15);
  const snap = store.snapshot(12, 15, 340);
  assert.deepEqual(snap, { earned: 12, spent: 15, balance: 340, earnedTotal: 12, spentTotal: 15, giftTotal: 0, runsTotal: 1, since: 1000 });
  assert.equal(isTreatSnapshot(snap), true);
  assert.equal(isTreatSnapshot({ ...snap, balance: -1 }), false);
  assert.equal(isTreatSnapshot({ ...snap, since: 'x' }), false);
});

test('a queued run carries its snapshot into the API fields', () => {
  const snap = { earned: 12, spent: 15, balance: 340, earnedTotal: 1203, spentTotal: 860, giftTotal: 40, runsTotal: 87, since: Date.UTC(2026, 10, 20, 8) };
  const run = makeRun('the-sprout-trail', 'Atlas', 60_000, undefined, Date.UTC(2026, 10, 21), snap)!;
  assert.deepEqual(run.treats, snap);
  assert.deepEqual(treatFields(run), {
    treatsEarned: 12,
    treatsSpent: 15,
    treatBalance: 340,
    treatsEarnedTotal: 1203,
    treatsSpentTotal: 860,
    giftTreatsTotal: 40,
    runsStartedTotal: 87,
    treatCountsSince: new Date('2026-11-20T08:00:00.000Z'),
  });
  // A run queued before Phase 0, or made without counts, sends none.
  assert.deepEqual(treatFields(makeRun('the-sprout-trail', 'Atlas', 60_000, undefined, 1000)!), {});
  assert.equal(makeRun('the-sprout-trail', 'Atlas', 60_000, undefined, 1000, { ...snap, earned: -1 })!.treats, undefined);
});

test('the saved queue keeps good counts and drops only bad ones', () => {
  const snap = { earned: 1, spent: 0, balance: 5, earnedTotal: 1, spentTotal: 0, giftTotal: 0, runsTotal: 1, since: 1 };
  const base = { worldId: 'the-sprout-trail', worldType: 'Atlas', durationMilliseconds: 60_000, completedAt: 1000 };
  const raw = JSON.stringify({ v: 1, runs: [{ ...base, runId: 'a', treats: snap }, { ...base, runId: 'b', treats: { ...snap, spent: 'lots' } }, { ...base, runId: 'c' }] });
  const runs = parseQueue(raw)!;
  assert.deepEqual(runs.map((r) => r.runId), ['a', 'b', 'c']);
  assert.deepEqual(runs[0].treats, snap);
  assert.equal(runs[1].treats, undefined);
  assert.equal('treats' in runs[2], false);
});
