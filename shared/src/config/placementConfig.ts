import type { PlacementRules } from '../levels/placement';

// The random run (dev room, `?random`; owner, 2026-10-23).
export const RANDOM_RUN = {
  // The notes report (dev): floors up to the run's floor plus this many (and any floor a
  // note names); the rest regenerate from the seed.
  report: { floorsAbove: 40 },
};

// The placement rules for every generated climb (levels/placement.ts): the World
// Generator's auto ranges and drafts, the endless Peak, and the random run (owner,
// 2026-10-23: made in the random run, after Icy Tower and Doodle Jump, then used for
// all generation). TEMPORARY values, to tune by playing.
export const PLACEMENT = {
  rules: {
    // Easy hops: under a normal jump's 199 px, so a momentum jump can skip floors. Floors
    // zig-zag 120–260 px sideways (30% of the time the same way again); a floor that
    // still overlaps the last one sideways is at least 140 px higher.
    backbone: { rise: [110, 160], side: [120, 260], width: [130, 240], keepDirection: 0.3, stackedMinRise: 140 },
    // Every 100 floors: 10 px narrower and 3 px taller hops, at most 8 times (rises never
    // past a comfortable normal jump).
    ramp: { everyFloors: 100, widthShrink: 10, riseGrow: 3, maxSteps: 8, minWidth: 90 },
    // Floor gaps (owner, 2026-10-28): the rise from a floor to the floor after next (#n to
    // #n+2, the vertical gap Shift + click shows in the World Builder). Normal gaps make the
    // backbone (each hop then about 140–147 px, under a normal jump's 199 px, so a normal
    // jump can't skip a floor); a double-jump gap and a skill gap come now and then, at the
    // gates' rate, each needing more than a normal jump. Each stage turns them on or off
    // (world.json `gaps`).
    // The combinations (owner, the same day): a normal jump with a double jump 345–475, with
    // the skill 310–510, with both 420–715 (the weakest pet reaches about 650 of that
    // comfortably, so higher ones aren't made for saved climbs).
    gaps: { normal: [280, 293], doubleJump: [300, 460], skill: [400, 500], normalDoubleJump: [345, 475], normalSkill: [310, 510], normalDoubleJumpSkill: [420, 715] },
    // Every 50th floor: a wide breather.
    breather: { everyFloors: 50, width: 420 },
    // Every 200th floor: a store platform (owner, 2026-10-24; it replaced one opening each
    // tier), in saved climbs, the Peak and the random run alike.
    stores: { everyFloors: 200 },
    // Types phase in with height, Doodle Jump style.
    unlocks: [
      { kind: 'standard', from: 1, weight: 4 },
      { kind: 'leaf', from: 30, weight: 1 },
      { kind: 'moverX', from: 60, weight: 1 },
      { kind: 'mushroom', from: 90, weight: 0.8 },
      { kind: 'moverY', from: 150, weight: 0.6 },
      { kind: 'moverMushroom', from: 250, weight: 0.4 },
      // Side anchors (owner, 2026-10-28: generated, some with a bounce), TEMPORARY.
      { kind: 'anchor', from: 40, weight: 0.5 },
      { kind: 'anchorMushroom', from: 120, weight: 0.25 },
    ],
    moverRange: [80, 200],
    gates: {
      fromFloor: 20, // none before
      chance: 1 / 12, // about 1 hop in 12 is a gate
      minHopsBetween: 3, // never back to back
      weights: { momentum: 3, skill: 2, wall: 3 },
      // Wall-bounce gates (owner, 2026-10-28; they replaced the three layouts of 2026-10-23,
      // the free-standing trunk, the trunk at the edge and the two-trunk shaft): a trunk on
      // a side, its face into the playable area, 320–560 px tall (a world can set its own
      // range: world.json platform.wallbounce.generatedHeight) with 0–50% of its solid width
      // buried in the edge (TEMPORARY); its bottom 85–245 px above the launch platform and
      // its face 217–352 px across from it; the receiver 290–405 px above the trunk's bottom
      // and 211–311 px out from its face (the owner's measurements).
      // Every stage gets one (owner, 2026-10-28: "ensure each stage generates a wall
      // bounce"): if none came by the stage's middle, the next gate is one; the endless
      // stage gets one at least every 150 floors (TEMPORARY). Two trunks never face each
      // other at the same height (the old shaft's gate look).
      // A stage's Wallbounces count (owner, 2026-10-30: alternating was "very predictable"):
      // each trunk at a random floor in the 15–85% of its own slice of the stage; the side
      // follows the route, but never 3 in a row on one side, and neither side more than 2
      // ahead in a stage (TEMPORARY).
      wall: {
        owedFrom: 0.5,
        endlessEvery: 150,
        slotJitter: [0.15, 0.85],
        maxSameSide: 2,
        maxSideLead: 2,
        height: [320, 560],
        bury: [0, 0.5],
        launch: { rise: [85, 245], gap: [217, 352] },
        receiver: { rise: [290, 405], gap: [211, 311] },
      },
      // 1 gate in 3 may need a double jump (so about 1 hop in 40), but only after 8
      // hops since the start or the last one (5 higher landings earn a double jump).
      doubleJump: { chance: 0.3, minHops: 8 },
      runwayWidth: 240,
    },
    // Falling platforms from #100 and fading ones from #500 (owner, 2026-10-24): the chance
    // an eligible platform (plain static standard, not a runway, store, breather or gate)
    // gets the behaviour, by floor ([floor, chance] points, linear between). Fading is 10%
    // at #500 (owner). A fading platform never follows a leaf, a falling or a fading one,
    // and no mover follows any of them (levels/hazards.ts).
    // Wall pushers from #1000 (owner, 2026-10-24; levels/pushers.ts): on about one in
    // three plain platforms near a wall (with a clear band), at least 5 floors apart; the
    // arm reaches 12 px past the platform's far edge, at most 340 px out, across the band
    // 16–100 px above its top (the standing pet's body).
    pushers: { from: 1000, chance: 0.3, minHopsBetween: 5, maxReach: 340, margin: 12, centreAbove: 58, halfBand: 42, waitMs: [1500, 2500] },
    hazards: {
      falling: { from: 100, chance: [[100, 0.08], [500, 0.14], [1000, 0.2], [2000, 0.25]] },
      fading: { from: 500, chance: [[500, 0.1], [800, 0.14], [1000, 0.18], [2000, 0.22]] },
    },
  } as PlacementRules,
};
