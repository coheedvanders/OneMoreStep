// Unit tests for the recovery code on the device (owner, 2026-11-12): reading typed codes, the
// copy kept per guest, and the sync asking for a code once a session.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clearRecoveryCode, isRecoveryCode, loadRecoveryCode, normalizeRecoveryCode, parseRecovery, RECOVERY_KEY, saveRecoveryCode } from '../game/src/online/recoveryStore.ts';
import { OnlineSync } from '../game/src/online/onlineSync.ts';
import { RunQueue } from '../game/src/online/runQueue.ts';
import { GUEST_KEY } from '../game/src/online/guestStore.ts';
import type { ApiResult } from '../game/src/online/apiCall.ts';

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m };
};

test('typed codes are read as the API reads them', () => {
  assert.equal(normalizeRecoveryCode(' k7p2 qx9m '), 'K7P2-QX9M');
  assert.equal(normalizeRecoveryCode('K7P2-QX9M'), 'K7P2-QX9M');
  assert.equal(normalizeRecoveryCode('k7p2qx9m'), 'K7P2-QX9M');
  for (const bad of ['', 'K7P2-QX9', 'K7P2-QX9MM', 'K7P2-QX90', 'O0O0-I1L1', '<b>-</b>']) assert.equal(normalizeRecoveryCode(bad), null, bad);
  assert.equal(isRecoveryCode('K7P2-QX9M'), true);
  assert.equal(isRecoveryCode('k7p2-qx9m'), false);
});

test('the copy belongs to one guest and survives a bad value', () => {
  const s = memory();
  assert.equal(loadRecoveryCode('usr-1', s), null);
  assert.equal(saveRecoveryCode('usr-1', 'K7P2-QX9M', s), true);
  assert.equal(loadRecoveryCode('usr-1', s), 'K7P2-QX9M');
  assert.equal(loadRecoveryCode('usr-2', s), null, "another guest's code is never shown");
  assert.equal(loadRecoveryCode(null, s), null);
  assert.equal(saveRecoveryCode('usr-1', 'not a code', s), false);
  for (const raw of ['nope', '{}', '{"v":2,"userId":"usr-1","code":"K7P2-QX9M"}', '{"v":1,"userId":"","code":"K7P2-QX9M"}', '{"v":1,"userId":"usr-1","code":"k7p2-qx9m"}']) assert.equal(parseRecovery(raw), null, raw);
  clearRecoveryCode(s);
  assert.equal(s.m.has(RECOVERY_KEY), false);
});

test('blocked storage never throws', () => {
  const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); }, removeItem: () => { throw new Error('blocked'); } };
  assert.equal(saveRecoveryCode('usr-1', 'K7P2-QX9M', broken), false);
  assert.equal(loadRecoveryCode('usr-1', broken), null);
  clearRecoveryCode(broken);
  assert.equal(saveRecoveryCode('usr-1', 'K7P2-QX9M', null), false);
});

function sync(createRecoveryCode: () => Promise<ApiResult<{ recoveryCode?: string } | null>>) {
  const storage = memory();
  const asked: string[] = [];
  const s = new OnlineSync({
    api: {
      register: async () => ({ ok: true, value: { userId: 'usr-1' } }),
      submitRun: async () => ({ ok: true, value: {} }),
      createRecoveryCode: async (_d, u) => {
        asked.push(u);
        return createRecoveryCode();
      },
    },
    queue: new RunQueue(storage),
    deviceId: 'device-123',
    country: () => null,
    storage,
    random: () => 0,
    setTimer: () => null,
    clearTimer: () => {},
  });
  const settle = async () => {
    for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
  };
  return { s, storage, asked, settle };
}

test('sync: a new guest gets a code, kept, and asked for only once', async () => {
  const { s, storage, asked, settle } = sync(async () => ({ ok: true, value: { recoveryCode: 'K7P2-QX9M' } }));
  s.kick();
  await settle();
  assert.deepEqual(asked, ['usr-1']);
  assert.equal(loadRecoveryCode('usr-1', storage), 'K7P2-QX9M');
  s.kick();
  await settle();
  assert.deepEqual(asked, ['usr-1'], 'a device with a copy asks no more');
});

test('sync: a failure is asked again only next session, and runs still go', async () => {
  const { s, storage, asked, settle } = sync(async () => ({ ok: false, failure: { kind: 'temporary' } }));
  s.kick();
  await settle();
  s.kick();
  await settle();
  assert.deepEqual(asked, ['usr-1']);
  assert.equal(loadRecoveryCode('usr-1', storage), null);
  assert.ok(storage.m.get(GUEST_KEY)?.includes('usr-1'));
});

test('sync: starting over forgets the code with the guest', async () => {
  const { s, storage, settle } = sync(async () => ({ ok: true, value: { recoveryCode: 'K7P2-QX9M' } }));
  s.kick();
  await settle();
  assert.ok(storage.m.has(RECOVERY_KEY));
  s.startOver();
  assert.equal(storage.m.has(RECOVERY_KEY), false);
});
