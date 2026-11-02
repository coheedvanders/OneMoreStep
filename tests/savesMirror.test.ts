// Unit tests for the packaged app's saves in native storage (owner, 2026-11-03).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mirrorSaves, restoreSaves, type LocalSaves, type NativeStore } from '../game/src/state/savesMirror.ts';

class FakeLocal implements LocalSaves {
  map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  key(i: number): string | null {
    return [...this.map.keys()][i] ?? null;
  }
  getItem(k: string): string | null {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string): void {
    this.map.set(k, v);
  }
  removeItem(k: string): void {
    this.map.delete(k);
  }
}

function fakeNative(start: Record<string, string> = {}, fail = false): NativeStore & { map: Map<string, string> } {
  const map = new Map(Object.entries(start));
  const check = (): void => {
    if (fail) throw new Error('native failed');
  };
  return {
    map,
    keys: async () => (check(), [...map.keys()]),
    get: async (k) => (check(), map.get(k) ?? null),
    set: async (k, v) => (check(), void map.set(k, v)),
    remove: async (k) => (check(), void map.delete(k)),
  };
}

const DEVICE = 'one-more-step:device';
const GUEST = 'one-more-step:guest';

test('a wiped localStorage gets every save back from native, the profile included', async () => {
  const local = new FakeLocal();
  await restoreSaves(local, fakeNative({ [DEVICE]: 'd1', [GUEST]: 'g1', 'one-more-step:treats': 't1' }));
  assert.equal(local.getItem(DEVICE), 'd1');
  assert.equal(local.getItem(GUEST), 'g1');
  assert.equal(local.getItem('one-more-step:treats'), 't1');
});

test('saves made before native storage existed move across, unchanged', async () => {
  const local = new FakeLocal();
  local.setItem(DEVICE, 'existing');
  const native = fakeNative();
  await restoreSaves(local, native);
  assert.equal(native.map.get(DEVICE), 'existing');
  assert.equal(local.getItem(DEVICE), 'existing');
});

test('when both have a save, localStorage wins, and native catches up', async () => {
  const local = new FakeLocal();
  local.setItem('one-more-step:treats', 'newer');
  const native = fakeNative({ 'one-more-step:treats': 'older' });
  await restoreSaves(local, native);
  assert.equal(local.getItem('one-more-step:treats'), 'newer');
  assert.equal(native.map.get('one-more-step:treats'), 'newer');
});

test('only the game\'s own keys are touched', async () => {
  const local = new FakeLocal();
  local.setItem('someone-else', 'x');
  const native = fakeNative({ 'other-plugin': 'y' });
  await restoreSaves(local, native);
  assert.equal(native.map.has('someone-else'), false);
  assert.equal(local.getItem('other-plugin'), null);
});

test('later writes and removals are copied; other storages and keys are not', async () => {
  const local = new FakeLocal();
  const other = new FakeLocal();
  const native = fakeNative();
  // The mirror wraps the prototype, as it does Storage.prototype in the app.
  const proto = FakeLocal.prototype as unknown as Pick<Storage, 'setItem' | 'removeItem'>;
  const { setItem, removeItem } = proto;
  try {
    mirrorSaves(proto, local, native);
    local.setItem(GUEST, 'g2');
    local.setItem('someone-else', 'x');
    other.setItem(DEVICE, 'not-this-one');
    await Promise.resolve();
    assert.equal(local.getItem(GUEST), 'g2');
    assert.equal(native.map.get(GUEST), 'g2');
    assert.equal(native.map.has('someone-else'), false);
    assert.equal(native.map.has(DEVICE), false);
    local.removeItem(GUEST);
    await Promise.resolve();
    assert.equal(native.map.has(GUEST), false);
  } finally {
    proto.setItem = setItem;
    proto.removeItem = removeItem;
  }
});

test('a failing native store never reaches the game: the write still lands in localStorage', async () => {
  const local = new FakeLocal();
  const native = fakeNative({}, true);
  const proto = FakeLocal.prototype as unknown as Pick<Storage, 'setItem' | 'removeItem'>;
  const { setItem, removeItem } = proto;
  try {
    mirrorSaves(proto, local, native);
    local.setItem(GUEST, 'g3');
    assert.equal(local.getItem(GUEST), 'g3');
    await new Promise((done) => setTimeout(done, 0));
  } finally {
    proto.setItem = setItem;
    proto.removeItem = removeItem;
  }
  await assert.rejects(restoreSaves(local, native), 'the caller (prepareSaves) catches this');
});
