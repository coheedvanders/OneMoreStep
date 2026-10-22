import { ASSETS } from '../assets';

// The Sprout Trail's ambient and effect sheets: which file plays which role, and
// the measured frame rectangles (ASSET_INVENTORY.md, "Ambient and effects").
// The prompts asked for six equal frames, but most sheets have fewer poses and
// some cross the 458.67 px cell lines, so every frame is an explicit rectangle.
// Rectangles are [x0, y0, x1, y1) in source pixels; each pose has at least 26
// empty columns on either side, so no neighbour pixels are cut in.

export type Rect = readonly [number, number, number, number];

// Where a frame is pinned, which becomes the sprite's origin:
// - 'center': the frame's middle (ambient objects that drift as a whole).
// - 'bottom': bottom centre (dust that sits on the ground at the feet).
// - 'bottomRight': bottom right edge (running dust: the art faces right, its
//   origin at the feet on the right, the plume trailing left).
export type EffectAnchor = 'center' | 'bottom' | 'bottomRight';

export interface EffectSheet {
  url: string;
  frames: readonly Rect[];
  anchor: EffectAnchor;
  loop: boolean;
}

export type EffectId =
  | 'falling'
  | 'fallingCollide'
  | 'floating'
  | 'floatingCollide'
  | 'landing'
  | 'landingMultiplier'
  | 'walking'
  | 'running';

export const SPROUT_TRAIL_EFFECTS: Readonly<Record<EffectId, EffectSheet>> = {
  // A leaf turning as it falls; frame 6 ≈ frame 1, so it loops.
  falling: {
    url: ASSETS.ambient.falling,
    frames: [
      [149, 577, 433, 954],
      [594, 608, 905, 911],
      [1093, 577, 1259, 959],
      [1451, 592, 1718, 924],
      [1867, 595, 2159, 917],
      [2320, 577, 2605, 954],
    ],
    anchor: 'center',
    loop: true,
  },
  // The leaf hitting the pet and bouncing away, shedding bits; plays once.
  fallingCollide: {
    url: ASSETS.ambient.fallingCollide,
    frames: [
      [177, 547, 420, 905],
      [601, 690, 996, 954],
      [1052, 577, 1333, 959],
      [1442, 566, 1745, 925],
      [1840, 595, 2223, 918],
      [2319, 576, 2605, 954],
    ],
    anchor: 'center',
    loop: false,
  },
  // A glowing pollen mote rising; loops.
  floating: {
    url: ASSETS.ambient.floating,
    frames: [
      [187, 788, 358, 954],
      [625, 695, 804, 887],
      [1034, 584, 1264, 917],
      [1445, 439, 1728, 729],
      [1940, 586, 2126, 758],
      [2363, 786, 2556, 955],
    ],
    anchor: 'center',
    loop: true,
  },
  // The mote bursting into sparkles; 4 poses plus a final speck (frame 6 is empty).
  floatingCollide: {
    url: ASSETS.ambient.floatingCollide,
    frames: [
      [205, 560, 364, 858],
      [657, 673, 796, 840],
      [1013, 622, 1299, 904],
      [1466, 627, 1729, 883],
      [1971, 816, 1978, 825],
    ],
    anchor: 'center',
    loop: false,
  },
  // Soft landing puff; the sheet's overlapping frames 4–6 are one dispersing pose.
  landing: {
    url: ASSETS.effects.landing,
    frames: [
      [174, 777, 312, 892],
      [480, 713, 801, 901],
      [884, 673, 1404, 906],
      [1489, 654, 1914, 884],
    ],
    anchor: 'bottom',
    loop: false,
  },
  // Momentum landing burst; 5 poses (frame 6 is missing).
  landingMultiplier: {
    url: ASSETS.effects.landingMultiplier,
    frames: [
      [125, 665, 463, 901],
      [489, 622, 896, 909],
      [985, 529, 1555, 922],
      [1646, 582, 1979, 908],
      [2091, 625, 2388, 889],
    ],
    anchor: 'bottom',
    loop: false,
  },
  // Walking dust; a near-copy of landing.png (ASSET_INVENTORY.md discrepancy 13).
  walking: {
    url: ASSETS.effects.walking,
    frames: [
      [174, 777, 311, 892],
      [480, 713, 801, 903],
      [884, 673, 1403, 906],
      [1488, 655, 1912, 884],
    ],
    anchor: 'bottom',
    loop: false,
  },
  // Directional running dust, facing right; 3 poses (frames 4–6 are missing).
  running: {
    url: ASSETS.effects.running,
    frames: [
      [186, 745, 383, 894],
      [431, 673, 792, 901],
      [828, 643, 1557, 900],
    ],
    anchor: 'bottomRight',
    loop: false,
  },
};

export const EFFECT_IDS = Object.keys(SPROUT_TRAIL_EFFECTS) as EffectId[];
