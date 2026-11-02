// Double-jump charges (owner, 2026-10-23): no pet has a free double jump; it is
// earned. Landing higher earns charges, and every `chargesPerJump` charges make one
// double jump, used with JUMP in midair. Pure rules, no Phaser, so they can be
// unit-tested (tests/abilities.test.ts).
//
// - A run starts with a configured number of charges (default 0).
// - A double jump (airborne only) spends `chargesPerJump` charges.
// - Momentum landing (owner, 2026-10-23, replacing the momentum-chain rule): a jump
//   from the ground that lands on a different platform whose top is higher (in the
//   world, not on the screen) earns the reward. The scene decides "different and
//   higher"; these rules only see the result (`rose`).
// - Anti-farming: a jump sequence in which a double jump was used earns nothing,
//   however well it lands. The flag clears at the next jump from the ground. And a height
//   pays once per run (owner, 2026-11-03: floor 0 to 1 and back farmed charges): see
//   HeightRecord; the scene includes it in `rose`.
// - Landings that didn't start with a jump from the ground (walking off an edge, a
//   mushroom launch's own landing after a fall) earn nothing.
// - Charges never go above the capacity (counted in double jumps); charges already
//   held above a lower capacity (a later tier) are kept, but nothing is added until
//   below it.

export interface DoubleJumpRules {
  capacity: number; // most double jumps a player can hold
  reward: number; // charges a qualifying landing earns
}

// What a landing did, for feedback: a charge was added, a charge completed a double
// jump, the reward was lost to the cap, or the sequence was disqualified.
export type ChargeAward = 'charge' | 'doubleJump' | 'capped' | 'spent' | null;

export class DoubleJumpCharges {
  charges: number;
  readonly chargesPerJump: number;
  // The current jump sequence: started by a jump from the ground, ended by a landing.
  private inSequence = false;
  private spentThisSequence = false;

  constructor(startCharges: number, chargesPerJump: number) {
    this.charges = Math.max(0, Math.floor(startCharges));
    this.chargesPerJump = Math.max(1, Math.floor(chargesPerJump));
  }

  // Double jumps ready to use.
  get jumps(): number {
    return Math.floor(this.charges / this.chargesPerJump);
  }

  // Charges towards the next double jump (0 … chargesPerJump − 1).
  get progress(): number {
    return this.charges % this.chargesPerJump;
  }

  get sequenceSpent(): boolean {
    return this.spentThisSequence;
  }

  // The most charges the given rules allow.
  maxCharges(rules: DoubleJumpRules): number {
    return Math.max(0, rules.capacity) * this.chargesPerJump;
  }

  canUse(airborne: boolean): boolean {
    return airborne && this.jumps > 0;
  }

  // Use one double jump. Returns false (and spends nothing) when grounded or not ready.
  use(airborne: boolean): boolean {
    if (!this.canUse(airborne)) return false;
    this.charges -= this.chargesPerJump;
    this.spentThisSequence = true;
    return true;
  }

  // Every jump from the ground starts a new sequence and clears the spent flag.
  groundJump(): void {
    this.inSequence = true;
    this.spentThisSequence = false;
  }

  // A landing; `rose` is whether it is on a different platform with a higher top than
  // the one the sequence jumped from.
  landing(rose: boolean, rules: DoubleJumpRules): ChargeAward {
    const counts = this.inSequence;
    this.inSequence = false;
    if (!counts || !rose) return null;
    if (this.spentThisSequence) return 'spent';
    const max = this.maxCharges(rules);
    if (this.charges >= max) return 'capped';
    const jumpsBefore = this.jumps;
    this.charges = Math.min(max, this.charges + Math.max(0, rules.reward));
    return this.jumps > jumpsBefore ? 'doubleJump' : 'charge';
  }

  // Add charges (the store's double jump), never above the capacity. Returns
  // how many were added.
  restore(amount: number, rules: DoubleJumpRules): number {
    const before = this.charges;
    this.charges = Math.max(this.charges, Math.min(this.maxCharges(rules), this.charges + Math.max(0, Math.floor(amount))));
    return this.charges - before;
  }
}

// The highest landing that has earned a reward this run. A reward needs a landing above it,
// so dropping back and jumping up again earns nothing until the pet passes it.
export class HeightRecord {
  private best: number | null = null;

  beats(height: number, minRise: number): boolean {
    return this.best === null || height >= this.best + minRise;
  }

  note(height: number): void {
    this.best = this.best === null ? height : Math.max(this.best, height);
  }
}
