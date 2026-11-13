// Unit tests for the online features (owner, 2026-11-02), with a fake API or a fake client:
// nothing here calls the real API. Node's type stripping can't load the generated clients
// (their `<any>` casts), so FakeClient copies how they answer; the browser check uses them.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ONLINE } from '../game/src/config/apiConfig.ts';
import { callApi, parseRetryAfter, type ApiFailure, type ApiResult, type Http } from '../game/src/online/apiCall.ts';
import { BlockList, BLOCKED_KEY, parseBlocked } from '../game/src/online/blockStore.ts';
import { clearGuest, DEVICE_KEY, GUEST_KEY, loadGuest, loadOrCreateDeviceId, parseGuest, saveGuest } from '../game/src/online/guestStore.ts';
import { countryOptions } from '../game/src/online/countries.ts';
import { countryFromLocales, isDeviceId, isGeneratedName, isUsername, messageLength, newUsername, newUuid } from '../game/src/online/identity.ts';
import { OnlineSync, type SyncApi } from '../game/src/online/onlineSync.ts';
import { isTermsFailure, termsNeeded } from '../game/src/online/terms.ts';
import { mirrorSaves } from '../game/src/state/savesMirror.ts';
import { makeRun, parseQueue, RunQueue, runFits, RUN_QUEUE_KEY, type QueuedRun } from '../game/src/online/runQueue.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m };
};
const blocked = {
  getItem: () => {
    throw new Error('blocked');
  },
  setItem: () => {
    throw new Error('blocked');
  },
  removeItem: () => {
    throw new Error('blocked');
  },
};
const ok = <T>(value: T): ApiResult<T> => ({ ok: true, value });
const bad = (failure: ApiFailure): ApiResult<never> => ({ ok: false, failure });

test('ids: a lowercase UUID v4 with and without a secure context', () => {
  const secure = newUuid({ randomUUID: () => 'ABCDEF00-0000-4000-8000-000000000000' });
  assert.equal(secure, 'abcdef00-0000-4000-8000-000000000000');
  assert.match(newUuid({ getRandomValues: <T>(a: T) => a }), UUID);
  assert.match(newUuid({}), UUID);
  assert.ok(isDeviceId(newUuid({})));
  assert.equal(isDeviceId('short'), false);
  assert.equal(isDeviceId('has space in it'), false);
  assert.equal(isDeviceId('x'.repeat(129)), false);
});

test('usernames keep to the API rules', () => {
  for (let i = 0; i < 50; i++) assert.ok(isUsername(newUsername()));
  assert.ok(newUsername().startsWith('Climber_'));
  for (const name of ['ab', 'x'.repeat(17), 'has space', 'dash-ed']) assert.equal(isUsername(name), false, name);
});

test('generated names: what newUsername makes, and nothing else', () => {
  for (let i = 0; i < 50; i++) assert.ok(isGeneratedName(newUsername()));
  for (const name of ['Climber_', 'Climber_abc', 'Climber_abcdefg', 'climber_abcdef', 'Climber_ABCDEF', 'Climber_abcde1', 'Climber_abcdel', 'Migs_abcdef']) assert.equal(isGeneratedName(name), false, name);
});

test('terms: asked until the current version is accepted, the profile being the source', () => {
  assert.equal(termsNeeded({ termsVersionAccepted: null, currentTermsVersion: 'v1' }), true);
  assert.equal(termsNeeded({ termsVersionAccepted: 'v1', currentTermsVersion: 'v2' }), true);
  assert.equal(termsNeeded({ termsVersionAccepted: 'v2', currentTermsVersion: 'v2' }), false);
  assert.equal(termsNeeded({ termsVersionAccepted: null, currentTermsVersion: null }), false, 'nothing to accept: the API decides');
  assert.equal(isTermsFailure({ kind: 'invalid', message: null, code: 'TERMS_NOT_ACCEPTED' }), true);
  assert.equal(isTermsFailure({ kind: 'termsOutdated' }), true);
  assert.equal(isTermsFailure({ kind: 'invalid', message: null, code: 'USERNAME_NOT_ALLOWED' }), false);
  assert.equal(isTermsFailure({ kind: 'taken' }), false);
});

test('country: the first region named, or none', () => {
  assert.equal(countryFromLocales(['en-SG', 'en-US']), 'SG');
  assert.equal(countryFromLocales(['en', 'fil-PH']), 'PH');
  assert.equal(countryFromLocales(['en', 'fr']), null);
  assert.equal(countryFromLocales(['es-419']), null); // a region, but not a country code
  assert.equal(countryFromLocales(['not a tag!']), null);
  assert.equal(countryFromLocales([]), null);
});

test('country list: every code once, named and sorted', () => {
  const list = countryOptions('en');
  assert.equal(list.length, 249);
  assert.equal(new Set(list.map((c) => c.code)).size, 249);
  assert.ok(list.every((c) => /^[A-Z]{2}$/.test(c.code) && c.name.length > 0));
  assert.equal(list.find((c) => c.code === 'SG')?.name, 'Singapore');
  assert.equal(list[0].name <= list[1].name, true);
});

test('device ID: made once and kept; none without storage', () => {
  const s = memory();
  const id = loadOrCreateDeviceId(s);
  assert.ok(isDeviceId(id));
  assert.equal(loadOrCreateDeviceId(s), id);
  assert.match(s.m.get(DEVICE_KEY)!, /"v":1/);
  assert.equal(loadOrCreateDeviceId(null), null);
  assert.equal(loadOrCreateDeviceId(blocked), null);
  s.m.set(DEVICE_KEY, 'junk');
  assert.notEqual(loadOrCreateDeviceId(s), id);
});

test('guest store: bad values mean no guest', () => {
  for (const raw of ['', 'nope', '{}', '{"v":2,"userId":"a"}', 'null']) assert.equal(parseGuest(raw), null, raw);
  assert.deepEqual(loadGuest(blocked), { userId: null, pendingUsername: null, unusable: false });
  assert.equal(saveGuest({ userId: 'u', pendingUsername: null, unusable: false }, blocked), false);
  assert.equal(parseGuest('{"v":1,"userId":"u","pendingUsername":"bad name"}')?.pendingUsername, null);
});

test('block list: kept on the device, undone, and safe with bad or blocked storage', () => {
  const s = memory();
  const list = new BlockList(s);
  assert.equal(list.has('usr-1'), false);
  list.set('usr-1', true);
  list.set('usr-2', true);
  assert.ok(new BlockList(s).has('usr-1'));
  list.set('usr-1', false);
  assert.equal(new BlockList(s).has('usr-1'), false);
  assert.ok(new BlockList(s).has('usr-2'));
  for (const raw of ['nope', '{}', '{"v":2,"ids":["a"]}', 'null', '{"v":1,"ids":"a"}']) assert.deepEqual(parseBlocked(raw), [], raw);
  assert.deepEqual(parseBlocked('{"v":1,"ids":["a",3,""]}'), ['a']);
  s.m.set(BLOCKED_KEY, 'junk');
  assert.equal(new BlockList(s).has('usr-2'), false);
  for (const storage of [null, blocked]) {
    const session = new BlockList(storage);
    session.set('usr-1', true);
    assert.ok(session.has('usr-1'), 'lasts for the session');
  }
});

test('run limits', () => {
  assert.ok(runFits({ worldType: 'Atlas', durationMilliseconds: 10_000 }));
  assert.equal(runFits({ worldType: 'Atlas', durationMilliseconds: 9_999 }), false);
  assert.equal(runFits({ worldType: 'Atlas', durationMilliseconds: 86_400_001 }), false);
  assert.equal(runFits({ worldType: 'Atlas', durationMilliseconds: 20_000, floor: 5 }), false);
  assert.ok(runFits({ worldType: 'Endless', durationMilliseconds: 1_000, floor: 20 }));
  assert.equal(runFits({ worldType: 'Endless', durationMilliseconds: 1_000, floor: 21 }), false, 'over 20 floors a second');
  assert.equal(runFits({ worldType: 'Endless', durationMilliseconds: 999, floor: 1 }), false);
  assert.equal(runFits({ worldType: 'Endless', durationMilliseconds: 60_000, floor: 0 }), false, 'floor 0');
  assert.equal(runFits({ worldType: 'Endless', durationMilliseconds: 60_000 }), false);
  assert.equal(runFits({ worldType: 'Endless', durationMilliseconds: 86_400_000, floor: 1_000_000 }), false);
});

test('makeRun: a new lowercase runId, no floor on an atlas run, null when it breaks the limits', () => {
  const atlas = makeRun('the-sprout-trail', 'Atlas', 12_345.6, undefined, 1000)!;
  assert.match(atlas.runId, UUID);
  assert.equal(atlas.durationMilliseconds, 12_345);
  assert.equal('floor' in atlas, false);
  assert.equal(makeRun('the-sprout-trail', 'Atlas', 12_345, 7, 1000)?.floor, undefined);
  assert.equal(makeRun('the-sprout-trail', 'Endless', 60_000, 7, 1000)?.floor, 7);
  assert.equal(makeRun('the-frost-peak', 'Endless', 60_000, 7, 1000)?.worldId, 'the-frost-peak');
  assert.equal(makeRun('the-sprout-trail', 'Endless', 60_000, 0, 1000), null);
  assert.equal(makeRun('the-sprout-trail', 'Endless', 0, 3, 1000), null);
  assert.equal(makeRun('the-sprout-trail', 'Atlas', 500, undefined, 1000), null);
});

const run = (id: string, at: number, floor = 5): QueuedRun => ({ runId: id, worldId: 'the-frost-peak', worldType: 'Endless', durationMilliseconds: 60_000, floor, completedAt: at });

test('queue: oldest first, saved, expired runs dropped, capped, junk ignored', () => {
  const s = memory();
  const q = new RunQueue(s);
  q.add(run('b', 2000));
  q.add(run('a', 1000));
  q.add(run('a', 1000));
  assert.deepEqual(new RunQueue(s).pending(3000).map((r) => r.runId), ['a', 'b']);
  q.remove('a');
  assert.deepEqual(q.pending(3000).map((r) => r.runId), ['b']);
  assert.deepEqual(q.pending(2000 + ONLINE.runs.keepMs), []);
  assert.equal(parseQueue(s.m.get(RUN_QUEUE_KEY)!)?.length, 0);
  for (let i = 0; i < ONLINE.runs.maxQueued + 5; i++) q.add(run(`r${i}`, i));
  assert.equal(q.pending(10).length, ONLINE.runs.maxQueued);
  for (const raw of ['nope', '{}', '{"v":9,"runs":[]}']) assert.equal(parseQueue(raw), null);
  assert.deepEqual(parseQueue('{"v":1,"runs":[3,{"runId":"x"}]}'), []);
});

test('queue: a stored run without a world is from the first world; one with a world keeps it', () => {
  const stored = '{"v":1,"runs":[{"runId":"old","worldType":"Endless","durationMilliseconds":60000,"floor":5,"completedAt":1000},{"runId":"new","worldId":"the-frost-peak","worldType":"Endless","durationMilliseconds":60000,"floor":5,"completedAt":2000}]}';
  assert.deepEqual(parseQueue(stored)?.map((r) => r.worldId), ['the-sprout-trail', 'the-frost-peak']);
  const s = memory();
  s.m.set(RUN_QUEUE_KEY, stored);
  assert.deepEqual(new RunQueue(s).pending(3000).map((r) => r.worldId), ['the-sprout-trail', 'the-frost-peak']);
});

test('queue: holds runs for the session when storage is blocked', () => {
  for (const storage of [null, blocked]) {
    const q = new RunQueue(storage);
    q.add(run('a', 1000));
    assert.deepEqual(q.pending(2000).map((r) => r.runId), ['a']);
    q.remove('a');
    assert.deepEqual(q.pending(2000), []);
  }
});

// A sync on a fake clock: timers run only when advanced.
function harness(api: Partial<SyncApi>, options: { country?: string | null; deviceId?: string | null } = {}) {
  const storage = memory();
  const queue = new RunQueue(storage);
  const clock = { now: 1_000_000 };
  let timers: { at: number; run: () => void }[] = [];
  const calls = { register: [] as string[], submit: [] as string[], recovery: [] as string[] };
  const fake: SyncApi = {
    register: async (d, name, c) => {
      calls.register.push(name);
      return api.register ? api.register(d, name, c) : ok({ userId: 'usr-1' });
    },
    createRecoveryCode: async (d, u) => {
      calls.recovery.push(u);
      return api.createRecoveryCode ? api.createRecoveryCode(d, u) : ok({ recoveryCode: 'K7P2-QX9M' });
    },
    submitRun: async (d, u, r) => {
      calls.submit.push(r.runId);
      return api.submitRun ? api.submitRun(d, u, r) : ok({});
    },
  };
  const sync = new OnlineSync({
    api: fake,
    queue,
    deviceId: options.deviceId === undefined ? 'device-123' : options.deviceId,
    country: () => (options.country === undefined ? 'SG' : options.country),
    storage,
    now: () => clock.now,
    random: () => 0,
    setTimer: (fn, ms) => {
      const timer = { at: clock.now + ms, run: fn };
      timers.push(timer);
      return timer;
    },
    clearTimer: (timer) => {
      timers = timers.filter((t) => t !== timer);
    },
  });
  const settle = async () => {
    for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
  };
  const advance = async (ms: number) => {
    clock.now += ms;
    const due = timers.filter((t) => t.at <= clock.now);
    timers = timers.filter((t) => t.at > clock.now);
    due.forEach((t) => t.run());
    await settle();
  };
  return { sync, storage, queue, calls, clock, settle, advance, timerCount: () => timers.length };
}

test('sync: registers once, keeps the id, then sends oldest first', async () => {
  const h = harness({});
  h.queue.add(run('b', 2000));
  h.queue.add(run('a', 1000));
  h.sync.kick();
  await h.settle();
  assert.equal(h.calls.register.length, 1);
  assert.equal(loadGuest(h.storage).userId, 'usr-1');
  assert.equal(loadGuest(h.storage).pendingUsername, null);
  assert.deepEqual(h.calls.submit, ['a']);
  await h.advance(ONLINE.retry.sendGapMs);
  assert.deepEqual(h.calls.submit, ['a', 'b']);
  assert.deepEqual(h.queue.pending(h.clock.now), []);
  h.sync.kick();
  await h.settle();
  assert.equal(h.calls.register.length, 1, 'never registers again');
});

test('sync: offline keeps the runs and the name, and retries with backoff at a limited rate', async () => {
  let online = false;
  const h = harness({ register: async () => (online ? ok({ userId: 'usr-1' }) : bad({ kind: 'temporary' })) });
  h.queue.add(run('a', 1000));
  h.sync.kick();
  await h.settle();
  assert.equal(h.calls.register.length, 1);
  assert.equal(h.sync.state, 'waiting');
  const name = loadGuest(h.storage).pendingUsername;
  assert.ok(name);
  for (let i = 0; i < 5; i++) h.sync.kick();
  await h.settle();
  assert.equal(h.calls.register.length, 1, 'kicks during a backoff send nothing');
  await h.advance(ONLINE.retry.baseMs);
  assert.equal(h.calls.register.length, 2);
  await h.advance(ONLINE.retry.baseMs);
  assert.equal(h.calls.register.length, 2, 'the second wait is longer');
  await h.advance(ONLINE.retry.baseMs);
  assert.equal(h.calls.register.length, 3);
  assert.ok(h.calls.register.every((n) => n === name), 'a retry asks for the same name');
  online = true;
  h.sync.online();
  await h.settle();
  assert.equal(loadGuest(h.storage).userId, 'usr-1');
  assert.deepEqual(h.calls.submit, ['a'], 'coming online skips the wait');
});

test('sync: a name the word filter refuses means a new name', async () => {
  let tries = 0;
  const h = harness({ register: async () => (++tries === 1 ? bad({ kind: 'invalid', message: 'no', code: 'USERNAME_NOT_ALLOWED' }) : ok({ userId: 'usr-2' })) });
  h.sync.kick();
  await h.settle();
  assert.equal(tries, 2);
  assert.equal(loadGuest(h.storage).userId, 'usr-2');
});

test('sync: a taken name means a new name', async () => {
  let tries = 0;
  const h = harness({ register: async () => (++tries === 1 ? bad({ kind: 'taken' }) : ok({ userId: 'usr-2' })) });
  h.sync.kick();
  await h.settle();
  assert.equal(h.calls.register.length, 2);
  assert.notEqual(h.calls.register[0], undefined);
  assert.equal(loadGuest(h.storage).userId, 'usr-2');
});

test('sync: no country still registers, blank', async () => {
  const sent: (string | null)[] = [];
  const h = harness({ register: async (_d, _n, c) => { sent.push(c); return ok({ userId: 'usr-1' }); } }, { country: null });
  h.sync.kick();
  await h.settle();
  assert.deepEqual(sent, [null]);
  assert.equal(loadGuest(h.storage).userId, 'usr-1');
});

test("sync: the API's user is the truth, and a run is sent under its own world", async () => {
  const worlds: string[] = [];
  const users: string[] = [];
  const h = harness({ register: async () => ok({ userId: 'usr-existing' }), submitRun: async (_d, u, r) => { users.push(u); worlds.push(r.worldId); return ok({}); } });
  h.queue.add(run('a', 1000));
  h.sync.kick();
  await h.settle();
  assert.equal(loadGuest(h.storage).userId, 'usr-existing');
  assert.equal(loadGuest(h.storage).pendingUsername, null);
  assert.deepEqual(users, ['usr-existing']);
  assert.deepEqual(worlds, ['the-frost-peak']);
});

test('sync: a 429 with no Retry-After uses the backoff', async () => {
  const h = harness({ submitRun: async () => bad({ kind: 'rateLimited', retryAfterMs: null }) });
  saveGuest({ userId: 'usr-1', pendingUsername: null, unusable: false }, h.storage);
  h.queue.add(run('a', 1000));
  h.sync.kick();
  await h.settle();
  await h.advance(ONLINE.retry.baseMs - 1);
  assert.equal(h.calls.submit.length, 1);
  await h.advance(1);
  assert.equal(h.calls.submit.length, 2);
});

test('sync: no saved device ID means no registering', async () => {
  const h = harness({}, { deviceId: null });
  h.sync.kick();
  await h.settle();
  assert.equal(h.sync.state, 'noStorage');
  assert.equal(h.calls.register.length, 0);
});

test('sync: a 200 with no body from registering is retried, not trusted', async () => {
  const h = harness({ register: async () => ok(null) });
  h.sync.kick();
  await h.settle();
  assert.equal(loadGuest(h.storage).userId, null);
  assert.equal(h.sync.state, 'waiting');
});

test('sync: a 400 drops that run and goes on; the API would refuse it for ever', async () => {
  const h = harness({ submitRun: async (_d, _u, r) => (r.runId === 'a' ? bad({ kind: 'invalid', message: null }) : ok({})) });
  h.queue.add(run('a', 1000));
  h.queue.add(run('b', 2000));
  h.sync.kick();
  await h.settle();
  await h.advance(ONLINE.retry.sendGapMs);
  assert.deepEqual(h.calls.submit, ['a', 'b']);
  assert.deepEqual(h.queue.pending(3000), []);
});

test('sync: a device mismatch marks the guest unusable and stops for good', async () => {
  const h = harness({ submitRun: async () => bad({ kind: 'mismatch' }) });
  saveGuest({ userId: 'usr-1', pendingUsername: null, unusable: false }, h.storage);
  h.queue.add(run('a', 1000));
  h.sync.kick();
  await h.settle();
  assert.equal(h.sync.state, 'unusable');
  assert.equal(loadGuest(h.storage).unusable, true);
  assert.equal(h.timerCount(), 0);
  h.sync.kick();
  await h.settle();
  assert.equal(h.calls.submit.length, 1, 'no retry');
  assert.match(h.storage.m.get(GUEST_KEY)!, /"unusable":true/);
});

test('sync: USER_NOT_FOUND on the stored guest starts again as a new guest, without its runs', async () => {
  const h = harness({ submitRun: async (_d, u) => (u === 'usr-old' ? bad({ kind: 'notFound', code: 'USER_NOT_FOUND' }) : ok({})), register: async () => ok({ userId: 'usr-new' }) });
  saveGuest({ userId: 'usr-old', pendingUsername: null, unusable: false }, h.storage);
  h.queue.add(run('a', 1000));
  h.sync.kick();
  await h.settle();
  assert.equal(loadGuest(h.storage).userId, 'usr-new');
  assert.equal(loadGuest(h.storage).unusable, false);
  assert.deepEqual(h.queue.pending(h.clock.now), []);
  assert.equal(h.calls.register.length, 1);
});

test('sync: a 404 that names no player is only tried again', async () => {
  const h = harness({ submitRun: async () => bad({ kind: 'notFound' }) });
  saveGuest({ userId: 'usr-1', pendingUsername: null, unusable: false }, h.storage);
  h.queue.add(run('a', 1000));
  h.sync.kick();
  await h.settle();
  assert.equal(loadGuest(h.storage).userId, 'usr-1');
  assert.equal(h.sync.state, 'waiting');
  assert.equal(h.queue.pending(h.clock.now).length, 1);
});

test('sync: DELETION_PENDING waits and keeps the same name; it never picks a new one', async () => {
  let pending = true;
  const h = harness({ register: async () => (pending ? bad({ kind: 'deletionPending' }) : ok({ userId: 'usr-new' })) });
  h.sync.kick();
  await h.settle();
  assert.equal(h.sync.deletionPending, true);
  assert.equal(h.sync.state, 'waiting');
  const name = loadGuest(h.storage).pendingUsername;
  assert.ok(name);
  await h.advance(ONLINE.retry.baseMs);
  assert.deepEqual(h.calls.register, [name, name]);
  pending = false;
  await h.advance(ONLINE.retry.baseMs * 2);
  assert.equal(loadGuest(h.storage).userId, 'usr-new');
  assert.equal(h.sync.deletionPending, false);
  assert.ok(h.calls.register.every((n) => n === name));
});

test('sync: starting over forgets the guest and the runs, drops a wait, and registers again', async () => {
  const h = harness({ submitRun: async () => bad({ kind: 'rateLimited', retryAfterMs: 600_000 }), register: async () => ok({ userId: 'usr-new' }) });
  saveGuest({ userId: 'usr-old', pendingUsername: null, unusable: false }, h.storage);
  h.queue.add(run('a', 1000));
  h.sync.kick();
  await h.settle();
  assert.equal(h.calls.submit.length, 1);
  h.sync.startOver();
  await h.settle();
  assert.equal(loadGuest(h.storage).userId, 'usr-new');
  assert.equal(h.storage.m.has(RUN_QUEUE_KEY), false, 'the queue key is removed');
  assert.equal(h.calls.submit.length, 1, "the old guest's run isn't sent");
  assert.equal(h.timerCount(), 0);
});

test('sync: an in-flight send for a guest already started over does not touch the new guest', async () => {
  let answer: (r: ApiResult<unknown>) => void = () => undefined;
  const h = harness({ submitRun: (_d, u) => (u === 'usr-old' ? new Promise((done) => (answer = done)) : Promise.resolve(ok({}))), register: async () => ok({ userId: 'usr-new' }) });
  saveGuest({ userId: 'usr-old', pendingUsername: null, unusable: false }, h.storage);
  h.queue.add(run('a', 1000));
  h.sync.kick();
  await h.settle();
  h.sync.startOver();
  answer(bad({ kind: 'notFound', code: 'USER_NOT_FOUND' }));
  await h.settle();
  assert.equal(loadGuest(h.storage).userId, 'usr-new');
  assert.equal(h.calls.register.length, 1);
});

test('forgetting the guest and the queue reaches the native copy, so a restart cannot bring them back', async () => {
  const proto = { setItem(this: { m: Map<string, string> }, k: string, v: string) { this.m.set(k, v); }, removeItem(this: { m: Map<string, string> }, k: string) { this.m.delete(k); } };
  const local = Object.assign(Object.create(proto) as Storage, { m: new Map<string, string>(), getItem(this: { m: Map<string, string> }, k: string) { return this.m.get(k) ?? null; } });
  const native = new Map<string, string>();
  mirrorSaves(proto as unknown as Storage, local, { keys: async () => [...native.keys()], get: async (k) => native.get(k) ?? null, set: async (k, v) => void native.set(k, v), remove: async (k) => void native.delete(k) });
  saveGuest({ userId: 'usr-old', pendingUsername: null, unusable: false }, local);
  const queue = new RunQueue(local);
  queue.add(run('a', 1000));
  assert.ok(native.has(GUEST_KEY) && native.has(RUN_QUEUE_KEY));
  clearGuest(local);
  queue.clear();
  await new Promise((r) => setImmediate(r));
  assert.equal(native.has(GUEST_KEY), false);
  assert.equal(native.has(RUN_QUEUE_KEY), false);
  assert.equal(loadGuest(local).userId, null);
  assert.deepEqual(queue.pending(2000), []);
});

test('sync: a 429 waits as the API asked, even when coming online', async () => {
  const h = harness({ submitRun: async () => bad({ kind: 'rateLimited', retryAfterMs: 120_000 }) });
  saveGuest({ userId: 'usr-1', pendingUsername: null, unusable: false }, h.storage);
  h.queue.add(run('a', 1000));
  h.sync.kick();
  await h.settle();
  h.sync.online();
  await h.settle();
  assert.equal(h.calls.submit.length, 1);
  await h.advance(119_000);
  assert.equal(h.calls.submit.length, 1);
  await h.advance(1_000);
  assert.equal(h.calls.submit.length, 2);
});

test('sync: an unexpected throw from the API only means trying again', async () => {
  const h = harness({
    register: async () => {
      throw new Error('boom');
    },
  });
  h.sync.kick();
  await h.settle();
  assert.equal(h.sync.state, 'waiting');
});

// Answers as the generated clients do: a body that isn't JSON throws a SyntaxError; an error
// with a body throws the parsed body alone; an unexpected one a SwaggerException-like error;
// a 200 or 204 the endpoint doesn't expect resolves null.
class FakeClient {
  private readonly http: Http;
  constructor(http: Http) {
    this.http = http;
  }
  async call(expected = 200): Promise<unknown> {
    const response = await this.http.fetch('https://api.test/x');
    const text = await response.text();
    const { status } = response;
    if (status === expected) return JSON.parse(text);
    if (status === 400 || status === 403 || status === 404 || status === 409 || status === 429) throw text === '' ? null : JSON.parse(text);
    if (status !== 200 && status !== 204) throw Object.assign(new Error('unexpected'), { status, isSwaggerException: true, result: null });
    return null;
  }
}
const response = (status: number, body: string, headers: Record<string, string> = {}) => new Response(status === 204 ? null : body, { status, headers });
const failureBody = (errorCode: string) => JSON.stringify({ isSuccess: false, message: 'no', result: { errorCode } });
const asFailure = async (status: number, body: string, headers?: Record<string, string>) => {
  const result = await callApi((http) => new FakeClient(http), async () => response(status, body, headers), (c) => c.call(), () => 0);
  assert.equal(result.ok, false);
  return (result as { failure: ApiFailure }).failure;
};

test('a message is counted as people see it: an emoji is one', () => {
  assert.equal(messageLength('  well done  '), 9);
  assert.equal(messageLength('🎉🎉'), 2);
  assert.equal(messageLength('👩‍🚀'), 1);
});

test('callApi: works out each failure, with or without the own body of the API', async () => {
  assert.deepEqual(await asFailure(400, failureBody('VALIDATION_FAILED')), { kind: 'invalid', message: 'no', code: 'VALIDATION_FAILED' });
  assert.equal(((await asFailure(400, failureBody('MESSAGE_CONTAINS_LINK'))) as { code?: string }).code, 'MESSAGE_CONTAINS_LINK');
  assert.equal((await asFailure(403, failureBody('DEVICE_MISMATCH'))).kind, 'mismatch');
  assert.equal((await asFailure(403, '{"message":"Forbidden"}')).kind, 'server', "the gateway's own 403");
  assert.deepEqual(await asFailure(403, failureBody('PASS_WRONG')), { kind: 'forbidden', code: 'PASS_WRONG' }, "a custom climb's 403 keeps its code");
  assert.deepEqual(await asFailure(404, failureBody('USER_NOT_FOUND')), { kind: 'notFound', code: 'USER_NOT_FOUND' });
  assert.deepEqual(await asFailure(404, '{"message":"Not Found"}'), { kind: 'notFound' }, "the gateway's own 404");
  assert.equal((await asFailure(409, failureBody('USERNAME_TAKEN'))).kind, 'taken');
  assert.equal((await asFailure(409, failureBody('DELETION_PENDING'))).kind, 'deletionPending', 'never a taken name');
  assert.equal((await asFailure(409, failureBody('TERMS_VERSION_MISMATCH'))).kind, 'termsOutdated');
  assert.equal((await asFailure(409, failureBody('NOTHING_TO_REPORT'))).kind, 'nothingToReport');
  assert.equal((await asFailure(409, failureBody('CONFLICT'))).kind, 'conflict');
  assert.deepEqual(await asFailure(409, failureBody('NAME_TAKEN')), { kind: 'conflict', code: 'NAME_TAKEN' }, 'a custom climb’s 409 keeps its code');
  assert.deepEqual(await asFailure(400, failureBody('TERMS_NOT_ACCEPTED')), { kind: 'invalid', message: 'no', code: 'TERMS_NOT_ACCEPTED' });
  assert.equal(((await asFailure(413, 'too big')) as { code?: string }).code, 'REQUEST_TOO_LARGE');
  assert.equal((await asFailure(500, 'oops')).kind, 'server');
  assert.equal((await asFailure(503, '')).kind, 'server');
  assert.deepEqual(await asFailure(429, failureBody('RATE_LIMITED'), { 'Retry-After': '30' }), { kind: 'rateLimited', retryAfterMs: 30_000 });
  assert.deepEqual(await asFailure(429, '{"message":"Too Many Requests"}'), { kind: 'rateLimited', retryAfterMs: null }, 'gateway 429: no result');
  assert.deepEqual(await asFailure(429, '<html>not json</html>'), { kind: 'rateLimited', retryAfterMs: null });
  assert.deepEqual(await asFailure(429, ''), { kind: 'rateLimited', retryAfterMs: null });
  const network = await callApi((http) => new FakeClient(http), async () => { throw new TypeError('offline'); }, (c) => c.call());
  assert.deepEqual(network, { ok: false, failure: { kind: 'temporary' } });
});

test('callApi: success passes the value through; an unexpected 200 gives null', async () => {
  assert.deepEqual(await callApi((http) => new FakeClient(http), async () => response(201, '{"a":1}'), (c) => c.call(201)), { ok: true, value: { a: 1 } });
  assert.deepEqual(await callApi((http) => new FakeClient(http), async () => response(200, '{}'), (c) => c.call(201)), { ok: true, value: null });
});

test('parseRetryAfter: seconds, a date, or nothing', () => {
  assert.equal(parseRetryAfter('30', 0), 30_000);
  assert.equal(parseRetryAfter('Thu, 01 Jan 1970 00:00:10 GMT', 4_000), 6_000);
  assert.equal(parseRetryAfter('soon', 0), null);
  assert.equal(parseRetryAfter(null, 0), null);
  assert.equal(parseRetryAfter('-1', 0), null);
});
