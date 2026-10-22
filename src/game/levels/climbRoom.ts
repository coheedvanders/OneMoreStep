import { LEAF_SURFACE } from '../platforms/TemporaryLeaf';
import type { MushroomPlacement } from '../platforms/BouncyMushroom';
import type { PlatformPlacement } from '../platforms/StandardPlatform';
import type { LeafPlacement } from '../platforms/TemporaryLeaf';
import type { MoverPlacement } from '../platforms/MovingPlatform';
import { FLOOR_FROM_BOTTOM, type RoomLayout } from '../scenes/playgroundRooms';
import { centerOf, type Climb } from './climb';

// Space above the top platform, so the camera and the pet have room.
const HEADROOM = 1280;

// Turn a climb into a playground room (world y grows downward; the climb's base
// sits on the room's floor). startAt = platform number to stand on at the start
// (0 = the starting ground). Used for test-playing from the World Generator.
export function climbToRoom(climb: Climb, startAt = 0): RoomLayout {
  const topH = climb.platforms.reduce((m, pl) => Math.max(m, pl.h + Math.max(0, pl.mover?.axis === 'y' ? pl.mover.range : 0)), 0);
  const wallTop = climb.walls.reduce((m, w) => Math.max(m, w.topH), 0);
  const worldHeight = Math.ceil(Math.max(topH, wallTop) + HEADROOM + FLOOR_FROM_BOTTOM);
  const baseY = worldHeight - FLOOR_FROM_BOTTOM;
  const y = (h: number) => baseY - h;

  const ledges: PlatformPlacement[] = [];
  const leaves: LeafPlacement[] = [];
  const movers: MoverPlacement[] = [];
  const mushrooms: MushroomPlacement[] = [];
  const [s0, s1] = LEAF_SURFACE;
  for (const pl of climb.platforms) {
    const width = pl.right - pl.left;
    if (pl.kind === 'leaf') {
      // The leaf is drawn wider than its walkable part.
      const drawn = width / (s1 - s0);
      leaves.push({ centerX: pl.left - s0 * drawn + drawn / 2, topY: y(pl.h), width: drawn });
    } else if (pl.kind === 'mover' && pl.mover) {
      movers.push({
        centerX: centerOf(pl),
        topY: y(pl.h),
        surfaceWidth: width,
        axis: pl.mover.axis,
        // Rooms measure y downward.
        range: pl.mover.axis === 'y' ? -pl.mover.range : pl.mover.range,
      });
      if (pl.mushroom) mushrooms.push({ on: { kind: 'mover', index: movers.length - 1 }, at: pl.mushroom.at });
    } else {
      ledges.push({ centerX: centerOf(pl), topY: y(pl.h), surfaceWidth: width });
      if (pl.mushroom) mushrooms.push({ on: { kind: 'ledge', index: ledges.length - 1 }, at: pl.mushroom.at });
    }
  }

  const start = startAt > 0 ? climb.platforms[startAt - 1] : undefined;
  return {
    name: `${climb.name}${startAt > 0 ? ` from #${startAt}` : ''}`,
    worldHeight,
    spawnX: start ? centerOf(start) : 110,
    spawnY: start ? y(start.h) : baseY,
    backgroundProgress: true,
    run: true,
    progressFromY: baseY,
    ledges,
    leaves,
    movers,
    mushrooms,
    walls: climb.walls.map((w) => ({ faceX: w.faceX, faceDir: w.faceDir, topY: y(w.topH), bottomY: y(w.bottomH) })),
  };
}
