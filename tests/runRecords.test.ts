// Unit tests for the floor combo, the run records, and the run timer's format.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COMBO_FEEDBACK } from '../game/src/config/effectsConfig.ts';
import { RUN } from '../game/src/config/runConfig.ts';
import { comboStage, comboTurnMultiplier, FloorCombo } from '../game/src/state/floorCombo.ts';
import { formatRunTime, loadRunRecord, parseRunRecords, recordRun, RUN_RECORDS_KEY, serializeRunRecords } from '../game/src/state/runRecordsStore.ts';

test('combo: floors climbed over landings higher than the take-off and the last combo floor', () => {
  const c = new FloorCombo(1000, 50);
  assert.deepEqual(c.land(15, 12), { type: 'extend', floors: 3, rewards: 0 });
  assert.deepEqual(c.land(19, 15), { type: 'extend', floors: 7, rewards: 0 }, '#12 → #15 → #19 is 7');
  assert.equal(c.floors, 7);
  assert.deepEqual(c.land(19, 19), { type: 'end', floors: 7 }, 'same floor ends it');
  assert.equal(c.isActive, false);
  assert.equal(c.best, 7);
});

test('combo: a lower landing, no floor, or a landing not above the last combo floor ends it', () => {
  const c = new FloorCombo(1000, 50);
  c.land(5, 4);
  assert.deepEqual(c.land(3, 5), { type: 'end', floors: 1 }, 'lower');
  c.land(6, 5);
  assert.deepEqual(c.land(null, 6), { type: 'end', floors: 1 }, 'no floor: a trunk top');
  // Higher than its take-off but not above the combo's last floor (fell, then hopped).
  c.land(10, 8);
  assert.deepEqual(c.land(10, 9), { type: 'end', floors: 2 });
  assert.equal(c.land(5, null), null, 'no combo going: nothing to end');
});

test('combo: the window runs on the ground, and at half speed in the air (2026-10-30)', () => {
  const c = new FloorCombo(1000, 50, 0.5);
  c.land(2, 1);
  assert.equal(c.update(600, true), null);
  assert.equal(c.update(400, true), null, 'exactly at the window still holds');
  assert.deepEqual(c.update(1, true), { type: 'end', floors: 1 }, 'standing too long ends it');
  c.land(3, 2);
  assert.equal(c.update(400, true), null);
  // Took off with 0.6 s left: 0.8 s in the air uses 0.4 s of it.
  assert.equal(c.update(800, false), null);
  assert.ok(Math.abs(c.windowLeft - 0.2) < 1e-9);
  assert.deepEqual(c.land(4, 3), { type: 'extend', floors: 2, rewards: 0 }, 'a landing in time refills it');
  c.update(500, true);
  assert.equal(c.windowLeft, 0.5);
  // Too long in the air: the combo ends mid-air.
  assert.deepEqual(c.update(1100, false), { type: 'end', floors: 2 });
  // airRate 0 (the old rule): the air time doesn't count.
  const still = new FloorCombo(1000, 50);
  still.land(2, 1);
  assert.equal(still.update(5000, false), null);
  assert.equal(still.windowLeft, 1);
});

test('combo: the configured air rate is 90% slower than the ground (owner, 2026-10-31)', () => {
  assert.equal(RUN.combo.airRate, 0.1);
  const c = new FloorCombo(1000, 50, RUN.combo.airRate);
  c.land(2, 1);
  // 5 s in the air uses 0.5 s of the 1 s window; another 5.1 s runs it out mid-air.
  assert.equal(c.update(5000, false), null);
  assert.ok(Math.abs(c.windowLeft - 0.5) < 1e-9);
  assert.deepEqual(c.update(5100, false), { type: 'end', floors: 1 });
});

test('combo: every 50 floors in one combo earns a reward, several at once if a landing passes them', () => {
  const c = new FloorCombo(1000, 50);
  let rewards = 0;
  for (let n = 1; n <= 49; n++) rewards += (c.land(n, n - 1) as { rewards: number }).rewards;
  assert.equal(rewards, 0);
  assert.deepEqual(c.land(50, 49), { type: 'extend', floors: 50, rewards: 1 }, 'the 50th floor');
  assert.deepEqual(c.land(51, 50), { type: 'extend', floors: 51, rewards: 0 });
  assert.deepEqual(c.land(160, 51), { type: 'extend', floors: 160, rewards: 2 }, '100 and 150 in one landing');
  c.end();
  assert.deepEqual(c.land(200, 199), { type: 'extend', floors: 1, rewards: 0 }, 'a new combo counts from 0 again');
});

test('combo: a wall bounce adds +1 and refills the window; the landing after counts as usual (owner, 2026-10-31)', () => {
  const c = new FloorCombo(1000, 50, 0.1);
  // No combo yet: a bounce after leaving #10 starts one at 1.
  assert.deepEqual(c.bounce(10, 1), { type: 'extend', floors: 1, rewards: 0 });
  // Most of the window spent in the air (9 s at a tenth), then a second bounce refills it.
  assert.equal(c.update(9000, false), null);
  assert.ok(c.windowLeft < 0.2);
  assert.deepEqual(c.bounce(10, 1), { type: 'extend', floors: 2, rewards: 0 });
  assert.equal(c.windowLeft, 1);
  // Landing on #12: +2 floors on top of the bounces.
  assert.deepEqual(c.land(12, 10), { type: 'extend', floors: 4, rewards: 0 });
  assert.equal(c.best, 4);
  // A landing back on the floor left still ends it.
  const back = new FloorCombo(1000, 50);
  back.bounce(5, 1);
  assert.deepEqual(back.land(5, 5), { type: 'end', floors: 1 });
  // Leaving no numbered floor (a trunk top): a bounce can't start one, but extends one going.
  const none = new FloorCombo(1000, 50);
  assert.equal(none.bounce(null, 1), null);
  none.land(3, 1);
  assert.deepEqual(none.bounce(null, 1), { type: 'extend', floors: 3, rewards: 0 });
  // Bounces count towards the treat every 50 floors.
  const marks = new FloorCombo(1000, 50);
  marks.land(49, 0);
  assert.deepEqual(marks.bounce(49, 1), { type: 'extend', floors: 50, rewards: 1 });
});

test('combo turn boost: none without a combo, then rising with the combo to a cap', () => {
  const cfg = { startMultiplier: 1.5, maxMultiplier: 3, maxAtFloors: 50 };
  assert.equal(comboTurnMultiplier(0, cfg), 0, 'no combo: no boost');
  assert.equal(comboTurnMultiplier(25, cfg), 2.25, 'halfway');
  assert.equal(comboTurnMultiplier(50, cfg), 3);
  assert.equal(comboTurnMultiplier(500, cfg), 3, 'never past the max');
  const a = comboTurnMultiplier(1, cfg), b = comboTurnMultiplier(10, cfg);
  assert.ok(a >= 1.5 && a < b && b < 3, 'rises from the start value');
});

test('combo aura stage: none, then min, mid and max from each threshold, following the combo', () => {
  const from = COMBO_FEEDBACK.stageFrom;
  assert.equal(comboStage(0, from), 'none');
  assert.equal(comboStage(from.min - 1, from), 'none');
  assert.equal(comboStage(from.min, from), 'min');
  assert.equal(comboStage(from.mid - 1, from), 'min');
  assert.equal(comboStage(from.mid, from), 'mid');
  assert.equal(comboStage(from.max, from), 'max');
  assert.equal(comboStage(500, from), 'max');
  // Driven by the combo itself: it only climbs during a combo, and an end drops it to none.
  const c = new FloorCombo(1000, 50);
  const seen: string[] = [];
  for (let f = 1; f <= 60; f++) {
    c.land(f, f - 1);
    const s = comboStage(c.floors, from);
    if (seen[seen.length - 1] !== s) seen.push(s);
  }
  assert.deepEqual(seen, ['none', 'min', 'mid', 'max'], 'each stage once, in order');
  c.land(60, 60);
  assert.equal(comboStage(c.floors, from), 'none', 'ended');
});

test('run records round-trip per world, keep the best of each, and fall back safely', () => {
  const data = new Map<string, string>();
  const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
  assert.deepEqual(loadRunRecord('a', storage), { combo: 0, timeMs: 0 });
  assert.deepEqual(recordRun('a', { combo: 7, timeMs: 30_000 }, storage), { combo: 7, timeMs: 30_000 });
  assert.deepEqual(recordRun('a', { combo: 3, timeMs: 45_500 }, storage), { combo: 7, timeMs: 45_500 }, 'each record kept on its own');
  recordRun('b', { combo: 2, timeMs: 1000 }, storage);
  assert.deepEqual(loadRunRecord('a', storage), { combo: 7, timeMs: 45_500 });
  assert.deepEqual(parseRunRecords(data.get(RUN_RECORDS_KEY)!), { a: { combo: 7, timeMs: 45_500 }, b: { combo: 2, timeMs: 1000 } });
  for (const raw of [null, '', 'x', '[]', '{"v":2,"worlds":{}}', '{"v":1,"worlds":[]}']) assert.deepEqual(parseRunRecords(raw), {}, String(raw));
  assert.deepEqual(parseRunRecords(serializeRunRecords({ a: { combo: 1, timeMs: 2 } }).replace('"combo":1', '"combo":-1')), {}, 'invalid entries dropped');
  const throwing = { getItem: () => { throw new Error('SecurityError'); }, setItem: () => { throw new Error('QuotaExceededError'); } };
  assert.deepEqual(loadRunRecord('a', throwing), { combo: 0, timeMs: 0 });
  assert.deepEqual(recordRun('a', { combo: 4, timeMs: 10 }, throwing), { combo: 4, timeMs: 10 });
  assert.deepEqual(recordRun('a', { combo: 4, timeMs: 10 }, null), { combo: 4, timeMs: 10 });
});

test('run time format', () => {
  assert.equal(formatRunTime(0), '0:00.0');
  assert.equal(formatRunTime(65_430), '1:05.4');
  assert.equal(formatRunTime(3_725_900), '1:02:05.9');
  assert.equal(formatRunTime(-5), '0:00.0');
});
