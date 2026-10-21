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
  // Feet height at spawn; defaults to the floor.
  spawnY?: number;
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
    spawnX: 360,
    // Mushrooms sit on top of a standard platform (left) and a moving platform
    // (right), each sized to half its host's width. A bounce rises ≈ 390 px above
    // the cap and lands on the high ledge above it (one-way, so the pet passes up
    // through it and lands on top).
    ledges: [
      { centerX: 200, topY: 860, surfaceWidth: 200 }, // mushroom host
      { centerX: 200, topY: 420, surfaceWidth: 200 }, // above the left mushroom
      { centerX: 560, topY: 400, surfaceWidth: 240 }, // above the moving mushroom's path
    ],
    movers: [{ centerX: 480, topY: 840, surfaceWidth: 200, axis: 'x', range: 160 }],
    mushrooms: [
      { on: { kind: 'ledge', index: 0 } },
      { on: { kind: 'mover', index: 0 } },
    ],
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
  {
    ...empty,
    // Milestone 3 test route, "The Little Gap" (GAME_DESIGN.md §6): walk a little,
    // jump a short gap (50–100 px), land, continue, climbing 75 px per hop in a
    // zig-zag (right, left, right). Starts bottom-left; the goal is top-right. The
    // floor is only a safety net (fall recovery is Open).
    //
    // Layout rule for one-way platforms: a jump carries the feet ~199 px above the
    // takeoff, and the pet lands on any platform its feet rise above. So no platform
    // may sit within that height above a hop's path, or the hop lands there instead
    // (skipping part of the route). Here every platform stacked over another is 150
    // px higher, which keeps the feet ~25 px below it at the top of the arc.
    name: 'Little Gap route',
    spawnX: 85,
    spawnY: 880,
    ledges: [
      // Heading right
      { centerX: 85, topY: 880, surfaceWidth: 130 },
      { centerX: 295, topY: 805, surfaceWidth: 130 },
      { centerX: 505, topY: 730, surfaceWidth: 130 },
      { centerX: 670, topY: 655, surfaceWidth: 100 },
      // Heading left
      { centerX: 460, topY: 580, surfaceWidth: 120 },
      { centerX: 260, topY: 505, surfaceWidth: 120 },
      { centerX: 80, topY: 430, surfaceWidth: 120 },
      // Heading right, to the goal
      { centerX: 265, topY: 355, surfaceWidth: 130 },
      { centerX: 475, topY: 280, surfaceWidth: 130 },
      { centerX: 660, topY: 205, surfaceWidth: 120 }, // goal
    ],
  },
];
