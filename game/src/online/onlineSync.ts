import { ONLINE } from '../config/apiConfig.ts';
import type { ApiFailure, ApiResult } from './apiCall.ts';
import { clearGuest, loadGuest, saveGuest, type KeyValueStorage } from './guestStore.ts';
import { newUsername } from './identity.ts';
import type { QueuedRun, RunQueue } from './runQueue.ts';
import { clearRecoveryCode, isRecoveryCode, loadRecoveryCode, saveRecoveryCode } from './recoveryStore.ts';
import { pendingNet, type WalletEvent, type WalletQueue } from './walletQueue.ts';

// The API takes at most this many wallet events at once.
const WALLET_BATCH = 25;

// The background work: registers the guest, then sends the queued runs, one at a time and
// oldest first. It never touches the game: kick() returns at once, nothing waits on it, and
// any failure only means trying again later, at a limited rate.

// What the sync needs from the API (online.ts wraps the generated clients; tests fake it).
export interface SyncApi {
  register(deviceId: string, username: string, countryCode: string | null): Promise<ApiResult<{ userId?: string } | null>>;
  submitRun(deviceId: string, userId: string, run: QueuedRun): Promise<ApiResult<unknown>>;
  createRecoveryCode(deviceId: string, userId: string): Promise<ApiResult<{ recoveryCode?: string } | null>>;
  // The treat wallet (owner, 2026-11-12). Optional, so a sync without a wallet works as before.
  getWallet?(deviceId: string, userId: string): Promise<ApiResult<ServerWallet | null>>;
  importWallet?(deviceId: string, userId: string, balance: number): Promise<ApiResult<ServerWallet | null>>;
  sendWalletEvents?(deviceId: string, userId: string, events: WalletEvent[]): Promise<ApiResult<ServerWallet | null>>;
}

export interface ServerWallet {
  balance?: number;
}

// The device's treat balance, as the wallet sync sees it (state/treatStore.ts in the game).
export interface DeviceTreats {
  get(): number;
  set(balance: number): void;
}

export interface SyncDeps {
  api: SyncApi;
  queue: RunQueue;
  wallet?: WalletQueue;
  treats?: DeviceTreats;
  deviceId: string | null;
  country: () => string | null;
  storage?: KeyValueStorage | null;
  // False pauses the sync: nothing is asked of the API (the limited play mode, owner, 2026-12-12).
  // Queued runs and wallet events stay on the device and go once it is true again.
  allowed?: () => boolean;
  now?: () => number;
  random?: () => number;
  setTimer?: (run: () => void, ms: number) => unknown;
  clearTimer?: (timer: unknown) => void;
}

export type SyncState = 'idle' | 'working' | 'waiting' | 'noStorage' | 'invalid' | 'unusable';

export class OnlineSync {
  private readonly deps: SyncDeps;
  private readonly now: () => number;
  private readonly random: () => number;
  private readonly setTimer: (run: () => void, ms: number) => unknown;
  private readonly clearTimer: (timer: unknown) => void;
  private running = false;
  private again = false;
  private failures = 0;
  private notBefore = 0;
  private hardWait = false; // the API asked for this wait (429): not shortened by coming online
  private timer: unknown = null;
  state: SyncState = 'idle';
  // Registering was told this device's old guest is still being deleted (for the panels).
  deletionPending = false;
  // The guest a recovery code was last asked for this session, so a failing API isn't asked on every kick.
  private recoveryAskedFor: string | null = null;
  // The guest whose server balance this device already took this session (with nothing waiting to send).
  private walletCheckedFor: string | null = null;

  constructor(deps: SyncDeps) {
    this.deps = deps;
    this.now = deps.now ?? Date.now;
    this.random = deps.random ?? Math.random;
    this.setTimer = deps.setTimer ?? ((run, ms) => setTimeout(run, ms));
    this.clearTimer = deps.clearTimer ?? ((timer) => clearTimeout(timer as number));
  }

  private get storage(): KeyValueStorage | null | undefined {
    return this.deps.storage;
  }

  // The network came back: don't sit out a backoff (a 429's wait still holds).
  online(): void {
    if (!this.hardWait) this.notBefore = 0;
    this.kick();
  }

  // The server's balance changed by something other than this device's events (entering a
  // custom climb): read it again on the next run, once nothing is waiting.
  refreshWallet(): void {
    this.walletCheckedFor = null;
    this.kick();
  }

  kick(): void {
    if (this.deps.allowed && !this.deps.allowed()) return;
    if (this.running) {
      this.again = true;
      return;
    }
    const wait = this.notBefore - this.now();
    if (wait > 0) {
      this.schedule(wait);
      return;
    }
    this.hardWait = false;
    this.running = true;
    this.state = 'working';
    void this.work()
      .catch(() => this.backoff(null))
      .finally(() => {
        this.running = false;
        if (this.state === 'working') this.state = 'idle';
        if (this.again) {
          this.again = false;
          this.kick();
        }
      });
  }

  private schedule(ms: number): void {
    if (this.timer !== null) this.clearTimer(this.timer);
    this.state = 'waiting';
    this.timer = this.setTimer(() => {
      this.timer = null;
      this.kick();
    }, ms);
  }

  // Wait before trying again: as the API asked, else longer after each failure in a row.
  private backoff(retryAfterMs: number | null): void {
    const { baseMs, maxMs, jitter } = ONLINE.retry;
    this.failures++;
    const wait = Math.min(maxMs, baseMs * 2 ** (this.failures - 1));
    const ms = retryAfterMs ?? wait * (1 + jitter * this.random());
    this.hardWait = retryAfterMs !== null;
    this.notBefore = this.now() + ms;
    this.again = false;
    this.schedule(ms);
  }

  private retryLater(failure: ApiFailure | null): void {
    this.backoff(failure?.kind === 'rateLimited' ? failure.retryAfterMs : null);
  }

  // This device starts as a new guest: delete my data, or the API no longer has the stored
  // guest (owner, 2026-11-04). Its waiting runs go with it. Nothing the old guest was backing
  // off for still applies, and a kick while this is running comes back round to register.
  startOver(): void {
    clearGuest(this.storage);
    this.deps.queue.clear();
    clearRecoveryCode(this.storage);
    this.recoveryAskedFor = null;
    this.deps.wallet?.clear();
    this.walletCheckedFor = null;
    this.failures = 0;
    this.notBefore = 0;
    this.hardWait = false;
    if (this.timer !== null) this.clearTimer(this.timer);
    this.timer = null;
    this.kick();
  }

  private markUnusable(): void {
    saveGuest({ ...loadGuest(this.storage), unusable: true }, this.storage);
    this.state = 'unusable';
  }

  private async work(): Promise<void> {
    const userId = await this.ensureGuest();
    if (!userId) return;
    await this.ensureRecoveryCode(userId);
    await this.syncWallet(userId);
    const { deviceId, queue, api } = this.deps;
    let first = true;
    for (;;) {
      const run = queue.pending(this.now())[0];
      if (!run) return;
      if (!first) await new Promise<void>((done) => this.setTimer(done, ONLINE.retry.sendGapMs));
      first = false;
      if (loadGuest(this.storage).userId !== userId) return void (this.again = true); // started over meanwhile
      const result = await api.submitRun(deviceId!, userId, run);
      if (result.ok) {
        if (result.value === null) return this.retryLater(null);
        this.failures = 0;
        queue.remove(run.runId);
        continue;
      }
      const { failure } = result;
      if (failure.kind === 'invalid') queue.remove(run.runId);
      else if (failure.kind === 'mismatch') return this.markUnusable();
      else if (failure.kind === 'notFound' && failure.code === 'USER_NOT_FOUND') {
        if (loadGuest(this.storage).userId === userId) this.startOver();
        else this.again = true;
        return;
      } else return this.retryLater(failure);
    }
  }

  // The treat wallet (owner, 2026-11-12): import this device's balance once per guest (without
  // what waiting events will add), send closed events oldest first, and once nothing at all is
  // waiting (no open climb either), take the server's balance as this device's. A failure leaves
  // everything for the next kick and never holds up runs; the device's balance is only replaced
  // by an answer the server just gave.
  private async syncWallet(userId: string): Promise<void> {
    const { wallet, treats, api } = this.deps;
    const deviceId = this.deps.deviceId!;
    if (!wallet || !treats || !api.importWallet || !api.sendWalletEvents || !api.getWallet) return;
    const sameGuest = () => loadGuest(this.storage).userId === userId;
    let server: ServerWallet | null = null;
    if (wallet.state().importedFor !== userId) {
      const balance = Math.max(0, treats.get() - pendingNet(wallet.state().events));
      const result = await api.importWallet(deviceId, userId, balance);
      if (!result.ok || !result.value || !sameGuest()) return;
      wallet.setImportedFor(userId);
      server = result.value;
    }
    for (;;) {
      const batch = wallet.ready().slice(0, WALLET_BATCH);
      if (batch.length === 0) break;
      const result = await api.sendWalletEvents(deviceId, userId, batch);
      if (!sameGuest()) return;
      // A 400 means these events can never be accepted (the run queue drops such runs too).
      if (!result.ok && result.failure.kind !== 'invalid') return;
      wallet.remove(batch.map((e) => e.eventId));
      server = result.ok ? result.value : null;
    }
    if (wallet.state().events.length > 0) return;
    if (!server && this.walletCheckedFor !== userId) {
      const result = await api.getWallet(deviceId, userId);
      if (result.ok && sameGuest()) server = result.value;
    }
    if (server && typeof server.balance === 'number' && wallet.state().events.length === 0) {
      this.walletCheckedFor = userId;
      treats.set(server.balance);
    }
  }

  // Every player gets a recovery code (owner, 2026-11-12): asked for once a session when this
  // device has no copy for this guest. A failure only means asking again next session; runs
  // still go out either way.
  private async ensureRecoveryCode(userId: string): Promise<void> {
    if (this.recoveryAskedFor === userId || loadRecoveryCode(userId, this.storage)) return;
    this.recoveryAskedFor = userId;
    const result = await this.deps.api.createRecoveryCode(this.deps.deviceId!, userId);
    const code = result.ok ? result.value?.recoveryCode : undefined;
    if (isRecoveryCode(code) && loadGuest(this.storage).userId === userId) saveRecoveryCode(userId, code, this.storage);
  }

  // The user id, registering once if there is none yet. Null: not now.
  private async ensureGuest(): Promise<string | null> {
    const { deviceId, api } = this.deps;
    if (!deviceId) {
      this.state = 'noStorage';
      return null;
    }
    for (let attempt = 0; attempt < ONLINE.username.attempts; attempt++) {
      // Read fresh: another tab may have registered meanwhile (registering twice is safe too).
      const guest = loadGuest(this.storage);
      if (guest.unusable) {
        this.state = 'unusable';
        return null;
      }
      if (guest.userId) return guest.userId;
      const country = this.deps.country();
      const username = guest.pendingUsername ?? newUsername(this.random);
      saveGuest({ ...guest, pendingUsername: username }, this.storage);
      const result = await api.register(deviceId, username, country);
      this.deletionPending = !result.ok && result.failure.kind === 'deletionPending';
      if (result.ok) {
        // The API's answer is the truth: a device already registered gets its existing guest
        // back, whatever name and country were sent.
        const userId = result.value?.userId;
        if (!userId) break;
        saveGuest({ userId, pendingUsername: null, unusable: false }, this.storage);
        this.failures = 0;
        return userId;
      }
      const { failure } = result;
      if (failure.kind === 'taken' || (failure.kind === 'invalid' && failure.code === 'USERNAME_NOT_ALLOWED')) {
        // Another device has the name, or the API's word filter refused the generated one.
        saveGuest({ ...loadGuest(this.storage), pendingUsername: null }, this.storage);
        continue;
      }
      if (failure.kind === 'invalid') {
        this.state = 'invalid';
        return null;
      }
      this.retryLater(failure);
      return null;
    }
    this.retryLater(null);
    return null;
  }
}
