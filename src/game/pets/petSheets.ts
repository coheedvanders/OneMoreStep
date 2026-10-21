import type { PetId } from './petIds';

// Measured frame layout of every pet sheet used in play (source pixels, from
// tools/asset_audit.py; see ASSET_INVENTORY.md "Pet per-frame boxes"). Every sheet
// is 2752 × 1536 with 6 frames in one row of unequal, irregularly spaced cells, so
// frames are listed explicitly instead of grid-sliced. Boxes are [x0, y0, x1, y1)
// around visible pixels (alpha > 16); some neighbouring boxes overlap
// (boba-walk 4/5 and 5/6), which the atlas builder cleans up.
//
// `tricks` sheets are not listed: their purpose is still Open (GAME_DESIGN.md §3).

export type PetSheetName = 'idle' | 'walk' | 'midair';

export type Rect = readonly [x0: number, y0: number, x1: number, y1: number];

export interface PetSheetSpec {
  // 'ground': frames stand on a shared floor line (the sheet's lowest frame bottom),
  //   so authored hops and bobs are kept relative to it.
  // 'air': frames are centred where the standing pose's centre would be.
  anchor: 'ground' | 'air';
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
  },
};
