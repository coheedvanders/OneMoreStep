import type { MushroomPlacement } from '../platforms/BouncyMushroom';
import type { MoverPlacement } from '../platforms/MovingPlatform';
import type { PlatformPlacement } from '../platforms/StandardPlatform';
import type { LeafPlacement } from '../platforms/TemporaryLeaf';
import type { WallPlacement } from '../platforms/WallBounceSurface';

// TEMPORARY development test rooms, one per platform type, each a fixed 720 × 1280
// world with a full-width floor. Not level design; replace when level work starts.
//
// Layout rules used here: anything hanging over walkable floor leaves more than the
// pet body height (116 px) beneath it; each step up is within a normal jump
// (~186 px measured); nothing sits directly above a launch path.

export const GROUND_TOP = 1010;

export interface RoomLayout {
  name: string;
  spawnX: number;
  ledges: PlatformPlacement[];
  walls: WallPlacement[];
  mushrooms: MushroomPlacement[];
  leaves: LeafPlacement[];
  movers: MoverPlacement[];
}

const empty = { ledges: [], walls: [], mushrooms: [], leaves: [], movers: [] };

export const ROOMS: RoomLayout[] = [
  {
    ...empty,
    name: 'Standard + wall',
    spawnX: 520,
    ledges: [
      { centerX: 350, topY: 840, surfaceWidth: 180 }, // 170 above the floor
      { centerX: 120, topY: 670, surfaceWidth: 180 }, // 170 above ledge 1
    ],
    walls: [{ faceX: 600, faceDir: -1, topY: 420, bottomY: GROUND_TOP }],
  },
  {
    ...empty,
    name: 'Bouncy mushroom',
    spawnX: 470,
    // Cap top ≈ 138 above the floor; a bounce peaks ≈ 430 above the cap.
    mushrooms: [{ centerX: 250, baseY: GROUND_TOP, capWidth: 150 }],
    // Only reachable with a mushroom bounce (steer right while in the air).
    ledges: [{ centerX: 540, topY: 570, surfaceWidth: 200 }],
  },
  {
    ...empty,
    name: 'Temporary leaf',
    spawnX: 470,
    // A staircase of leaves: each one collapses ~1 s after you land on it.
    leaves: [
      { centerX: 170, topY: 860, width: 190 },
      { centerX: 420, topY: 700, width: 190 },
      { centerX: 170, topY: 540, width: 190 },
    ],
    ledges: [{ centerX: 520, topY: 390, surfaceWidth: 200 }],
  },
  {
    ...empty,
    name: 'Moving platforms',
    spawnX: 300,
    movers: [
      { centerX: 160, topY: 845, surfaceWidth: 180, axis: 'x', range: 240 },
      { centerX: 600, topY: 840, surfaceWidth: 160, axis: 'y', range: -320 },
    ],
    ledges: [{ centerX: 390, topY: 420, surfaceWidth: 180 }],
  },
];
