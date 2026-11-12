import { defaultStorage, type KeyValueStorage } from './guestStore.ts';

// This device's copy of the player's recovery code (owner, 2026-11-12). The API keeps only a
// keyed hash, so this copy is what Profile shows. It belongs to one guest: a copy for another
// user id (a guest that was replaced or deleted) is never shown. Saved like the guest: one
// namespaced key, a versioned JSON value, validated on read; the Android app's native copy
// covers it (state/savesMirror.ts). Missing or blocked storage means none here, and the game
// asks the API for a new one.

export const RECOVERY_KEY = 'one-more-step:recovery';
const VERSION = 1;
// The API's codes: 8 characters with no 0, O, 1, I or L, shown as two groups of 4.
const CODE = /^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/;

export interface StoredRecovery {
  userId: string;
  code: string;
}

export const isRecoveryCode = (code: unknown): code is string => typeof code === 'string' && CODE.test(code);

// A typed code read the way the API reads it (case, spaces and hyphens ignored), in its shown
// form; null when it can't be a code.
export function normalizeRecoveryCode(typed: string): string | null {
  const plain = typed.replace(/[\s-]/g, '').toUpperCase();
  const code = `${plain.slice(0, 4)}-${plain.slice(4)}`;
  return plain.length === 8 && isRecoveryCode(code) ? code : null;
}

export function parseRecovery(raw: string | null): StoredRecovery | null {
  if (raw === null) return null;
  try {
    const value = JSON.parse(raw) as { v?: unknown; userId?: unknown; code?: unknown } | null;
    if (value?.v !== VERSION || typeof value.userId !== 'string' || !value.userId || !isRecoveryCode(value.code)) return null;
    return { userId: value.userId, code: value.code };
  } catch {
    return null;
  }
}

// The code for this guest, or null.
export function loadRecoveryCode(userId: string | null, storage: KeyValueStorage | null = defaultStorage()): string | null {
  if (!userId) return null;
  try {
    const stored = parseRecovery(storage?.getItem(RECOVERY_KEY) ?? null);
    return stored?.userId === userId ? stored.code : null;
  } catch {
    return null;
  }
}

export function saveRecoveryCode(userId: string, code: string, storage: KeyValueStorage | null = defaultStorage()): boolean {
  if (!storage || !isRecoveryCode(code)) return false;
  try {
    storage.setItem(RECOVERY_KEY, JSON.stringify({ v: VERSION, userId, code }));
    return true;
  } catch {
    return false;
  }
}

// Forgets the copy, here and in the Android app's native copy.
export function clearRecoveryCode(storage: KeyValueStorage | null = defaultStorage()): void {
  try {
    storage?.removeItem(RECOVERY_KEY);
  } catch {
    // Blocked: nothing was kept.
  }
}
