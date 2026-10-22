import type { MushroomPlacement } from '../platforms/BouncyMushroom';
import type { MoverPlacement } from '../platforms/MovingPlatform';
import type { PlatformPlacement } from '../platforms/StandardPlatform';
import type { LeafPlacement } from '../platforms/TemporaryLeaf';
import type { WallPlacement } from '../platforms/WallBounceSurface';

// TEMPORARY development test rooms, each a 720 px wide world with a full-width
// floor (720 × 1280 unless worldHeight says otherwise). Not level design; replace
// when level work starts.
//
// Layout rules used here: each step up is within a normal jump (~199 px measured),
// and, because platforms are one-way, no platform sits within one jump height above
// a hop's path unless landing there is intended (GAME_DESIGN.md §6).

export const GROUND_TOP = 1010;
// The floor sits this far above the bottom of every room's world.
export const FLOOR_FROM_BOTTOM = 1280 - GROUND_TOP;

export interface RoomLayout {
  name: string;
  // World height; defaults to one logical screen (1280).
  worldHeight?: number;
  spawnX: number;
  // Feet height at spawn; defaults to the floor.
  spawnY?: number;
  // Background tiers follow the pet's progress up this room (spawn = 0%, highest
  // platform = 100%). Off: the room shows the Starting tier only.
  backgroundProgress?: boolean;
  // Run mode (GAME_DESIGN.md §2 Core loop): the camera only rises, a fall below the
  // screen is game over, one tap retries, and standing on the highest platform
  // completes the run. Needs backgroundProgress (tiers are the run's milestones).
  run?: boolean;
  // World y that counts as 0 for level progress and run height; defaults to the
  // spawn height. A test-play starting mid-climb sets it to the climb's base.
  progressFromY?: number;
  ledges: PlatformPlacement[];
  walls: WallPlacement[];
  mushrooms: MushroomPlacement[];
  leaves: LeafPlacement[];
  movers: MoverPlacement[];
}

const empty = { ledges: [], walls: [], mushrooms: [], leaves: [], movers: [] };

const WALL_ROUTE_HEIGHT = 1280 * 2;
const WALL_ROUTE_FLOOR = WALL_ROUTE_HEIGHT - FLOOR_FROM_BOTTOM;

// Milestone 9 representative route (room 9). Platforms sit in three lanes and the
// route zig-zags between them, 110 px up per hop. Two platforms in the same lane are
// always ≥ 220 px apart, so a hop's arc (~199 px) never reaches the one above it
// (one-way layout rule). Each special platform gets its own section, in the order
// mushroom → leaves → moving platforms → wall bounce, with standard hops between.
const ROUTE_HEIGHT = 4400;
const ROUTE_FLOOR = ROUTE_HEIGHT - FLOOR_FROM_BOTTOM;
const LANE = { L: 110, M: 360, R: 610 } as const;
const LANE_WIDTH = 150;
// Leaves are drawn wider than their walkable part (stem end excluded).
const LEAF_WIDTH = 195;
// Wall section, from room 7: start ledge, gap wall, then the two-trunk shaft.
const ROUTE_GAP_LEDGE = ROUTE_FLOOR - 2740;
function sampleRoute(): RoomLayout {
  const y = (step: number, extra = 0) => ROUTE_FLOOR - 110 * step - extra;
  const lane = (x: number, topY: number): PlatformPlacement => ({ centerX: x, topY, surfaceWidth: LANE_WIDTH });
  const g = ROUTE_GAP_LEDGE;
  return {
    name: 'Sample route',
    worldHeight: ROUTE_HEIGHT,
    backgroundProgress: true,
    run: true,
    spawnX: LANE.L,
    ledges: [
      // 1. Standard hops from the floor.
      lane(LANE.M, y(1)),
      lane(LANE.R, y(2)),
      lane(LANE.M, y(3)),
      lane(LANE.L, y(4)),
      // 2. Mushroom: a wide host (index 4); hop onto the mushroom and steer right
      //    during the launch to land on the next ledge, 3 steps up.
      { centerX: LANE.M, topY: y(5), surfaceWidth: 280 },
      lane(LANE.R, y(9)),
      // Standard hops (20 px extra, clear of the launch's peak).
      lane(LANE.M, y(10, 20)),
      lane(LANE.L, y(11, 20)),
      // 3. Leaves, below. Then a standard breather.
      lane(LANE.L, y(15, 20)),
      // 4. Moving platforms, below: a horizontal mover bridges a gap too wide to
      //    jump, then a vertical mover lifts two steps.
      { centerX: 630, topY: y(17, 20), surfaceWidth: LANE_WIDTH },
      lane(LANE.L, y(21, 20)),
      // 5. Wall bounce: start ledge, then the gap ledge reached off the gap wall,
      //    then the shaft between two trunks, then the exit ledge and the goal.
      { centerX: 290, topY: g + 300, surfaceWidth: 180 },
      { centerX: 335, topY: g, surfaceWidth: 150 },
      { centerX: 130, topY: g - 800, surfaceWidth: 200 },
      { centerX: LANE.M, topY: g - 940, surfaceWidth: 200 }, // goal
    ],
    mushrooms: [{ on: { kind: 'ledge', index: 4 }, at: 0.65 }],
    leaves: [
      { centerX: LANE.M, topY: y(12, 20), width: LEAF_WIDTH },
      { centerX: LANE.R, topY: y(13, 20), width: LEAF_WIDTH },
      { centerX: LANE.M, topY: y(14, 20), width: LEAF_WIDTH },
    ],
    movers: [
      { centerX: 250, topY: y(16, 20), surfaceWidth: LANE_WIDTH, axis: 'x', range: 220 },
      { centerX: LANE.M, topY: y(18, 20), surfaceWidth: LANE_WIDTH, axis: 'y', range: -220 },
    ],
    walls: [
      // The gap wall's top tucks under the right trunk, so it can't be stood on to
      // skip the bounce.
      { faceX: 600, faceDir: -1, topY: g - 150, bottomY: g + 500 },
      { faceX: 250, faceDir: 1, topY: g - 750, bottomY: g - 50 },
      { faceX: 470, faceDir: -1, topY: g - 900, bottomY: g - 160 },
    ],
  };
}

// The Little Gap zig-zag from room 5, repeated up a tall world: 75 px up per hop,
// first heading right, then alternating three platforms left / three right. Same
// lane positions as the validated room 5, so stacked platforms are ≥ 150 px apart.
const TALL_HEIGHT = 1280 * 5;
function tallClimb(): PlatformPlacement[] {
  const firstRun = [
    { centerX: 85, surfaceWidth: 130 },
    { centerX: 295, surfaceWidth: 130 },
    { centerX: 505, surfaceWidth: 130 },
    { centerX: 670, surfaceWidth: 100 },
  ];
  const left = [
    { centerX: 460, surfaceWidth: 120 },
    { centerX: 260, surfaceWidth: 120 },
    { centerX: 80, surfaceWidth: 120 },
  ];
  const right = [
    { centerX: 265, surfaceWidth: 130 },
    { centerX: 475, surfaceWidth: 130 },
    { centerX: 660, surfaceWidth: 120 },
  ];
  const lanes = [...firstRun];
  while (lanes.length < 200) lanes.push(...left, ...right);
  const ledges: PlatformPlacement[] = [];
  let topY = TALL_HEIGHT - FLOOR_FROM_BOTTOM - 130;
  for (const lane of lanes) {
    if (topY < 200) break;
    ledges.push({ ...lane, topY });
    topY -= 75;
  }
  return ledges;
}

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
  {
    ...empty,
    // Milestone 4 test: a climb five screens tall, to exercise the camera follow and
    // all five background tiers (Starting → Lower → Mid → Higher → Peak).
    name: 'Tall climb',
    worldHeight: TALL_HEIGHT,
    backgroundProgress: true,
    spawnX: 85,
    spawnY: TALL_HEIGHT - FLOOR_FROM_BOTTOM - 130,
    ledges: tallClimb(),
  },
  {
    ...empty,
    // Milestone 5 test: wall bounce on a real upward route, two screens tall.
    // 1. Gap: from the start platform, jump at the right-hand wall, grab, and JUMP
    //    off it to reach the ledge 300 px up (too high for a normal jump).
    // 2. Shaft: two trunks facing each other 220 px apart. Grab one, JUMP to the
    //    other, and repeat to climb; at the top, bounce left onto the exit ledge.
    name: 'Wall route',
    worldHeight: WALL_ROUTE_HEIGHT,
    spawnX: 290,
    spawnY: WALL_ROUTE_FLOOR - 140,
    ledges: [
      { centerX: 290, topY: WALL_ROUTE_FLOOR - 140, surfaceWidth: 180 }, // start
      { centerX: 335, topY: WALL_ROUTE_FLOOR - 440, surfaceWidth: 150 }, // after the gap
      { centerX: 130, topY: 1050, surfaceWidth: 200 }, // exit, above the left trunk
    ],
    walls: [
      { faceX: 600, faceDir: -1, topY: 1700, bottomY: WALL_ROUTE_FLOOR }, // gap wall
      { faceX: 250, faceDir: 1, topY: 1100, bottomY: 1800 }, // shaft, left trunk
      { faceX: 470, faceDir: -1, topY: 950, bottomY: 1690 }, // shaft, right trunk
    ],
  },
  {
    ...empty,
    // Both trunk faces and the standable top. A freestanding trunk on the floor,
    // straight face to the right (x 470), bulging back face to the left (≈ x 342).
    // Jump at either side from the floor to grab it. Two steps on the left lead up
    // to 55 px below the trunk's top (at ≈ 355 px above the floor), so a jump from
    // the upper step clears the back face and lands on the top.
    name: 'Trunk sides',
    spawnX: 610,
    ledges: [
      { centerX: 110, topY: GROUND_TOP - 170, surfaceWidth: 160 },
      { centerX: 230, topY: GROUND_TOP - 300, surfaceWidth: 120 },
    ],
    walls: [{ faceX: 470, faceDir: 1, topY: GROUND_TOP - 360, bottomY: GROUND_TOP }],
  },
  // Milestone 9: a short route using every platform type (see sampleRoute).
  sampleRoute(),
];
