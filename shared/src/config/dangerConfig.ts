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
    'pusher-blocker': { visible: 3, passed: 0, touched: 2, collision: 1 },
  },
  visibleSeconds: [1, 3] as [number, number],
  // The generator: from which floor (unless a stage's list brings it earlier), the chance
  // per eligible platform, and the floors between two of the same kind.
  generate: {
    punisher: { from: 800, chance: 0.06, minHopsBetween: 6 },
    chaser: { from: Infinity, chance: 0.05, minHopsBetween: 6 },
  },
};
