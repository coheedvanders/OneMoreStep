// Double-jump charges (owner, 2026-10-23): no pet has a free double jump; it is
// earned. Momentum chains earn charges, and every `chargesPerJump` charges make one
// double jump, used with JUMP in midair. Pure rules, no Phaser, so they can be
// unit-tested (tests/abilities.test.ts).
//
// - A run starts with a configured number of charges (default 0).
// - A double jump (airborne only) spends `chargesPerJump` charges.
// - A charge chain is a run of momentum jumps (momentum ≥ the momentum-jump line),
//   each taken within `chainWindowMs` of landing the one before (owner, 2026-10-23:
//   easier than the jump-height chain, and turning doesn't break it; the next jump
//   only has to be a momentum jump again). Any other jump from the ground starts a
//   new, independent chain.
// - A chain earns its reward once, when its second momentum jump lands.
// - Anti-farming: a chain in which a double jump was used earns nothing, however well
//   it lands. The flag clears only when the next chain starts.
// - Charges never go above the capacity (counted in double jumps); charges already
//   held above a lower capacity (a later tier) are kept, but nothing is added until
//   below it.

export interface DoubleJumpRules {
  capacity: number; // most double jumps a player can hold
  reward: number; // charges a qualifying chain earns
}

// What a landing did, for feedback: a charge was added, a charge completed a double
// jump, the reward was lost to the cap, or the chain was disqualified.
export type ChargeAward = 'charge' | 'doubleJump' | 'capped' | 'spent' | null;

export class DoubleJumpCharges {
  charges: number;
  readonly chargesPerJump: number;
  private readonly chainWindowMs: number;
  // The current chain: momentum jumps in it so far, whether it has used a double
  // jump or already earned its reward, and whether the last landing was a momentum one.
  private streak = 0;
  private spentThisSequence = false;
  private awardedThisSequence = false;
  private lastLandingMomentum = false;

  constructor(startCharges: number, chargesPerJump: number, chainWindowMs: number) {
    this.charges = Math.max(0, Math.floor(startCharges));
    this.chargesPerJump = Math.max(1, Math.floor(chargesPerJump));
    this.chainWindowMs = chainWindowMs;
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

  // Momentum jumps in the current chain (for the readout).
  get chainLength(): number {
    return this.streak;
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

  // Every jump from the ground: whether it is a momentum jump, and how long after the
  // last landing it was taken. A momentum jump soon after a momentum landing carries
  // the chain on; any other jump starts a new chain.
  groundJump(momentum: boolean, msSinceLanding: number): void {
    if (momentum && this.lastLandingMomentum && this.streak > 0 && msSinceLanding <= this.chainWindowMs) {
      this.streak++;
      return;
    }
    this.streak = momentum ? 1 : 0;
    this.spentThisSequence = false;
    this.awardedThisSequence = false;
  }

  // A landing; `momentum` is whether its air time began with a momentum jump.
  landing(momentum: boolean, rules: DoubleJumpRules): ChargeAward {
    this.lastLandingMomentum = momentum;
    if (!momentum || this.streak < 2 || this.awardedThisSequence) return null;
    this.awardedThisSequence = true;
    if (this.spentThisSequence) return 'spent';
    const max = rules.capacity * this.chargesPerJump;
    if (this.charges >= max) return 'capped';
    const jumpsBefore = this.jumps;
    this.charges = Math.min(max, this.charges + Math.max(0, rules.reward));
    return this.jumps > jumpsBefore ? 'doubleJump' : 'charge';
  }
}
