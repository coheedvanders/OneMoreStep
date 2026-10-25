import { currentWorld } from '../content/content';
import { EFFECT_ROLES, type EffectRole, type EffectSheetContent, type Rect } from '../../../shared/src/content/schema';

// The world's ambient and effect sheets: which file plays which role, measured frame
// rectangles, anchor, loop, and look (world.json effects; owner, 2026-10-22). For
// The Sprout Trail the prompts asked for six equal frames, but most sheets have
// fewer poses and some cross the 458.67 px cell lines, so every frame is an explicit
// rectangle ([x0, y0, x1, y1) in source pixels; ASSET_INVENTORY.md, "Ambient and
// effects"). A world may leave any role out; the game then skips that effect.

export type { Rect };
export type EffectId = EffectRole;
export type EffectAnchor = EffectSheetContent['anchor'];
export type EffectSheet = EffectSheetContent;

export function worldEffects(): Partial<Record<EffectId, EffectSheet>> {
  return currentWorld().effects;
}

// The roles this world has a sheet for, in a fixed order.
export function effectIds(): EffectId[] {
  const sheets = worldEffects();
  return EFFECT_ROLES.filter((id) => sheets[id]);
}
