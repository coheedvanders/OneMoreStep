// Unit tests for when ads may play.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayOf, giftAvailable, NO_ADS_YET, parseAdRecord, runEndVideoDue, serializeAdRecord, type AdRecord } from '../game/src/state/adRules.ts';

const rules = { minGapMs: 300_000, minRuns: 3, newPlayerMs: 1_800_000, maxPerDay: 4 };
const TODAY = '2026-11-03';
const NOW = 1_000_000_000;
const ready: AdRecord = { sessions: 2, firstSeenAt: NOW - 1_800_000, lastAdAt: NOW - 300_000, runsSinceAd: 3, giftDay: null, videoDay: null, videosOnDay: 0 };

test('a run-end video is due only with enough time and enough runs', () => {
  assert.equal(runEndVideoDue(ready, NOW, TODAY, rules, false), true);
  assert.equal(runEndVideoDue({ ...ready, runsSinceAd: 2 }, NOW, TODAY, rules, false), false, 'too few runs');
  assert.equal(runEndVideoDue({ ...ready, lastAdAt: NOW - 299_999 }, NOW, TODAY, rules, false), false, 'too soon');
  assert.equal(runEndVideoDue({ ...ready, lastAdAt: null }, NOW, TODAY, rules, false), true, 'no ad yet: runs decide');
});

test('quick falls bring no more ads than the time allows', () => {
  assert.equal(runEndVideoDue({ ...ready, lastAdAt: NOW - 60_000, runsSinceAd: 50 }, NOW, TODAY, rules, false), false);
});

test('at most so many videos a local day, and a new day starts again', () => {
  const full = { ...ready, videoDay: TODAY, videosOnDay: 4 };
  assert.equal(runEndVideoDue(full, NOW, TODAY, rules, false), false);
  assert.equal(runEndVideoDue({ ...full, videosOnDay: 3 }, NOW, TODAY, rules, false), true);
  assert.equal(runEndVideoDue(full, NOW, '2026-11-04', rules, false), true);
});

test('no video for a player under 30 minutes old', () => {
  assert.equal(runEndVideoDue({ ...ready, firstSeenAt: NOW - 1_799_999 }, NOW, TODAY, rules, false), false);
  assert.equal(runEndVideoDue({ ...ready, firstSeenAt: null }, NOW, TODAY, rules, false), false, 'unknown age counts as new');
  assert.equal(runEndVideoDue({ ...ready, firstSeenAt: NOW + 5_000 }, NOW, TODAY, rules, false), true, 'a clock moved back');
});

test('a record from when climb picks were counted still loads', () => {
  const old = parseAdRecord('{"v":1,"sessions":3,"lastAdAt":null,"runsSinceAd":1,"picksSinceAd":2,"giftDay":"2026-11-03"}');
  assert.equal(old?.runsSinceAd, 1);
  assert.equal(old?.giftDay, '2026-11-03');
});

test('never in a first session or after a new best', () => {
  assert.equal(runEndVideoDue({ ...ready, sessions: 1 }, NOW, TODAY, rules, false), false);
  assert.equal(runEndVideoDue(ready, NOW, TODAY, rules, true), false);
});

test('a clock moved back does not hold ads off for good', () => {
  assert.equal(runEndVideoDue({ ...ready, lastAdAt: NOW + 9_000_000 }, NOW, TODAY, rules, false), true);
});

test('the gift is once a local day', () => {
  assert.equal(dayOf(new Date(2026, 10, 3, 23, 59)), '2026-11-03');
  assert.equal(giftAvailable(NO_ADS_YET, '2026-11-03'), true);
  assert.equal(giftAvailable({ ...NO_ADS_YET, giftDay: '2026-11-03' }, '2026-11-03'), false);
  assert.equal(giftAvailable({ ...NO_ADS_YET, giftDay: '2026-11-03' }, '2026-11-04'), true);
});

test('the record survives a round trip and bad values are refused', () => {
  assert.deepEqual(parseAdRecord(serializeAdRecord(ready)), ready);
  for (const raw of [null, '', 'nope', '[]', '{"v":2}', '{"v":1,"sessions":-1,"lastAdAt":null,"runsSinceAd":0,"giftDay":null}', '{"v":1,"sessions":1,"lastAdAt":"x","runsSinceAd":0,"giftDay":null}']) {
    assert.equal(parseAdRecord(raw), null, String(raw));
  }
});
