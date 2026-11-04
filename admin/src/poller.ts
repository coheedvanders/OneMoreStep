import type { AdminFailure } from './failures.ts';

export interface PollerTimers {
  set(run: () => void, ms: number): unknown;
  clear(id: unknown): void;
}

// Asks for the summary while the app is open. A 401 stops it, so a wrong key doesn't use up
// the failed-attempt limit; a 429 waits as long as it was told to.
export class Poller {
  private readonly check: () => Promise<AdminFailure | null>;
  private readonly intervalMs: number;
  private readonly rateLimitWaitMs: number;
  private readonly timers: PollerTimers;
  private timer: unknown = null;
  // Each start or stop makes an answer still on its way out of date.
  private run = 0;
  running = false;

  constructor(check: () => Promise<AdminFailure | null>, intervalMs: number, rateLimitWaitMs: number, timers: PollerTimers) {
    this.check = check;
    this.intervalMs = intervalMs;
    this.rateLimitWaitMs = rateLimitWaitMs;
    this.timers = timers;
  }

  start(): void {
    this.stop();
    this.running = true;
    void this.tick(this.run);
  }

  stop(): void {
    this.run += 1;
    this.running = false;
    if (this.timer !== null) this.timers.clear(this.timer);
    this.timer = null;
  }

  private async tick(run: number): Promise<void> {
    const failure = await this.check();
    if (run !== this.run) return;
    if (failure?.kind === 'unauthorized') {
      this.stop();
      return;
    }
    const wait = failure?.kind === 'rateLimited' ? (failure.retryAfterMs ?? this.rateLimitWaitMs) : Math.max(this.intervalMs, failure?.retryAfterMs ?? 0);
    this.timer = this.timers.set(() => void this.tick(run), wait);
  }
}
