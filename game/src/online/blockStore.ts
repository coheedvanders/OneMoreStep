import { defaultStorage, type KeyValueStorage } from './guestStore.ts';

// Players blocked on this device only (owner, 2026-11-04): no API. Saved like the other stores:
// a versioned JSON value, validated on read; with storage blocked it lasts for the session.

export const BLOCKED_KEY = 'one-more-step:blocked';
const VERSION = 1;

export function parseBlocked(raw: string | null): string[] {
  if (raw === null) return [];
  try {
    const value = JSON.parse(raw) as { v?: unknown; ids?: unknown } | null;
    if (value?.v !== VERSION || !Array.isArray(value.ids)) return [];
    return value.ids.filter((id): id is string => typeof id === 'string' && id !== '');
  } catch {
    return [];
  }
}

export class BlockList {
  private readonly ids: Set<string>;
  private readonly storage: KeyValueStorage | null;

  constructor(storage: KeyValueStorage | null = defaultStorage()) {
    this.storage = storage;
    let raw: string | null = null;
    try {
      raw = storage?.getItem(BLOCKED_KEY) ?? null;
    } catch {
      // Blocked storage: an empty list for the session.
    }
    this.ids = new Set(parseBlocked(raw));
  }

  has(userId: string): boolean {
    return this.ids.has(userId);
  }

  set(userId: string, blocked: boolean): void {
    if (blocked) this.ids.add(userId);
    else this.ids.delete(userId);
    try {
      this.storage?.setItem(BLOCKED_KEY, JSON.stringify({ v: VERSION, ids: [...this.ids] }));
    } catch {
      // The session's list still holds it.
    }
  }
}
