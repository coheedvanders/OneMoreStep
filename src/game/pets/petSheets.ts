import type { PetId } from './petIds';

// Measured frame layout of every pet sheet used in play (source pixels, from
// tools/asset_audit.py; see ASSET_INVENTORY.md "Pet per-frame boxes"). Every sheet
// is 2752 × 1536 with 6 frames in one row of unequal, irregularly spaced cells, so
// frames are listed explicitly instead of grid-sliced. Boxes are [x0, y0, x1, y1)
// around visible pixels (alpha > 16); some neighbouring boxes overlap
// (boba-walk 4/5 and 5/6), which the atlas builder cleans up.
//
// `tricks`: the flip played on momentum jumps (owner, 2026-10-22; GAME_DESIGN.md §5).

export type PetSheetName = 'idle' | 'walk' | 'midair' | 'wallgrab' | 'tricks';

export type Rect = readonly [x0: number, y0: number, x1: number, y1: number];

export interface PetSheetSpec {
  // 'ground': frames stand on a shared floor line (the sheet's lowest frame bottom),
  //   so authored hops and bobs are kept relative to it.
  // 'air': frames are centred where the standing pose's centre would be.
  // 'wall': vertically like 'air'; horizontally the frame's front edge (paws on the
  //   wall; art faces right) sits on the body's right edge, so the paws touch the
  //   wall face. Mirrored for walls on the left.
  anchor: 'ground' | 'air' | 'wall';
  frames: readonly Rect[];
}

export const PET_SHEETS: Record<PetId, Record<PetSheetName, PetSheetSpec>> = {
  boba: {
    idle: {
      anchor: 'ground',
      frames: [
        [113, 453, 503, 1034],
        [552, 496, 936, 1033],
        [981, 488, 1375, 1033],
        [1412, 493, 1800, 1033],
        [1840, 480, 2229, 1034],
        [2268, 453, 2655, 1034],
      ],
    },
    walk: {
      anchor: 'ground',
      frames: [
        [64, 415, 499, 1062],
        [513, 415, 951, 1062],
        [967, 415, 1400, 1062],
        [1404, 405, 1850, 1056],
        [1831, 490, 2285, 1054],
        [2284, 415, 2720, 1062],
      ],
    },
    midair: {
      anchor: 'air',
      frames: [
        [131, 421, 508, 1024],
        [552, 475, 941, 1004],
        [983, 450, 1363, 978],
        [1429, 378, 1791, 1014],
        [1839, 480, 2215, 1082],
        [2286, 418, 2664, 1021],
      ],
    },
    // Added 2026-10-21: 1 leap toward wall, 2 reaching, 3 paws hit the wall,
    // 4 pressed flat (clinging), 5 push-off, 6 leaping.
    wallgrab: {
      anchor: 'wall',
      frames: [
        [86, 539, 513, 1021],
        [539, 506, 966, 1043],
        [1010, 432, 1364, 1071],
        [1460, 408, 1737, 1003],
        [1816, 486, 2242, 1002],
        [2274, 557, 2693, 1080],
      ],
    },
    // 1 upright hop, 2 crouched tuck, 3 rotating (inverted sideways), 4 upside
    // down, 5 upright reaching to land, 6 standing.
    tricks: {
      anchor: 'air',
      frames: [
        [147, 455, 454, 1019],
        [531, 536, 893, 940],
        [967, 567, 1404, 970],
        [1433, 533, 1804, 1070],
        [1905, 453, 2218, 1023],
        [2283, 505, 2632, 1049],
      ],
    },
  },
  choco: {
    idle: {
      anchor: 'ground',
      frames: [
        [59, 619, 485, 949],
        [532, 620, 942, 948],
        [980, 595, 1385, 948],
        [1413, 556, 1822, 890],
        [1848, 631, 2253, 949],
        [2278, 619, 2702, 949],
      ],
    },
    walk: {
      anchor: 'ground',
      frames: [
        [69, 581, 517, 922],
        [548, 600, 972, 926],
        [1005, 555, 1403, 897],
        [1417, 587, 1850, 922],
        [1867, 608, 2285, 927],
        [2309, 569, 2697, 916],
      ],
    },
    midair: {
      anchor: 'air',
      frames: [
        [77, 587, 512, 925],
        [553, 488, 953, 935],
        [983, 501, 1381, 908],
        [1402, 536, 1825, 900],
        [1864, 630, 2259, 938],
        [2292, 591, 2724, 935],
      ],
    },
    // Added 2026-10-21; same sequence as Boba's wallgrab.
    wallgrab: {
      anchor: 'wall',
      frames: [
        [79, 584, 525, 901],
        [588, 566, 989, 949],
        [1042, 506, 1390, 949],
        [1480, 498, 1729, 940],
        [1805, 597, 2236, 949],
        [2257, 624, 2705, 939],
      ],
    },
    // 1 upright leap, 2 curled into a ball, 3 rotating (inverted), 4 upside down,
    // 5 front paws down, rear up (landing), 6 standing.
    tricks: {
      anchor: 'air',
      frames: [
        [86, 508, 525, 978],
        [595, 547, 905, 898],
        [1012, 523, 1360, 953],
        [1410, 491, 1761, 919],
        [1776, 534, 2217, 984],
        [2245, 626, 2715, 989],
      ],
    },
  },
};
