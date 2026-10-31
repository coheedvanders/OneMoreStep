import { WORLD_WIDTH, type ClimbWall } from './climb.ts';

// Wallbounces on a side (owner, 2026-10-28: "wallbounce must always be anchored to the
// side … the face must be auto … randomize the burying of the wallbounce to the wall so
// that its depth to the playable area is different"). A trunk's back is at or past the
// world's left or right edge and its straight face points into the playable area; `bury`
// is the share of its solid width (the core, `corePerHeight` × its height) inside the
// edge, so the face stands (1 − bury) × core into the playable area. Pure, no Phaser.

export type WallSide = 'left' | 'right';

// The side a trunk stands on: its face points away from it.
export function wallSide(w: Pick<ClimbWall, 'faceDir'>): WallSide {
  return w.faceDir === 1 ? 'left' : 'right';
}

// The face and its direction for a trunk on `side` with `core` px of solid width, `bury`
// of it in the edge.
export function anchoredFace(side: WallSide, core: number, bury: number): Pick<ClimbWall, 'faceX' | 'faceDir'> {
  const visible = core * (1 - Math.min(1, Math.max(0, bury)));
  return side === 'left' ? { faceX: Math.round(visible), faceDir: 1 } : { faceX: Math.round(WORLD_WIDTH - visible), faceDir: -1 };
}

// How much of a trunk's core is in its edge (0: its back on the edge; below 0: it stands
// free of the edge, as in climbs made before 2026-10-28).
export function wallBury(w: Pick<ClimbWall, 'faceX' | 'faceDir'>, core: number): number {
  const visible = w.faceDir === 1 ? w.faceX : WORLD_WIDTH - w.faceX;
  return core > 0 ? 1 - visible / core : 0;
}

// A trunk moved to the side nearer `x` (its face's place), its bury from how far into
// the playable area its face is asked to stand, kept within `bury`.
export function anchorWallAt(w: ClimbWall, x: number, corePerHeight: number, bury: readonly [number, number]): ClimbWall {
  const core = corePerHeight * (w.topH - w.bottomH);
  const side: WallSide = x < WORLD_WIDTH / 2 ? 'left' : 'right';
  const visible = side === 'left' ? x : WORLD_WIDTH - x;
  const wanted = core > 0 ? 1 - visible / core : 0;
  return { ...w, ...anchoredFace(side, core, Math.min(bury[1], Math.max(bury[0], wanted))) };
}

// The middle of a trunk's solid body (its core runs from the face back, away from faceDir).
export function wallCentre(w: Pick<ClimbWall, 'faceX' | 'faceDir'>, core: number): number {
  return w.faceX - (w.faceDir * core) / 2;
}

// A trunk standing anywhere (owner, 2026-10-31: the wallbounce's "On the" anywhere,
// bypassing the side rule): its body centred at `x`, kept wholly inside the world, its
// straight face toward the wider open side (TEMPORARY rule; both faces bounce).
export function freeWallAt(w: ClimbWall, x: number, corePerHeight: number): ClimbWall {
  const core = corePerHeight * (w.topH - w.bottomH);
  const centre = Math.min(WORLD_WIDTH - core / 2, Math.max(core / 2, x));
  const faceDir: -1 | 1 = centre < WORLD_WIDTH / 2 ? 1 : -1;
  return { ...w, anywhere: true, faceDir, faceX: Math.round(centre + (faceDir * core) / 2) };
}

// The same trunk on its side again (after a resize changed its core), keeping its bury.
export function reanchorWall(w: ClimbWall, before: ClimbWall, corePerHeight: number, bury: readonly [number, number]): ClimbWall {
  const share = Math.min(bury[1], Math.max(bury[0], wallBury(before, corePerHeight * (before.topH - before.bottomH))));
  return { ...w, ...anchoredFace(wallSide(before), corePerHeight * (w.topH - w.bottomH), share) };
}
