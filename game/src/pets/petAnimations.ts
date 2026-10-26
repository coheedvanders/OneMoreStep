import { petContent } from '../content/content';
import type { PetLoop } from '../../../shared/src/content/schema';
import type { PetId } from './petIds';
import type { PetSheetName } from './petSheets';

// Which frames play in each animation state. Frame numbers are 1-based, matching
// ASSET_INVENTORY.md. Each pet's choice lives in its pet.json; for Boba and Choco:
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
  // Outside play (owner, 2026-10-26), when the pet's pet.json has them: plays once when
  // the pet finds a world's atlas; loops on the pet-selection screen.
  celebrate?: { frames: readonly FrameRef[]; fps: number };
  select?: { frames: readonly FrameRef[]; fps: number };
}

// Built from the pet's pet.json animations (owner, 2026-10-22), once per pet.
const built = new Map<PetId, PetAnimationSet>();

export function petAnimations(pet: PetId): PetAnimationSet {
  let set = built.get(pet);
  if (set) return set;
  const a = petContent(pet).animations;
  const loop = (l: PetLoop) => ({ frames: l.frames.map((frame) => ({ sheet: l.sheet, frame })), fps: l.fps });
  set = {
    idle: loop(a.idle),
    walk: loop(a.walk),
    rise: loop(a.rise),
    apex: { sheet: a.apex.sheet, frame: a.apex.frame },
    fall: { sheet: a.fall.sheet, frame: a.fall.frame },
    grab: loop(a.grab),
    wallJump: loop(a.wallJump),
    trick: loop(a.trick),
    ...(a.celebrate ? { celebrate: loop(a.celebrate) } : {}),
    ...(a.select ? { select: loop(a.select) } : {}),
  };
  built.set(pet, set);
  return set;
}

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

// The frames outside play (celebrate, select), for their own atlas.
export function extraFrameRefs(set: PetAnimationSet): FrameRef[] {
  return [...(set.celebrate?.frames ?? []), ...(set.select?.frames ?? [])];
}

export function frameName(ref: FrameRef): string {
  return `${ref.sheet}-${ref.frame}`;
}
