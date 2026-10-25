import { centerOf, type ClimbPlatform, type ClimbTreat, type TierPlan } from './climb.ts';
import { mulberry32, rangeSeed } from './generator.ts';
import { jumpRise, type ReachParams } from './reach.ts';

// Where treats go (owner, 2026-10-22: along normal climbing routes, or in optional,
// more challenging places). Pure, so it can be unit-tested.
//
// - Route treats hover just above a platform's centre: walking across it collects them.
// - Bonus treats float high above a platform, out of reach of a normal jump from it or
//   from any platform near below: they need a momentum jump, a double jump, or
//   Boba's Nitro Pounce.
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

// Treats for every auto range of a plan, each range from its own seeded stream (the
// same platforms and seed always give the same treats). Manual ranges get none:
// their treats are placed by hand.
export function generateClimbTreats(plan: readonly TierPlan[], platforms: readonly ClimbPlatform[], seed: number, rules: TreatPlacement, p: ReachParams): ClimbTreat[] {
  const treats: ClimbTreat[] = [];
  plan.forEach((tier, tierIndex) => {
    tier.ranges.forEach((range, rangeIndex) => {
      if (range.mode !== 'auto') return;
      const rng = mulberry32((rangeSeed(seed, tierIndex, rangeIndex) ^ 0x7ea75) >>> 0);
      treats.push(...placeTreats(platforms, range.from - 1, range.to, rules, rng, p));
    });
  });
  return treats;
}
