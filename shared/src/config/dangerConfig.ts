import type { StageDanger } from '../content/schema.ts';
import type { DangerTrigger } from '../levels/dangers.ts';

// Placed dangers (owner, 2026-10-28; levels/dangers.ts): where each sits idle by its
// platform, how big its idle hit box is (the collision trigger, the editor's picking),
// and how the generator places them. TEMPORARY values, to tune by playing.
export const DANGERS = {
  // Idle spots, px from the platform: above its centre, or beside its left / right end.
  spot: {
    punisher: { above: 150, beside: 70, besideUp: 90, width: 120, height: 70 },
    chaser: { above: 85, beside: 45, besideUp: 55, width: 60, height: 50 },
    // The pusher's base sits in the wall on its side, level with the arm.
    'pusher-blocker': { width: 44, height: 118 },
  },
  // Kept this far inside the world's sides.
  edge: 30,
  // A trigger the generator gives (weights) and its "seconds visible" range.
  triggers: {
    punisher: { visible: 2, passed: 1, touched: 2, collision: 0 },
    chaser: { visible: 2, passed: 2, touched: 1, collision: 1 },
    // Generated pushers are always Time visible (owner, 2026-10-31).
    'pusher-blocker': { visible: 1, passed: 0, touched: 0, collision: 0 },
  },
  visibleSeconds: [1, 3] as [number, number],
  // A danger placed in the World Builder starts on this trigger: a pusher Time visible
  // (owner, 2026-10-31; its seconds TEMPORARY), the others Platform touched (TEMPORARY).
  placedTrigger: {
    punisher: { on: 'touched' },
    chaser: { on: 'touched' },
    'pusher-blocker': { on: 'visible', seconds: 2 },
  } as Record<StageDanger, DangerTrigger>,
  // The generator: from which floor (unless a stage's list brings it earlier), the chance
  // per eligible platform [on its first floor, at full difficulty] (owner, 2026-10-30:
  // rising with the difficulty, levels/difficulty.ts), and the floors between two of the
  // same kind. Bees come only where a stage lists them, except in endless climbs, where
  // they come from `endlessFrom` even unlisted (owner, 2026-10-30; #800 TEMPORARY).
  generate: {
    punisher: { from: 800, chance: [0.06, 0.12] as [number, number], minHopsBetween: 6, endlessFrom: undefined as number | undefined },
    chaser: { from: Infinity, chance: [0.05, 0.1] as [number, number], minHopsBetween: 6, endlessFrom: 800 as number | undefined },
  },
};
