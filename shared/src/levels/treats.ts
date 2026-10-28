import { centerOf, type ClimbPlatform, type ClimbTreat, type TierPlan } from './climb.ts';
import { mulberry32, rangeSeed } from './generator.ts';
import { jumpRise, type ReachParams } from './reach.ts';

// Where treats go (owner, 2026-10-22: along normal climbing routes, or in optional,
// more challenging places). Pure, so it can be unit-tested.
//
// - Route treats hover just above a platform's centre: walking across it collects them.
// - Bonus treats float high above a platform, out of reach of a normal jump from it or
//   from any platform near below: they need a momentum jump, a double jump, or a
//   pet's skill.
// Movers and mushroom platforms get none (a moving or launching host makes the
// placement unreliable), and store platforms neither (the stall stands there).

export interface TreatPlacement {
  route: number; // chance per platform of a route treat
  bonus: number; // chance per platform of a bonus treat
  aboveSurface: number; // route treat centre above the walkable top, px
  // Bonus treats need the feet to rise this many normal jumps to touch them.
  bonusFeetRise: number;
  hitRadius: number; // pickup radius, px
}

// A bonus treat's centre height above the platform it floats over.
export function bonusHeight(rules: TreatPlacement, p: ReachParams): number {
  return rules.bonusFeetRise * jumpRise(p) + p.bodyHeight + rules.hitRadius;
}

// Whether a normal jump from some nearby platform could touch a treat (the head
// reaches the jump's rise plus the body's height above the feet).
function normallyReachable(treat: ClimbTreat, platforms: readonly ClimbPlatform[], near: number, rules: TreatPlacement, p: ReachParams): boolean {
  const reach = jumpRise(p) + p.bodyHeight + rules.hitRadius;
  for (let j = Math.max(0, near - 6); j < Math.min(platforms.length, near + 12); j++) {
    const pl = platforms[j];
    const overX = treat.x > pl.left - p.bodyWidth / 2 - rules.hitRadius && treat.x < pl.right + p.bodyWidth / 2 + rules.hitRadius;
    if (overX && treat.h > pl.h - rules.hitRadius && treat.h - pl.h <= reach) return true;
  }
  return false;
}

// Treats for platforms[from … to-1], drawn from rng.
export function placeTreats(platforms: readonly ClimbPlatform[], from: number, to: number, rules: TreatPlacement, rng: () => number, p: ReachParams): ClimbTreat[] {
  const treats: ClimbTreat[] = [];
  for (let i = from; i < to && i < platforms.length; i++) {
    const pl = platforms[i];
    const roll = rng();
    if (pl.kind === 'mover' || pl.mushroom || pl.store) continue;
    const x = Math.round(centerOf(pl));
    if (roll < rules.bonus) {
      const treat = { x, h: Math.round(pl.h + bonusHeight(rules, p)) };
      if (!normallyReachable(treat, platforms, i, rules, p)) treats.push(treat);
    } else if (roll < rules.bonus + rules.route) {
      treats.push({ x, h: Math.round(pl.h + rules.aboveSurface) });
    }
  }
  return treats;
}

// Exactly `count` treats over platforms[from … to-1] (owner, 2026-10-28: a stage's treat
// count in the World Generator): on platforms picked at random among those that can have
// one (no mover, mushroom or store), one each, so at most that many; a bonus treat as
// often as the chances make one (bonus / (bonus + route)), where it is out of a normal
// jump's reach, else a route treat. Returned bottom to top.
export function placeTreatCount(platforms: readonly ClimbPlatform[], from: number, to: number, count: number, rules: TreatPlacement, rng: () => number, p: ReachParams): ClimbTreat[] {
  const eligible: number[] = [];
  for (let i = from; i < to && i < platforms.length; i++) {
    const pl = platforms[i];
    if (pl.kind !== 'mover' && !pl.mushroom && !pl.store) eligible.push(i);
  }
  for (let k = eligible.length - 1; k > 0; k--) {
    const j = Math.floor(rng() * (k + 1));
    [eligible[k], eligible[j]] = [eligible[j], eligible[k]];
  }
  const bonusShare = rules.bonus / Math.max(1e-9, rules.bonus + rules.route);
  const treats: ClimbTreat[] = [];
  for (const i of eligible.slice(0, Math.max(0, Math.round(count))).sort((a, b) => a - b)) {
    const pl = platforms[i];
    const x = Math.round(centerOf(pl));
    const bonus = { x, h: Math.round(pl.h + bonusHeight(rules, p)) };
    treats.push(rng() < bonusShare && !normallyReachable(bonus, platforms, i, rules, p) ? bonus : { x, h: Math.round(pl.h + rules.aboveSurface) });
  }
  return treats;
}

// Treats for every auto range of a plan, each range from its own seeded stream (the
// same platforms and seed always give the same treats). Manual ranges get none:
// their treats are placed by hand. A stage with a treat count (TierPlan.treats) gets
// exactly that many over its auto ranges (as many as fit); without one, by chance.
export function generateClimbTreats(plan: readonly TierPlan[], platforms: readonly ClimbPlatform[], seed: number, rules: TreatPlacement, p: ReachParams): ClimbTreat[] {
  const treats: ClimbTreat[] = [];
  plan.forEach((tier, tierIndex) => {
    const autos = tier.ranges.filter((range) => range.mode === 'auto');
    if (tier.treats !== undefined) {
      // Shared out over the stage's auto ranges by their floors.
      const floors = autos.reduce((n, r) => n + r.to - r.from + 1, 0);
      let left = tier.treats;
      autos.forEach((range, k) => {
        const share = k === autos.length - 1 ? left : Math.round((tier.treats! * (range.to - range.from + 1)) / Math.max(1, floors));
        left -= share;
        const rng = mulberry32((rangeSeed(seed, tierIndex, tier.ranges.indexOf(range)) ^ 0x7ea75) >>> 0);
        treats.push(...placeTreatCount(platforms, range.from - 1, range.to, share, rules, rng, p));
      });
      return;
    }
    tier.ranges.forEach((range, rangeIndex) => {
      if (range.mode !== 'auto') return;
      const rng = mulberry32((rangeSeed(seed, tierIndex, rangeIndex) ^ 0x7ea75) >>> 0);
      treats.push(...placeTreats(platforms, range.from - 1, range.to, rules, rng, p));
    });
  });
  return treats;
}
