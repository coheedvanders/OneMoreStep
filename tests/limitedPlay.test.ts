// Unit tests for the limited play mode and the consent rules behind it (owner, 2026-12-12). They
// run without Google's servers: the SDK's answers are plain values here. What these cannot show
// (the form itself, the SDK's real answers) is listed in GAME_DESIGN.md §13b and docs/RELEASE_GUIDE.md.
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import {
  allows,
  consentApplies,
  CONSENT_KEY,
  guardedFetch,
  isLimited,
  modeFromConsent,
  onPlayModeChange,
  parseConsentRecord,
  playModeNow,
  privacyOptionsShown,
  serializeConsentRecord,
  setPlayMode,
  startMode,
  type ConsentFacts,
  type Feature,
} from '../game/src/state/limitedPlay.ts';
import { OnlineSync, type SyncApi } from '../game/src/online/onlineSync.ts';
import { makeRun, RunQueue } from '../game/src/online/runQueue.ts';

const FEATURES: Feature[] = ['server', 'ads', 'endless', 'challenge', 'otherWorlds', 'webPages', 'treatReward', 'ratingCard'];
const facts = (status: ConsentFacts['status'], canRequestAds: boolean, privacyOptionsRequired = false): ConsentFacts => ({ status, canRequestAds, privacyOptionsRequired });

afterEach(() => setPlayMode('full', false));

test('consent: ads allowed means the full game; asked and not allowed means limited; no answer means none', () => {
  assert.equal(modeFromConsent(facts('NOT_REQUIRED', true)), 'full');
  assert.equal(modeFromConsent(facts('OBTAINED', true, true)), 'full');
  // Declined, or the form closed without an answer: Google leaves canRequestAds false.
  assert.equal(modeFromConsent(facts('OBTAINED', false, true)), 'limited');
  assert.equal(modeFromConsent(facts('REQUIRED', false, true)), 'limited');
  // The SDK never answered: neither mode is known.
  assert.equal(modeFromConsent(facts('UNKNOWN', false)), null);
  assert.equal(modeFromConsent(null), null);
});

test('the mode at a start: the SDK first, else the last answer, else limited', () => {
  assert.equal(startMode('full', { mode: 'limited', privacyOptionsRequired: true }), 'full');
  assert.equal(startMode('limited', { mode: 'full', privacyOptionsRequired: true }), 'limited');
  assert.equal(startMode(null, { mode: 'full', privacyOptionsRequired: true }), 'full');
  assert.equal(startMode(null, { mode: 'limited', privacyOptionsRequired: false }), 'limited');
  assert.equal(startMode(null, null), 'limited');
});

test('consent applies only in the Android app', () => {
  assert.equal(consentApplies('android'), true);
  assert.equal(consentApplies('ios'), false);
  assert.equal(consentApplies('web'), false);
});

test('the last answer is kept as versioned JSON; anything else is no answer', () => {
  const record = { mode: 'limited', privacyOptionsRequired: true } as const;
  assert.deepEqual(parseConsentRecord(serializeConsentRecord(record)), record);
  assert.equal(parseConsentRecord(null), null);
  assert.equal(parseConsentRecord('nope'), null);
  assert.equal(parseConsentRecord('{"v":2,"mode":"full"}'), null);
  assert.equal(parseConsentRecord('{"v":1,"mode":"sideways"}'), null);
  assert.deepEqual(parseConsentRecord('{"v":1,"mode":"full"}'), { mode: 'full', privacyOptionsRequired: false });
  assert.match(CONSENT_KEY, /^one-more-step:/);
});

test('the full game allows everything; the limited game allows none of the listed features', () => {
  assert.equal(playModeNow(), 'full');
  for (const feature of FEATURES) assert.equal(allows(feature), true, feature);
  setPlayMode('limited');
  assert.equal(isLimited(), true);
  for (const feature of FEATURES) assert.equal(allows(feature), false, feature);
  setPlayMode('full');
  for (const feature of FEATURES) assert.equal(allows(feature), true, feature);
});

test('a change of mode is announced once, and the privacy options entry follows the SDK', () => {
  const heard: string[] = [];
  const stop = onPlayModeChange((mode) => heard.push(mode));
  setPlayMode('limited', true);
  setPlayMode('limited', true);
  assert.equal(privacyOptionsShown(), true);
  setPlayMode('full', true);
  setPlayMode('full', false);
  assert.equal(privacyOptionsShown(), false);
  stop();
  setPlayMode('limited');
  assert.deepEqual(heard, ['limited', 'full']);
});

test('the guarded fetch never reaches the network in the limited mode', async () => {
  let reached = 0;
  const fetchFn = async (url: string) => {
    reached++;
    return url;
  };
  const send = guardedFetch(fetchFn);
  assert.equal(await send('https://api.example/guest'), 'https://api.example/guest');
  setPlayMode('limited');
  await assert.rejects(send('https://api.example/guest'), /no network calls/);
  await assert.rejects(send('https://api.example/runs'), /no network calls/);
  assert.equal(reached, 1);
  setPlayMode('full');
  assert.equal(await send('https://api.example/runs'), 'https://api.example/runs');
  assert.equal(reached, 2);
});

test('the sync asks the API for nothing while paused, keeps the runs, and sends them once allowed', async () => {
  const storage = new Map<string, string>();
  const kv = { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => void storage.set(k, v), removeItem: (k: string) => void storage.delete(k) };
  const queue = new RunQueue(kv);
  const calls: string[] = [];
  const api: SyncApi = {
    register: async () => {
      calls.push('register');
      return { ok: true, value: { userId: 'usr-1' } };
    },
    createRecoveryCode: async () => {
      calls.push('recovery');
      return { ok: true, value: { recoveryCode: 'K7P2-QX9M' } };
    },
    submitRun: async (_d, _u, r) => {
      calls.push(`submit ${r.runId}`);
      return { ok: true, value: {} };
    },
  };
  let allowed = false;
  const sync = new OnlineSync({ api, queue, deviceId: 'device-123', country: () => 'SG', storage: kv, allowed: () => allowed, setTimer: () => 0, clearTimer: () => undefined });
  const run = makeRun('the-sprout-trail', 'Atlas', 12_345, undefined, Date.now())!;
  queue.add(run);
  sync.kick();
  sync.online();
  sync.refreshWallet();
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
  assert.deepEqual(calls, [], 'no call at all');
  assert.equal(queue.pending(Date.now()).length, 1, 'the run waits on the device');
  allowed = true;
  sync.kick();
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
  assert.equal(calls[0], 'register');
  assert.ok(calls.includes(`submit ${run.runId}`));
});
