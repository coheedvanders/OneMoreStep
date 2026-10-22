// Nitro charges (owner, 2026-10-22): a consumable midair jump, shared by every pet.
// Pure rules, no Phaser, so they can be unit-tested (tests/nitroCharges.test.ts).
//
// - A run starts with a configured number of charges.
// - Using one (airborne only) spends exactly one charge.
// - A jump sequence is a momentum chain: it starts with any ground jump that doesn't
//   continue a chain (chain 0) and goes on while momentum jumps are chained.
// - A sequence earns its reward once, when its second momentum jump in a row lands
//   (the landing of a jump with chain ≥ 1).
// - Anti-farming: a sequence in which any charge was spent earns nothing, however
//   well it lands. The flag clears only when the next sequence starts.
// - Charges never go above the current capacity; charges already held above a lower
//   capacity (a later tier) are kept, but nothing is added until below it.

export interface NitroRules {
  capacity: number;
  reward: number;
}

// What a landing did to the charges, for feedback: a charge was added, the reward was
// lost to the cap, or the sequence was disqualified by a spent charge.
export type NitroAward = 'awarded' | 'capped' | 'spent' | null;

export class NitroCharges {
  count: number;
  // Whether the current sequence has spent a charge, or already earned its reward.
  private spentThisSequence = false;
  private awardedThisSequence = false;

  constructor(start: number) {
    this.count = Math.max(0, Math.floor(start));
  }

  get sequenceSpent(): boolean {
    return this.spentThisSequence;
  }

  canUse(airborne: boolean): boolean {
    return airborne && this.count > 0;
  }

  // Spend one charge. Returns false (and spends nothing) when grounded or empty.
  use(airborne: boolean): boolean {
    if (!this.canUse(airborne)) return false;
    this.count--;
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
  landing(momentum: boolean, chain: number, rules: NitroRules): NitroAward {
    if (!momentum || chain < 1 || this.awardedThisSequence) return null;
    this.awardedThisSequence = true;
    if (this.spentThisSequence) return 'spent';
    if (this.count >= rules.capacity) return 'capped';
    this.count = Math.min(rules.capacity, this.count + Math.max(0, rules.reward));
    return 'awarded';
  }
}
