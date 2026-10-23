// The floor combo (owner, 2026-10-23): continuous landings, each on a higher floor
// (platform number) than the one it left and higher than the combo's last floor. The
// combo's value is the floors climbed since it started (Icy Tower style: #12 → #15 →
// #19 is a combo of 7). After each qualifying landing the player has `windowMs` on the
// ground to take off again; the clock stops in the air, so the combo lives until the
// next landing. The starting ground is floor 0. Landing on the same or a lower
// floor, on no floor (a trunk top), or standing too long ends it. Pure, no Phaser, so
// it can be unit-tested (tests/runRecords.test.ts).

export type ComboEvent = { type: 'extend'; floors: number } | { type: 'end'; floors: number } | null;

export class FloorCombo {
  readonly windowMs: number;
  // The run's best combo (floors).
  best = 0;
  private startFloor = 0;
  private lastFloor = 0;
  private groundMs = 0; // time on the ground since the last qualifying landing
  private active = false;

  constructor(windowMs: number) {
    this.windowMs = windowMs;
  }

  // Floors climbed in the current combo (0 when none is going).
  get floors(): number {
    return this.active ? this.lastFloor - this.startFloor : 0;
  }

  get isActive(): boolean {
    return this.active;
  }

  // Share of the window left (1 = just landed, 0 = about to end); frozen in the air.
  get windowLeft(): number {
    if (!this.active) return 0;
    return Math.max(0, Math.min(1, 1 - this.groundMs / this.windowMs));
  }

  // A landing on `floor` after leaving `from` (null: not a numbered floor).
  land(floor: number | null, from: number | null): ComboEvent {
    const higher = floor !== null && from !== null && floor > from && (!this.active || floor > this.lastFloor);
    if (!higher) return this.end();
    if (!this.active) {
      this.active = true;
      this.startFloor = from!;
    }
    this.lastFloor = floor!;
    this.groundMs = 0;
    this.best = Math.max(this.best, this.floors);
    return { type: 'extend', floors: this.floors };
  }

  // Each frame: time on the ground counts towards the window; in the air the clock
  // stops and the next landing decides. Past the window, the combo ends.
  update(dtMs: number, grounded: boolean): ComboEvent {
    if (!this.active || !grounded) return null;
    this.groundMs += dtMs;
    return this.groundMs > this.windowMs ? this.end() : null;
  }

  end(): ComboEvent {
    if (!this.active) return null;
    const floors = this.floors;
    this.active = false;
    return { type: 'end', floors };
  }
}
