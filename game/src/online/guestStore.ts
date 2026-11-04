import { isDeviceId, isUsername, newUuid } from './identity.ts';

// This device's guest, saved locally like the selected pet: namespaced keys, versioned JSON
// values, validated on read. The device ID is permanent. When storage is blocked it can't
// be, so loadOrCreateDeviceId gives null and the game doesn't register (a new guest on
// every load otherwise) and simply plays offline.

export const DEVICE_KEY = 'one-more-step:device';
export const GUEST_KEY = 'one-more-step:guest';
const VERSION = 1;

export interface StoredGuest {
  // Set once registered. Registering again would make a second user (checked on dev).
  userId: string | null;
  // The name being registered: kept so a retry after a lost response asks for the same one.
  pendingUsername: string | null;
  // The API said 403 DEVICE_MISMATCH for this guest: nothing is sent any more (owner, 2026-11-02).
  unusable: boolean;
}

const EMPTY: StoredGuest = { userId: null, pendingUsername: null, unusable: false };

export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function defaultStorage(): KeyValueStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function parseDevice(raw: string | null): string | null {
  if (raw === null) return null;
  try {
    const value = JSON.parse(raw) as { v?: unknown; id?: unknown } | null;
    return value?.v === VERSION && isDeviceId(value.id) ? value.id : null;
  } catch {
    return null;
  }
}

export function loadOrCreateDeviceId(storage: KeyValueStorage | null = defaultStorage()): string | null {
  if (!storage) return null;
  try {
    const stored = parseDevice(storage.getItem(DEVICE_KEY));
    if (stored) return stored;
    const id = newUuid();
    storage.setItem(DEVICE_KEY, JSON.stringify({ v: VERSION, id }));
    return parseDevice(storage.getItem(DEVICE_KEY));
  } catch {
    return null;
  }
}

export function parseGuest(raw: string | null): StoredGuest | null {
  if (raw === null) return null;
  try {
    const value = JSON.parse(raw) as { v?: unknown; userId?: unknown; pendingUsername?: unknown; unusable?: unknown } | null;
    if (value?.v !== VERSION) return null;
    return {
      userId: typeof value.userId === 'string' && value.userId ? value.userId : null,
      pendingUsername: isUsername(value.pendingUsername) ? value.pendingUsername : null,
      unusable: value.unusable === true,
    };
  } catch {
    return null;
  }
}

export function loadGuest(storage: KeyValueStorage | null = defaultStorage()): StoredGuest {
  try {
    return parseGuest(storage?.getItem(GUEST_KEY) ?? null) ?? { ...EMPTY };
  } catch {
    return { ...EMPTY };
  }
}

export function saveGuest(guest: StoredGuest, storage: KeyValueStorage | null = defaultStorage()): boolean {
  if (!storage) return false;
  try {
    storage.setItem(GUEST_KEY, JSON.stringify({ v: VERSION, ...guest }));
    return true;
  } catch {
    return false;
  }
}

// Forgets the guest, here and in the Android app's native copy: the packaged app's mirror
// (state/savesMirror.ts) passes a removeItem on. The device ID stays: it's permanent.
export function clearGuest(storage: KeyValueStorage | null = defaultStorage()): void {
  try {
    storage?.removeItem(GUEST_KEY);
  } catch {
    // Blocked storage has no guest to forget.
  }
}
