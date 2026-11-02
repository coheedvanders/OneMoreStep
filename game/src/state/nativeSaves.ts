import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { mirrorSaves, restoreSaves, type NativeStore } from './savesMirror';

// The packaged app's saves in native storage (savesMirror.ts); a browser has none and skips
// all of this. Play never waits long or fails on it: past the limit the game starts with what
// localStorage has, and the copying still finishes behind it.
const RESTORE_LIMIT_MS = 2000;

const phone: NativeStore = {
  keys: async () => (await Preferences.keys()).keys,
  get: async (key) => (await Preferences.get({ key })).value,
  set: (key, value) => Preferences.set({ key, value }),
  remove: (key) => Preferences.remove({ key }),
};

export async function prepareSaves(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const local = window.localStorage;
    mirrorSaves(Storage.prototype, local, phone);
    const limit = new Promise<void>((done) => setTimeout(done, RESTORE_LIMIT_MS));
    await Promise.race([restoreSaves(local, phone).catch(() => undefined), limit]);
  } catch {
    // Blocked storage: the stores fall back on their own.
  }
}
