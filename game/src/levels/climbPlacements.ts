import type { MoverPlacement } from '../platforms/MovingPlatform';
import type { PlatformPlacement } from '../platforms/StandardPlatform';
import { leafSurface, type LeafPlacement } from '../platforms/TemporaryLeaf';
import type { WallPlacement } from '../platforms/WallBounceSurface';
import { centerOf, type ClimbPlatform, type ClimbWall } from '../../../shared/src/levels/climb';

// Climb data (walkable surfaces, heights above the base) → the placement objects the
// platform classes take (world y grows downward; the base sits at world y baseY).

export function ledgePlacement(p: ClimbPlatform, baseY: number): PlatformPlacement {
  return { centerX: centerOf(p), topY: baseY - p.h, surfaceWidth: p.right - p.left };
}

// The leaf is drawn wider than its walkable part (leafSurface(), measured).
export function leafPlacement(p: ClimbPlatform, baseY: number): LeafPlacement {
  const [s0, s1] = leafSurface();
  const drawn = (p.right - p.left) / (s1 - s0);
  return { centerX: p.left - s0 * drawn + drawn / 2, topY: baseY - p.h, width: drawn };
}

export function moverPlacement(p: ClimbPlatform, baseY: number): MoverPlacement {
  const mover = p.mover ?? { axis: 'x' as const, range: 0 };
  return {
    centerX: centerOf(p),
    topY: baseY - p.h,
    surfaceWidth: p.right - p.left,
    axis: mover.axis,
    // Climbs measure y upward; rooms and the platform classes measure it downward.
    range: mover.axis === 'y' ? -mover.range : mover.range,
  };
}

export function wallPlacement(w: ClimbWall, baseY: number): WallPlacement {
  return { faceX: w.faceX, faceDir: w.faceDir, topY: baseY - w.topH, bottomY: baseY - w.bottomH };
}

// Lowest and highest walkable heights a platform takes along its path.
export function heightRange(p: ClimbPlatform): [number, number] {
  const dy = p.mover?.axis === 'y' ? p.mover.range : 0;
  return [p.h + Math.min(0, dy), p.h + Math.max(0, dy)];
}
