// The floor combo (owner, 2026-10-23): continuous landings, each on a higher floor
// (platform number) than the one it left and higher than the combo's last floor. The
// combo's value is the floors climbed since it started (Icy Tower style: #12 → #15 →
// #19 is a combo of 7). After each qualifying landing the player has `windowMs` to land
// higher again; the clock runs on the ground and at `airRate` of its speed in the air
// (owner, 2026-10-30: "while midair, still reduce the combo timer"; 2026-10-31: 90%
// slower, RUN.combo.airRate), so a combo can also run out mid-air. The starting ground
// is floor 0. Landing on the same or a lower
// floor, on no floor (a trunk top), or standing too long ends it. Every `rewardEvery`
// floors within one combo earns a reward (owner, 2026-10-23: 1 treat per 50); a
// landing that passes several marks earns them all. A bounce off a wall-bounce trunk
// (owner, 2026-10-31: "make the wallbounce jump also adds to combo") adds `bounceFloors`
// (+1) to the combo, starting one from the floor left if none is going, and refills the
// window; the landing after it then counts as usual. Pure, no Phaser, so it can be
// unit-tested (tests/runRecords.test.ts).

// The mid-air turn boost for a combo of `floors` (owner, 2026-10-23): 0 with no combo;
// otherwise from `startMultiplier` rising evenly to `maxMultiplier` at `maxAtFloors`
// floors, and no higher.
export function comboTurnMultiplier(floors: number, cfg: { startMultiplier: number; maxMultiplier: number; maxAtFloors: number }): number {
  if (floors <= 0) return 0;
  const t = Math.min(1, floors / Math.max(1, cfg.maxAtFloors));
  return cfg.startMultiplier + (cfg.maxMultiplier - cfg.startMultiplier) * t;
}

// The combo aura's stage for a combo of `floors` (owner, 2026-10-23; presentation
// only): 'none' below `min`, then 'min', 'mid' and 'max' from each threshold. A
// combo only grows until it ends, so the stage only goes up during one.
export type ComboStage = 'none' | 'min' | 'mid' | 'max';
export function comboStage(floors: number, from: { min: number; mid: number; max: number }): ComboStage {
  if (floors >= from.max) return 'max';
  if (floors >= from.mid) return 'mid';
  if (floors >= from.min) return 'min';
  return 'none';
}

export type ComboEvent = { type: 'extend'; floors: number; rewards: number } | { type: 'end'; floors: number } | null;

export class FloorCombo {
  readonly windowMs: number;
  readonly rewardEvery: number;
  readonly airRate: number;
  // The run's best combo (floors).
  best = 0;
  private startFloor = 0;
  private lastFloor = 0;
  private spentMs = 0; // window used since the last qualifying landing
  private active = false;
  private rewarded = 0; // rewards already given in this combo
  private bonus = 0; // floors added by wall bounces in this combo

  constructor(windowMs: number, rewardEvery: number, airRate = 0) {
    this.windowMs = windowMs;
    this.rewardEvery = Math.max(1, Math.floor(rewardEvery));
    this.airRate = airRate;
  }

  // Floors climbed in the current combo (0 when none is going).
  get floors(): number {
    return this.active ? this.lastFloor - this.startFloor + this.bonus : 0;
  }

  get isActive(): boolean {
    return this.active;
  }

  // Share of the window left (1 = just landed, 0 = about to end).
  get windowLeft(): number {
    if (!this.active) return 0;
    return Math.max(0, Math.min(1, 1 - this.spentMs / this.windowMs));
  }

  // A landing on `floor` after leaving `from` (null: not a numbered floor).
  land(floor: number | null, from: number | null): ComboEvent {
    const higher = floor !== null && from !== null && floor > from && (!this.active || floor > this.lastFloor);
    if (!higher) return this.end();
    if (!this.active) this.begin(from!);
    this.lastFloor = floor!;
    return this.extended();
  }

  // A bounce off a wall-bounce trunk, in the air after leaving `from` (null: not a
  // numbered floor, which can't start a combo): +`floors` and a full window.
  bounce(from: number | null, floors: number): ComboEvent {
    if (!this.active) {
      if (from === null) return null;
      this.begin(from);
    }
    this.bonus += floors;
    return this.extended();
  }

  private begin(from: number): void {
    this.active = true;
    this.startFloor = from;
    this.lastFloor = from;
    this.rewarded = 0;
    this.bonus = 0;
  }

  // After a gain: the window refilled, the best and the rewards brought up to date.
  private extended(): ComboEvent {
    this.spentMs = 0;
    this.best = Math.max(this.best, this.floors);
    const marks = Math.floor(this.floors / this.rewardEvery);
    const rewards = marks - this.rewarded;
    this.rewarded = marks;
    return { type: 'extend', floors: this.floors, rewards };
  }

  // Each frame: time on the ground counts towards the window, time in the air at
  // `airRate`. Past the window, the combo ends (in the air too).
  update(dtMs: number, grounded: boolean): ComboEvent {
    if (!this.active) return null;
    this.spentMs += grounded ? dtMs : dtMs * this.airRate;
    return this.spentMs > this.windowMs ? this.end() : null;
  }

  end(): ComboEvent {
    if (!this.active) return null;
    const floors = this.floors;
    this.active = false;
    return { type: 'end', floors };
  }
}
