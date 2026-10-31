// Rewards for a combo landing that skips floors (owner, 2026-10-24): from +4 floors a
// treat, from +5 also mana, 3 for +5 and 1 more for each floor past it (+7: 5 mana and
// a treat). Pure, no Phaser (tests/skipRewards.test.ts); the values are SKIP_REWARDS in
// abilityConfig.ts.

export interface SkipRewardRules {
  treatFrom: number; // floors gained for a treat
  treats: number;
  manaFrom: number; // floors gained for mana
  manaBase: number; // mana at manaFrom
  manaPerExtra: number; // and per floor past it
}

// A big jump (owner, 2026-10-31: "jumped 6+ metres and landed on a platform"; 7 m since the balance pass): a jump
// from the ground whose landing, on a numbered platform, is at least `metres` above its
// take-off, as the jump meter shows it (`pxPerMetre`). The landing's height counts, not
// the peak, so a high jump back onto the same platform earns nothing. RUN.jumpReward.
export function bigJump(landedRisePx: number, r: { metres: number; pxPerMetre: number }): boolean {
  return landedRisePx / r.pxPerMetre >= r.metres;
}

export function skipRewards(floors: number, r: SkipRewardRules): { mana: number; treats: number } {
  const treats = floors >= r.treatFrom ? r.treats : 0;
  const mana = floors >= r.manaFrom ? r.manaBase + (floors - r.manaFrom) * r.manaPerExtra : 0;
  return { mana, treats };
}
