// Warnings by the counters (owner, 2026-10-24): a bubble when mana is no longer enough
// for the pet's skill, when the double jumps run out, and when they fall to a few after
// the player had built up several. Each fires on the change, then re-arms only once the
// player is back above it, so a warning never repeats while nothing changes. Pure, no
// Phaser (tests/hudWarnings.test.ts); the thresholds are RUN.warnings.

export type WarningId = 'manaShort' | 'doubleJumpsOut' | 'doubleJumpsLow';

export interface WarningRules {
  lowArmAt: number; // double jumps that arm the "fewer" warning
  lowAt: number; // …which fires once they fall to this many or fewer
}

export class HudWarnings {
  private manaArmed = true;
  private outArmed = false; // armed once the player has a double jump
  private lowArmed = false; // armed once they reach lowArmAt
  private readonly rules: WarningRules;

  constructor(rules: WarningRules) {
    this.rules = rules;
  }

  // Each frame: whether mana pays for the skill (null for a pet without one), and the
  // double jumps ready. Returns the warnings to show now (usually none).
  update(manaEnough: boolean | null, doubleJumps: number): WarningId[] {
    const warn: WarningId[] = [];
    if (manaEnough !== null) {
      if (manaEnough) this.manaArmed = true;
      else if (this.manaArmed) {
        this.manaArmed = false;
        warn.push('manaShort');
      }
    }
    if (doubleJumps >= this.rules.lowArmAt) this.lowArmed = true;
    if (doubleJumps > 0) this.outArmed = true;
    if (doubleJumps === 0 && this.outArmed) {
      this.outArmed = false;
      this.lowArmed = false;
      warn.push('doubleJumpsOut');
    } else if (doubleJumps <= this.rules.lowAt && this.lowArmed) {
      this.lowArmed = false;
      warn.push('doubleJumpsLow');
    }
    return warn;
  }
}
