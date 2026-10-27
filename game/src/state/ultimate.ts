// The ultimate (owner, 2026-10-25; it was fast play): a meter every pet charges the same
// way, from 0 to its max (75): a combo landing that skips (gains +2 floors or more; owner,
// 2026-10-27, it was every combo landing +2) adds 1, a landing that skips +5 floors or
// more adds 10 instead, and the store sells 25. Full, it is ready; the ultimate button
// starts it. It lasts 5 s, during which every tap fires the pet's own ultimate (Choco's
// wind dash, Boba's rocket boost: pets/<id>/ultimate.ts). Then the pet is exhausted for
// 3 s: jumps and movement are 25% weaker. Pure, no Phaser (tests/ultimate.test.ts); the
// values are ULTIMATE in abilityConfig.ts.

export interface UltimateRules {
  max: number; // charge to fill
  perComboLanding: number; // a combo landing that gained fewer floors than skipFrom
  skipFrom: number; // floors a landing must gain to count as a skip
  perSkip: number; // a skip's charge (instead of perComboLanding)
  bigSkipFrom: number; // floors a landing must gain to count as a big skip
  perBigSkip: number; // a big skip's charge (instead of perSkip)
  activeMs: number;
  exhaustedMs: number;
  exhaustedMove: number; // run speed while exhausted, as a share
  exhaustedJump: number; // jump height while exhausted, as a share
}

export type UltimatePhase = 'charging' | 'ready' | 'active' | 'exhausted';

// How many floors a dash or a boost aims up: 1 + the index picked by `weights` (the odds
// of +1, +2, …; their count is the most it can skip), for a roll in [0, 1).
export function pickSkip(weights: readonly number[], roll: number): number {
  const total = weights.reduce((sum, w) => sum + Math.max(0, w), 0);
  if (total <= 0) return 1;
  let at = roll * total;
  for (let i = 0; i < weights.length; i++) {
    at -= Math.max(0, weights[i]);
    if (at < 0) return i + 1;
  }
  return weights.length;
}

export class UltimateMeter {
  phase: UltimatePhase = 'charging';
  charge = 0;
  private left = 0;
  private readonly rules: UltimateRules;

  constructor(rules: UltimateRules) {
    this.rules = rules;
  }

  // What a combo landing that gained `floors` adds (0 for none).
  chargeFor(floors: number): number {
    if (floors <= 0) return 0;
    if (floors >= this.rules.bigSkipFrom) return this.rules.perBigSkip;
    return floors >= this.rules.skipFrom ? this.rules.perSkip : this.rules.perComboLanding;
  }

  // A combo landing that gained `floors`, only while charging. Returns true when this
  // made it ready.
  landing(floors: number): boolean {
    return this.add(this.chargeFor(floors));
  }

  // Charge still to fill, only while charging (what the store can sell now).
  get room(): number {
    return this.phase === 'charging' ? this.rules.max - this.charge : 0;
  }

  // Charge from a landing, the store or a test helper, only while charging, never past
  // the max. Returns true when this made it ready.
  add(n: number): boolean {
    if (this.phase !== 'charging' || n <= 0) return false;
    this.charge = Math.min(this.rules.max, this.charge + n);
    if (this.charge < this.rules.max) return false;
    this.phase = 'ready';
    return true;
  }

  // The ultimate button: starts it when it is ready.
  start(): boolean {
    if (this.phase !== 'ready') return false;
    this.phase = 'active';
    this.charge = 0;
    this.left = this.rules.activeMs;
    return true;
  }

  get active(): boolean {
    return this.phase === 'active';
  }

  get exhausted(): boolean {
    return this.phase === 'exhausted';
  }

  // Run time passing (it pauses with the run). Returns the change it brought, if any.
  update(dtMs: number): 'exhausted' | 'recovered' | null {
    if (this.phase !== 'active' && this.phase !== 'exhausted') return null;
    this.left -= dtMs;
    if (this.left > 0) return null;
    if (this.phase === 'active') {
      this.phase = 'exhausted';
      this.left = this.rules.exhaustedMs;
      return 'exhausted';
    }
    this.phase = 'charging';
    return 'recovered';
  }

  // For the meter: the charge as a share while charging (1 when ready), the time left
  // while active or exhausted.
  get fraction(): number {
    if (this.phase === 'charging') return this.charge / this.rules.max;
    if (this.phase === 'ready') return 1;
    const total = this.phase === 'active' ? this.rules.activeMs : this.rules.exhaustedMs;
    return Math.max(0, this.left / total);
  }

  get moveScale(): number {
    return this.exhausted ? this.rules.exhaustedMove : 1;
  }

  get jumpScale(): number {
    return this.exhausted ? this.rules.exhaustedJump : 1;
  }
}
