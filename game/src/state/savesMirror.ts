// The game's saves on the phone itself (owner, 2026-11-03): localStorage can be wiped by the
// system, so the packaged app keeps a copy of every `one-more-step:` key in native storage.
// The stores keep using localStorage as they are; this restores what's missing before the
// game starts and copies each later write. Pure, no Capacitor (tests/savesMirror.test.ts);
// nativeSaves.ts connects it to the phone.

export const SAVE_PREFIX = 'one-more-step:';

export interface NativeStore {
  keys(): Promise<string[]>;
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}

export type LocalSaves = Pick<Storage, 'getItem' | 'setItem' | 'key' | 'length'>;

// A key missing here comes back from native. A key in both keeps this copy: it's written
// first, so native can only be behind it. Then native gets everything it lacks or has older,
// which is also how saves made before this existed move across.
export async function restoreSaves(local: LocalSaves, native: NativeStore): Promise<void> {
  for (const key of await native.keys()) {
    if (!key.startsWith(SAVE_PREFIX) || local.getItem(key) !== null) continue;
    const value = await native.get(key);
    if (value !== null) local.setItem(key, value);
  }
  for (let i = 0; i < local.length; i++) {
    const key = local.key(i);
    if (!key?.startsWith(SAVE_PREFIX)) continue;
    const value = local.getItem(key);
    if (value !== null) await native.set(key, value);
  }
}

// Every later write to `local` is copied to native too. A failed copy never reaches the game.
export function mirrorSaves(proto: Pick<Storage, 'setItem' | 'removeItem'>, local: object, native: NativeStore): void {
  const { setItem, removeItem } = proto;
  proto.setItem = function (this: Storage, key: string, value: string): void {
    setItem.call(this, key, value);
    if (this === local && key.startsWith(SAVE_PREFIX)) native.set(key, value).catch(() => undefined);
  };
  proto.removeItem = function (this: Storage, key: string): void {
    removeItem.call(this, key);
    if (this === local && key.startsWith(SAVE_PREFIX)) native.remove(key).catch(() => undefined);
  };
}
