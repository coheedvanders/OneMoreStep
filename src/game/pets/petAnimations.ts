import type { PetId } from './petIds';
import type { PetSheetName } from './petSheets';

// Which frames play in each animation state. Frame numbers are 1-based, matching
// ASSET_INVENTORY.md. Chosen by inspecting each sheet:
// - Frame 6 of boba idle/walk/midair and choco idle is a near-copy of frame 1, so
//   those loops stop at frame 5 to avoid holding the same pose twice.
// - Midair (both pets): 1 take-off, 2–3 rising, 4 apex (Boba ears-up float, Choco
//   stretched glide), 5 falling/reaching down. Frame 6 (Boba: copy of 1, Choco:
//   standing settle) is unused because landing goes straight to idle/walk.
// - Wallgrab (both pets; art faces the wall on its right): 1 leap toward the wall,
//   2 reaching, 3 paws hit the wall, 4 pressed flat (clinging), 5 push-off, 6 leaping.
//   Grab plays 1 → 4 from the moment of contact (owner choice) and holds 4 while
//   hanging and sliding; the wall jump plays 5 → 6 facing away from the wall.
// - Tricks (both pets): a flip. 1 leap, 2 tuck, 3 spin, 4 upside down, 5 reaching
//   to land; frame 6 (standing) is unused because landing goes to idle/walk. Plays
//   1 → 5 once during the rise of a momentum jump, then the normal fall frame.
// Frame rates are TEMPORARY tuning values (frame timing is Open).

export interface FrameRef {
  sheet: PetSheetName;
  frame: number;
}

export interface PetAnimationSet {
  idle: { frames: readonly FrameRef[]; fps: number };
  walk: { frames: readonly FrameRef[]; fps: number };
  // Plays once when the pet starts rising, then holds its last frame.
  rise: { frames: readonly FrameRef[]; fps: number };
  apex: FrameRef;
  fall: FrameRef;
  // Plays once on grabbing a wall, then holds its last frame while hanging/sliding.
  grab: { frames: readonly FrameRef[]; fps: number };
  // Plays once when the pet bounces off a wall.
  wallJump: { frames: readonly FrameRef[]; fps: number };
  // Plays once during the rise of a momentum jump (GAME_DESIGN.md §5).
  trick: { frames: readonly FrameRef[]; fps: number };
}

const range = (sheet: PetSheetName, from: number, to: number): FrameRef[] =>
  Array.from({ length: to - from + 1 }, (_, i) => ({ sheet, frame: from + i }));

export const PET_ANIMATIONS: Record<PetId, PetAnimationSet> = {
  boba: {
    idle: { frames: range('idle', 1, 5), fps: 6 },
    walk: { frames: range('walk', 1, 5), fps: 14 },
    rise: { frames: range('midair', 1, 3), fps: 14 },
    apex: { sheet: 'midair', frame: 4 },
    fall: { sheet: 'midair', frame: 5 },
    grab: { frames: range('wallgrab', 1, 4), fps: 12 },
    wallJump: { frames: range('wallgrab', 5, 6), fps: 12 },
    trick: { frames: range('tricks', 1, 5), fps: 11 },
  },
  choco: {
    idle: { frames: range('idle', 1, 5), fps: 6 },
    walk: { frames: range('walk', 1, 6), fps: 16 },
    rise: { frames: range('midair', 1, 3), fps: 14 },
    apex: { sheet: 'midair', frame: 4 },
    fall: { sheet: 'midair', frame: 5 },
    grab: { frames: range('wallgrab', 1, 4), fps: 12 },
    wallJump: { frames: range('wallgrab', 5, 6), fps: 12 },
    trick: { frames: range('tricks', 1, 5), fps: 11 },
  },
};

export function allFrameRefs(set: PetAnimationSet): FrameRef[] {
  const refs = [
    ...set.idle.frames,
    ...set.walk.frames,
    ...set.rise.frames,
    set.apex,
    set.fall,
    ...set.grab.frames,
    ...set.wallJump.frames,
    ...set.trick.frames,
  ];
  const seen = new Set<string>();
  return refs.filter((r) => {
    const key = frameName(r);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function frameName(ref: FrameRef): string {
  return `${ref.sheet}-${ref.frame}`;
}
