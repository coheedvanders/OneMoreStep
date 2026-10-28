// The chaser (owner, 2026-10-26; placed by platforms since 2026-10-28, levels/dangers.ts):
// once its trigger fires, an angry bee flies out from where it waited and chases the pet;
// one that reaches it stings (a short freeze and some mana lost) and flies off. They get
// faster as the floor rises. This is the pure part, no Phaser (tests/chaser.test.ts): how
// fast one flies; the values are CHASER in platformConfig.ts.

export interface ChaserTiming {
  speed: { base: number; perFloor: number; max: number }; // px/s
}

// A bee's speed on floor n: base, growing with the floor, up to the max.
export function chaserSpeed(floor: number, t: ChaserTiming): number {
  return Math.min(t.speed.max, t.speed.base + t.speed.perFloor * Math.max(0, floor));
}
