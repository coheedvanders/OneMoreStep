import { petContent } from '../content/content';
import type { PetSheet, Rect } from '../../../shared/src/content/schema';
import type { PetId } from './petIds';

// A pet's sheets and their measured frame boxes, from its pet.json (owner,
// 2026-10-22). Boxes are [x0, y0, x1, y1) around visible pixels (alpha > 16), listed
// explicitly because no sheet is an equal grid; overlapping neighbours (Boba's walk
// 4/5 and 5/6) are cleaned up by the atlas builder. Measurements: ASSET_INVENTORY.md.
export type { Rect };
export type PetSheetName = string;
export type PetSheetSpec = PetSheet;

export function petSheets(pet: PetId): Readonly<Record<PetSheetName, PetSheetSpec>> {
  return petContent(pet).sheets;
}
