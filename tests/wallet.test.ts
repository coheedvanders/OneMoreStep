// Unit tests for the treat wallet on the device (owner, 2026-11-12): the event queue, and the
// sync's import, sending and taking the server's balance.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_WALLET_EVENTS, parseWallet, pendingNet, WALLET_KEY, WalletQueue, type WalletEvent } from '../game/src/online/walletQueue.ts';
import { OnlineSync, type ServerWallet } from '../game/src/online/onlineSync.ts';
import { RunQueue } from '../game/src/online/runQueue.ts';
import { saveGuest } from '../game/src/online/guestStore.ts';
import type { ApiResult } from '../game/src/online/apiCall.ts';

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m };
};

test('a climb opens, updates and closes; only closed events are ready', () => {
  const q = new WalletQueue(memory());
  q.openClimb('c1', 1000);
  q.updateClimb('c1', { earned: 12.7, spent: 15, floor: 40 });
  assert.deepEqual(q.ready(), []);
  assert.equal(pendingNet(q.state().events), -3, 'an open climb still counts as waiting');
  q.closeClimb('c1');
  q.updateClimb('c1', { earned: 99, spent: 0, floor: 99 });
  assert.deepEqual(q.ready(), [{ eventId: 'c1', kind: 'climb', earned: 12, spent: 15, floor: 40, at: 1000, open: false }], 'a closed climb no longer changes');
});

test('a custom climb’s event says so, kept through a save, and an official one never does', () => {
  const s = memory();
  const q = new WalletQueue(s);
  q.openClimb('c1', 1000, true);
  q.openClimb('c2', 1001);
  q.closeClimb('c1');
  q.closeClimb('c2');
  const ready = new WalletQueue(s).ready();
  assert.equal(ready[0].custom, true);
  assert.equal('custom' in ready[1], false);
  assert.equal(parseWallet(JSON.stringify({ v: 1, importedFor: null, events: [{ ...ready[0], custom: 'yes' }] }))?.events.length, 0, 'a bad flag is dropped');
});

test('a new session closes what the last one left open; gifts are closed at once', () => {
  const s = memory();
  new WalletQueue(s).openClimb('c1', 2000);
  const q = new WalletQueue(s);
  q.addGift('g1', 1000);
  q.closeAllOpen();
  assert.deepEqual(q.ready().map((e) => e.eventId), ['g1', 'c1']);
  q.remove(['g1']);
  assert.deepEqual(q.ready().map((e) => e.eventId), ['c1']);
});

test('the saved queue keeps good events and drops bad ones; it never grows without end', () => {
  const good: WalletEvent = { eventId: 'a', kind: 'climb', earned: 1, spent: 0, floor: 1, at: 1, open: false };
  const raw = JSON.stringify({ v: 1, importedFor: 'usr-1', events: [good, { ...good, eventId: 'b', kind: 'shop' }, { ...good, eventId: 'c', earned: -1 }, { ...good, eventId: '' }] });
  assert.deepEqual(parseWallet(raw), { importedFor: 'usr-1', events: [good] });
  for (const bad of [null, '', 'nope', '{"v":2,"events":[]}']) assert.equal(parseWallet(bad), null);
  const q = new WalletQueue(memory());
  for (let i = 0; i < MAX_WALLET_EVENTS + 5; i++) q.addGift(`g${i}`, i);
  assert.equal(q.state().events.length, MAX_WALLET_EVENTS);
  assert.equal(q.ready()[0].eventId, 'g5');
});

test('blocked storage keeps the session copy and never throws', () => {
  const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); }, removeItem: () => { throw new Error('blocked'); } };
  const q = new WalletQueue(broken);
  q.addGift('g1', 1);
  assert.equal(q.ready().length, 1);
  q.clear();
  assert.equal(q.ready().length, 0);
});

type Calls = { imports: number[]; sent: string[][]; gets: number };

function setup(server: { balance: number; failImport?: boolean; failEvents?: 'temporary' | 'invalid' }) {
  const storage = memory();
  saveGuest({ userId: 'usr-1', pendingUsername: null, unusable: false }, storage);
  const wallet = new WalletQueue(storage);
  let device = 0;
  const calls: Calls = { imports: [], sent: [], gets: 0 };
  const answer = (): ApiResult<ServerWallet | null> => ({ ok: true, value: { balance: server.balance } });
  const sync = new OnlineSync({
    api: {
      register: async () => ({ ok: true, value: { userId: 'usr-1' } }),
      submitRun: async () => ({ ok: true, value: {} }),
      createRecoveryCode: async () => ({ ok: true, value: { recoveryCode: 'K7P2-QX9M' } }),
      getWallet: async () => {
        calls.gets++;
        return answer();
      },
      importWallet: async (_d, _u, balance) => {
        calls.imports.push(balance);
        if (server.failImport) return { ok: false, failure: { kind: 'temporary' } };
        server.balance += balance;
        return answer();
      },
      sendWalletEvents: async (_d, _u, events) => {
        calls.sent.push(events.map((e) => e.eventId));
        if (server.failEvents) return { ok: false, failure: server.failEvents === 'invalid' ? { kind: 'invalid', message: null } : { kind: 'temporary' } };
        server.balance += pendingNet(events);
        return answer();
      },
    },
    queue: new RunQueue(storage),
    wallet,
    treats: { get: () => device, set: (n) => void (device = n) },
    deviceId: 'device-123',
    country: () => null,
    storage,
    random: () => 0,
    setTimer: () => null,
    clearTimer: () => {},
  });
  const settle = async () => {
    for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r));
  };
  return { sync, wallet, storage, calls, settle, device: { get: () => device, set: (n: number) => void (device = n) } };
}

test('sync: imports the balance minus what waiting events add, then sends them and takes the server balance', async () => {
  const t = setup({ balance: 0 });
  t.device.set(130);
  t.wallet.openClimb('c1', 1);
  t.wallet.updateClimb('c1', { earned: 30, spent: 0, floor: 10 });
  t.wallet.closeClimb('c1');
  t.sync.kick();
  await t.settle();
  assert.deepEqual(t.calls.imports, [100]);
  assert.deepEqual(t.calls.sent, [['c1']]);
  assert.equal(t.device.get(), 130);
  assert.equal(t.wallet.state().importedFor, 'usr-1');
  t.sync.kick();
  await t.settle();
  assert.deepEqual(t.calls.imports, [100], 'imported once per guest');
});

test('sync: an edited save is corrected once nothing is waiting', async () => {
  const t = setup({ balance: 50 });
  t.wallet.setImportedFor('usr-1');
  t.device.set(99_999);
  t.sync.kick();
  await t.settle();
  assert.equal(t.calls.gets, 1);
  assert.equal(t.device.get(), 50);
});

test('sync: an open climb holds back the correction and is not sent', async () => {
  const t = setup({ balance: 50 });
  t.wallet.setImportedFor('usr-1');
  t.wallet.openClimb('c1', 1);
  t.device.set(70);
  t.sync.kick();
  await t.settle();
  assert.deepEqual(t.calls.sent, []);
  assert.equal(t.calls.gets, 0);
  assert.equal(t.device.get(), 70);
});

test('sync: a failing import or send changes nothing on the device', async () => {
  const noImport = setup({ balance: 0, failImport: true });
  noImport.device.set(40);
  noImport.wallet.addGift('g1', 1);
  noImport.sync.kick();
  await noImport.settle();
  assert.deepEqual(noImport.calls.sent, [], 'nothing is sent before the import');
  assert.equal(noImport.device.get(), 40);

  const offline = setup({ balance: 10, failEvents: 'temporary' });
  offline.wallet.setImportedFor('usr-1');
  offline.wallet.addGift('g1', 1);
  offline.device.set(20);
  offline.sync.kick();
  await offline.settle();
  assert.equal(offline.wallet.ready().length, 1, 'kept for later');
  assert.equal(offline.device.get(), 20);
});

test('sync: events the API refuses outright are dropped, not retried for ever', async () => {
  const t = setup({ balance: 10, failEvents: 'invalid' });
  t.wallet.setImportedFor('usr-1');
  t.wallet.addGift('g1', 1);
  t.sync.kick();
  await t.settle();
  assert.equal(t.wallet.ready().length, 0);
  assert.equal(t.device.get(), 10, 'then the server balance is taken');
});

test('sync: starting over forgets the wallet queue', async () => {
  const t = setup({ balance: 0 });
  t.wallet.addGift('g1', 1);
  t.sync.startOver();
  assert.equal(t.storage.m.has(WALLET_KEY), false);
});
