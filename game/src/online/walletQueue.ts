// The treat wallet's events on this device (owner, 2026-11-12): one per real climb (treats
// collected and spent at stores, the highest floor) and one per daily gift or share reward, waiting to be sent
// to the server's wallet. A climb's event is written when it starts and updated as it goes, so a
// climb cut short (the app closed) still arrives next time; it is "open" until the climb ends or
// the next session starts, and only closed events are sent. Saved like the run queue: one
// namespaced key, a versioned JSON value, validated on read; kept in memory when storage is
// blocked. `importedFor` is the guest whose wallet already has this device's balance from before
// the wallet. No game imports, so it can be unit-tested (tests/wallet.test.ts).

export const WALLET_KEY = 'one-more-step:wallet';
const VERSION = 1;
// The API's limits on one event.
const MAX_TREATS = 1_000_000;
const MAX_FLOOR = 999_999;
// Waiting events beyond this are dropped oldest first, so the queue can't grow without end.
export const MAX_WALLET_EVENTS = 500;

export type WalletEventKind = 'climb' | 'gift' | 'share';

export interface WalletEvent {
  eventId: string;
  kind: WalletEventKind;
  earned: number;
  spent: number;
  floor: number;
  at: number; // ms since the epoch
  open: boolean;
  // A custom climb's event: the server caps its earnings lower (owner, 2026-11-13).
  custom?: boolean;
}

export interface WalletState {
  importedFor: string | null;
  events: WalletEvent[];
}

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function defaultStorage(): KeyValueStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

const count = (n: unknown, max: number): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= max;
const clamp = (n: number, max: number) => Math.min(max, Math.max(0, Math.floor(n)));

function isEvent(value: unknown): value is WalletEvent {
  if (typeof value !== 'object' || value === null) return false;
  const e = value as Record<string, unknown>;
  return typeof e.eventId === 'string' && e.eventId.length > 0 && (e.kind === 'climb' || e.kind === 'gift' || e.kind === 'share') && count(e.earned, MAX_TREATS) && count(e.spent, MAX_TREATS) && count(e.floor, MAX_FLOOR) && typeof e.at === 'number' && Number.isFinite(e.at) && typeof e.open === 'boolean' && (e.custom === undefined || typeof e.custom === 'boolean');
}

export function parseWallet(raw: string | null): WalletState | null {
  if (raw === null) return null;
  try {
    const value = JSON.parse(raw) as { v?: unknown; importedFor?: unknown; events?: unknown } | null;
    if (value?.v !== VERSION || !Array.isArray(value.events)) return null;
    return { importedFor: typeof value.importedFor === 'string' && value.importedFor ? value.importedFor : null, events: value.events.filter(isEvent) };
  } catch {
    return null;
  }
}

// The net change waiting events make to the balance: what the device counts that the server doesn't yet.
export const pendingNet = (events: WalletEvent[]) => events.reduce((sum, e) => sum + (e.kind === 'climb' ? e.earned - e.spent : 0), 0);

export class WalletQueue {
  private session: WalletState = { importedFor: null, events: [] };
  private readonly storage: KeyValueStorage | null;

  constructor(storage: KeyValueStorage | null = defaultStorage()) {
    this.storage = storage;
  }

  // Read fresh each time: another tab may have changed it.
  state(): WalletState {
    try {
      if (this.storage) return parseWallet(this.storage.getItem(WALLET_KEY)) ?? this.session;
    } catch {
      // Blocked: the session's copy.
    }
    return this.session;
  }

  private write(state: WalletState): void {
    const events = state.events.slice(-MAX_WALLET_EVENTS);
    this.session = { importedFor: state.importedFor, events };
    try {
      this.storage?.setItem(WALLET_KEY, JSON.stringify({ v: VERSION, ...this.session }));
    } catch {
      // The session's copy still holds them.
    }
  }

  private change(apply: (s: WalletState) => WalletState): void {
    this.write(apply(this.state()));
  }

  // A climb starts: its event exists from now on, open.
  openClimb(eventId: string, at: number, custom = false): void {
    this.change((s) => ({ ...s, events: [...s.events.filter((e) => e.eventId !== eventId), { eventId, kind: 'climb', earned: 0, spent: 0, floor: 0, at, open: true, ...(custom ? { custom: true } : {}) }] }));
  }

  // The climb's counts so far (totals, not additions).
  updateClimb(eventId: string, counts: { earned: number; spent: number; floor: number }): void {
    this.change((s) => ({
      ...s,
      events: s.events.map((e) => (e.eventId === eventId && e.open ? { ...e, earned: clamp(counts.earned, MAX_TREATS), spent: clamp(counts.spent, MAX_TREATS), floor: clamp(counts.floor, MAX_FLOOR) } : e)),
    }));
  }

  closeClimb(eventId: string): void {
    this.change((s) => ({ ...s, events: s.events.map((e) => (e.eventId === eventId ? { ...e, open: false } : e)) }));
  }

  // A new session: climbs left open by the last one ended with it.
  closeAllOpen(): void {
    if (this.state().events.some((e) => e.open)) this.change((s) => ({ ...s, events: s.events.map((e) => ({ ...e, open: false })) }));
  }

  addGift(eventId: string, at: number): void {
    this.addReward(eventId, 'gift', at);
  }

  // The daily reward for sharing the game (owner, 2026-12-11).
  addShare(eventId: string, at: number): void {
    this.addReward(eventId, 'share', at);
  }

  private addReward(eventId: string, kind: 'gift' | 'share', at: number): void {
    this.change((s) => ({ ...s, events: [...s.events, { eventId, kind, earned: 0, spent: 0, floor: 0, at, open: false }] }));
  }

  // Closed events, oldest first, ready to send.
  ready(): WalletEvent[] {
    return this.state().events.filter((e) => !e.open).sort((a, b) => a.at - b.at);
  }

  remove(eventIds: string[]): void {
    const gone = new Set(eventIds);
    this.change((s) => ({ ...s, events: s.events.filter((e) => !gone.has(e.eventId)) }));
  }

  setImportedFor(userId: string | null): void {
    this.change((s) => ({ ...s, importedFor: userId }));
  }

  // Forgets everything, here and in the Android app's native copy (state/savesMirror.ts).
  clear(): void {
    this.session = { importedFor: null, events: [] };
    try {
      this.storage?.removeItem(WALLET_KEY);
    } catch {
      // Blocked: the session's copy was all there was.
    }
  }
}
