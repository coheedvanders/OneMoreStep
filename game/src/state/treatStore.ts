// The player's treat balance (owner, 2026-10-22): the total collected over every run,
// world, and pet, saved locally like the selected pet: one namespaced key, a versioned
// JSON value, validated on read. Missing, invalid, or inaccessible storage means a
// balance of 0 for loading and never crashes. No imports, so it can be unit-tested
// (tests/treatStore.test.ts). Saved on every pickup, not only at the end of a run.

export const TREATS_KEY = 'one-more-step:treats';
const VERSION = 1;
// Anything above this is treated as corrupt.
const MAX_TREATS = 1_000_000_000;

export function parseTreats(raw: string | null): number | null {
  if (raw === null) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return null;
    const { v, total } = value as { v?: unknown; total?: unknown };
    if (v !== VERSION || typeof total !== 'number' || !Number.isInteger(total)) return null;
    return total >= 0 && total <= MAX_TREATS ? total : null;
  } catch {
    return null;
  }
}

export function serializeTreats(total: number): string {
  return JSON.stringify({ v: VERSION, total: Math.floor(total) });
}

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStorage(): KeyValueStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadTreats(storage: KeyValueStorage | null = defaultStorage()): number {
  try {
    return parseTreats(storage?.getItem(TREATS_KEY) ?? null) ?? 0;
  } catch {
    return 0;
  }
}

// Save a new total. Returns false if it could not be saved (the game carries on).
export function saveTreats(total: number, storage: KeyValueStorage | null = defaultStorage()): boolean {
  if (!storage || !Number.isInteger(total) || total < 0 || total > MAX_TREATS) return false;
  try {
    storage.setItem(TREATS_KEY, serializeTreats(total));
    return true;
  } catch {
    return false;
  }
}

// The balance for this session: loaded once, then kept in memory as well, so pickups
// still count for the session if storage is blocked.
let balance: number | null = null;

export function treatBalance(): number {
  balance ??= loadTreats();
  return balance;
}

// Add collected treats to the balance and save it straight away.
export function addTreats(count: number): number {
  balance = treatBalance() + Math.max(0, Math.floor(count));
  saveTreats(balance);
  return balance;
}

// Spend treats at the store and save the new balance straight away. Returns the new
// balance, or null (spending nothing) if the balance is too small.
// The server wallet's balance, once nothing is waiting to send (custom climbs' Phase 1): it corrects
// this device's copy, including an edited save. Returns false if it could not be saved.
export function setTreatBalance(total: number): boolean {
  if (!Number.isInteger(total) || total < 0 || total > MAX_TREATS) return false;
  balance = total;
  return saveTreats(total);
}

export function spendTreats(count: number): number | null {
  const cost = Math.max(0, Math.floor(count));
  if (cost > treatBalance()) return null;
  balance = treatBalance() - cost;
  saveTreats(balance);
  return balance;
}
