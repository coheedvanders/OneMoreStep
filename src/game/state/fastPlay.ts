// Fast play (owner, 2026-10-24): combo landings that skip +5 floors or more charge it;
// three charges make it ready. Started, it lasts 5 s, during which every tap carries
// the pet straight onto the next platform (each world shows it its own way; The Sprout
// Trail: the pet becomes a gust of wind). Then the pet is exhausted for 3 s: jumps and
// movement are 25% weaker. Pure, no Phaser (tests/fastPlay.test.ts); the values are
// FAST_PLAY in abilityConfig.ts.

export interface FastPlayRules {
  chargeFrom: number; // floors a combo landing must gain to charge it
  chargesToFill: number;
  activeMs: number;
  exhaustedMs: number;
  exhaustedMove: number; // run speed while exhausted, as a share
  exhaustedJump: number; // jump height while exhausted, as a share
}

export type FastPlayPhase = 'charging' | 'ready' | 'active' | 'exhausted';

export class FastPlay {
  phase: FastPlayPhase = 'charging';
  charges = 0;
  private left = 0;
  private readonly rules: FastPlayRules;

  constructor(rules: FastPlayRules) {
    this.rules = rules;
  }

  // A combo landing that gained `floors`: a charge if it skipped enough, only while
  // charging. Returns true when this made it ready.
  landing(floors: number): boolean {
    if (floors < this.rules.chargeFrom) return false;
    return this.addCharges(1);
  }

  // Charges still to fill, only while charging (what the store can sell now).
  get room(): number {
    return this.phase === 'charging' ? this.rules.chargesToFill - this.charges : 0;
  }

  // Charges from a skip or the store (owner, 2026-10-24: 25 treats a charge), only while
  // charging. Returns true when this made it ready.
  addCharges(n: number): boolean {
    if (this.phase !== 'charging' || n <= 0) return false;
    this.charges = Math.min(this.rules.chargesToFill, this.charges + n);
    if (this.charges < this.rules.chargesToFill) return false;
    this.phase = 'ready';
    return true;
  }

  // The lightning button: starts fast play when it is ready.
  start(): boolean {
    if (this.phase !== 'ready') return false;
    this.phase = 'active';
    this.charges = 0;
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

  // For the meter: the charges filled while charging (1 when ready), the time left while
  // active or exhausted.
  get fraction(): number {
    if (this.phase === 'charging') return this.charges / this.rules.chargesToFill;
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
