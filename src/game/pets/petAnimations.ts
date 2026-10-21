import type { PetId } from './petIds';
import type { PetSheetName } from './petSheets';

// Which frames play in each animation state. Frame numbers are 1-based, matching
// ASSET_INVENTORY.md. Chosen by inspecting each sheet:
// - Frame 6 of boba idle/walk/midair and choco idle is a near-copy of frame 1, so
//   those loops stop at frame 5 to avoid holding the same pose twice.
// - Midair (both pets): 1 take-off, 2–3 rising, 4 apex (Boba ears-up float, Choco
//   stretched glide), 5 falling/reaching down. Frame 6 (Boba: copy of 1, Choco:
//   standing settle) is unused because landing goes straight to idle/walk.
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
}

const range = (sheet: PetSheetName, from: number, to: number): FrameRef[] =>
  Array.from({ length: to - from + 1 }, (_, i) => ({ sheet, frame: from + i }));

export const PET_ANIMATIONS: Record<PetId, PetAnimationSet> = {
  boba: {
    idle: { frames: range('idle', 1, 5), fps: 6 },
    walk: { frames: range('walk', 1, 5), fps: 10 },
    rise: { frames: range('midair', 1, 3), fps: 14 },
    apex: { sheet: 'midair', frame: 4 },
    fall: { sheet: 'midair', frame: 5 },
  },
  choco: {
    idle: { frames: range('idle', 1, 5), fps: 6 },
    walk: { frames: range('walk', 1, 6), fps: 12 },
    rise: { frames: range('midair', 1, 3), fps: 14 },
    apex: { sheet: 'midair', frame: 4 },
    fall: { sheet: 'midair', frame: 5 },
  },
};

export function allFrameRefs(set: PetAnimationSet): FrameRef[] {
  const refs = [...set.idle.frames, ...set.walk.frames, ...set.rise.frames, set.apex, set.fall];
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
