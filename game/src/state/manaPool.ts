// Mana (owner, 2026-10-23): one pool shared by the pets' active skills. A skill costs
// mana each time it fires; without enough, it doesn't fire and nothing is taken. There
// is no regeneration: only the store refills it. Separate from treats and double-jump
// charges. Pure, no Phaser, so it can be unit-tested (tests/abilities.test.ts).

export class ManaPool {
  value: number;
  readonly max: number;

  constructor(start: number, max: number) {
    this.max = Math.max(0, Math.floor(max));
    this.value = Math.max(0, Math.min(this.max, Math.floor(start)));
  }

  canAfford(cost: number): boolean {
    return this.value >= Math.max(0, cost);
  }

  // Take the cost once. Returns false (and takes nothing) if there isn't enough.
  spend(cost: number): boolean {
    if (!this.canAfford(cost)) return false;
    this.value -= Math.max(0, cost);
    return true;
  }

  // Add mana, never above the max. Returns how much was added.
  restore(amount: number): number {
    const before = this.value;
    this.value = Math.min(this.max, this.value + Math.max(0, Math.floor(amount)));
    return this.value - before;
  }

  // Take up to `amount` (a storm's lightning), never below 0. Returns how much was taken.
  drain(amount: number): number {
    const taken = Math.min(this.value, Math.max(0, Math.floor(amount)));
    this.value -= taken;
    return taken;
  }

  get room(): number {
    return this.max - this.value;
  }
}
