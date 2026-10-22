// Double-jump charges (owner, 2026-10-23): no pet has a free double jump; it is
// earned. Momentum chains earn charges, and every `chargesPerJump` charges make one
// double jump, used with JUMP in midair. Pure rules, no Phaser, so they can be
// unit-tested (tests/abilities.test.ts).
//
// - A run starts with a configured number of charges (default 0).
// - A double jump (airborne only) spends `chargesPerJump` charges.
// - A jump sequence is a momentum chain: it starts with any ground jump that doesn't
//   continue a chain (chain 0) and goes on while momentum jumps are chained.
// - A sequence earns its reward once, when its second momentum jump in a row lands
//   (the landing of a jump with chain ≥ 1).
// - Anti-farming: a sequence in which a double jump was used earns nothing, however
//   well it lands. The flag clears only when the next sequence starts.
// - Charges never go above the capacity (counted in double jumps); charges already
//   held above a lower capacity (a later tier) are kept, but nothing is added until
//   below it.

export interface DoubleJumpRules {
  capacity: number; // most double jumps a player can hold
  reward: number; // charges a qualifying chain earns
}

// What a landing did, for feedback: a charge was added, a charge completed a double
// jump, the reward was lost to the cap, or the sequence was disqualified.
export type ChargeAward = 'charge' | 'doubleJump' | 'capped' | 'spent' | null;

export class DoubleJumpCharges {
  charges: number;
  readonly chargesPerJump: number;
  // Whether the current sequence has used a double jump, or already earned its reward.
  private spentThisSequence = false;
  private awardedThisSequence = false;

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

  // Every jump from the ground. One that doesn't continue a momentum chain starts a
  // new, independent sequence.
  groundJump(chain: number): void {
    if (chain > 0) return;
    this.spentThisSequence = false;
    this.awardedThisSequence = false;
  }

  // A landing. `momentum` is whether the air time began with a momentum jump, and
  // `chain` that jump's place in its chain (0 = the first).
  landing(momentum: boolean, chain: number, rules: DoubleJumpRules): ChargeAward {
    if (!momentum || chain < 1 || this.awardedThisSequence) return null;
    this.awardedThisSequence = true;
    if (this.spentThisSequence) return 'spent';
    const max = rules.capacity * this.chargesPerJump;
    if (this.charges >= max) return 'capped';
    const jumpsBefore = this.jumps;
    this.charges = Math.min(max, this.charges + Math.max(0, rules.reward));
    return this.jumps > jumpsBefore ? 'doubleJump' : 'charge';
  }
}
