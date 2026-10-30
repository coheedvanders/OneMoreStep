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
    // still overlaps the last one sideways is at least 140 px higher. Rise and width are
    // the easy end of the difficulty (below); no platform is narrower than minWidth.
    backbone: { rise: [110, 160], side: [120, 260], width: [130, 240], keepDirection: 0.3, stackedMinRise: 140, minWidth: 90 },
    // Smart platform floors (owner, 2026-10-30; levels/difficulty.ts; it replaced the
    // 100-floor ramp): a difficulty 0–1 from the floor alone, full at #1000 in endless
    // climbs; atlas climbs feel 0.3 of it (the owner's values). From difficulty 0 to 1 the
    // normal gap grows 240–255 → 315–330 px (the top the owner's; hops then up to ~165 px, the most a
    // comfortable normal jump allows), rises without normal gaps 110–160 → 134–184 px (still
    // capped at a comfortable normal jump) and widths 130–240 → 90–160 px (the old ramp's
    // limit). Chances rise with it too (`full` weights, hazards, DANGERS.generate).
    difficulty: { fullAt: 1000, scale: { atlas: 0.3, endless: 1 }, hard: { normalGap: [315, 330], rise: [134, 184], width: [90, 160] } },
    // Floor gaps (owner, 2026-10-28): the rise from a floor to the floor after next (#n to
    // #n+2, the vertical gap Shift + click shows in the World Builder). Normal gaps make the
    // backbone (each hop then about 120–165 px, under a normal jump's 199 px, while #n+2 stays
    // out of its reach, so a normal jump can't skip a floor); a double-jump gap and a skill gap come now and then, at the
    // gates' rate, each needing more than a normal jump. Each stage turns them on or off
    // (world.json `gaps`).
    // The combinations (owner, the same day): a normal jump with a double jump 345–475, with
    // the skill 310–510, with both 420–715 (the weakest pet reaches about 650 of that
    // comfortably, so higher ones aren't made for saved climbs).
    // `normal` is the easy end (difficulty 0; owner, 2026-10-30: "lower floors ... should
    // be at least smaller gaps easier to jump then its scaling up to max gradually"): 240–255
    // (TEMPORARY; was the fixed 280–293), growing to `difficulty.hard.normalGap`.
    gaps: { normal: [240, 255], doubleJump: [300, 460], skill: [400, 500], normalDoubleJump: [345, 475], normalSkill: [310, 510], normalDoubleJumpSkill: [420, 715] },
    // Every 50th floor: a wide breather.
    breather: { everyFloors: 50, width: 420 },
    // Every 200th floor: a store platform (owner, 2026-10-24; it replaced one opening each
    // tier), in saved climbs, the Peak and the random run alike.
    stores: { everyFloors: 200 },
    // Types phase in with height, Doodle Jump style. `full`: the weight at full difficulty
    // (leaves come more often higher up, owner 2026-10-30; 1 → 2 TEMPORARY).
    unlocks: [
      { kind: 'standard', from: 1, weight: 4 },
      { kind: 'leaf', from: 30, weight: 1, full: 2 },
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
    // gets the behaviour, [on its first floor, at full difficulty] (owner, 2026-10-30:
    // rising with the difficulty; it replaced the per-floor curves). Fading is 10% at #500
    // (owner); the rest TEMPORARY. A fading platform never follows a leaf, a falling or a fading one,
    // and no mover follows any of them (levels/hazards.ts).
    // Wall pushers from #1000 (owner, 2026-10-24; levels/pushers.ts): on about one in
    // three plain platforms near a wall (with a clear band), at least 5 floors apart; the
    // platform's far edge within the arm's length less 12 px; the arm across the band
    // 16–100 px above its top (the standing pet's body). Fully out the arm is its own
    // length (owner, 2026-10-31): pusherRulesFor sets it from the world's arm art
    // (pusherArmLength); `armLength` here (the earlier 340 px limit) is only for rules
    // used without a world's art.
    pushers: { from: 1000, chance: 0.3, minHopsBetween: 5, armLength: 340, margin: 12, centreAbove: 58, halfBand: 42, waitMs: [1500, 2500] },
    hazards: {
      falling: { from: 100, chance: [0.08, 0.25] },
      fading: { from: 500, chance: [0.1, 0.22] },
    },
  } as PlacementRules,
};
