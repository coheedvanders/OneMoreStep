import type { WorldContent } from './schema.ts';

// World order and unlocking (owner, 2026-10-22; GAME_DESIGN.md §1 "Worlds"). Worlds
// open in their world.json `order`. The first is always open; each later world opens
// once the world before it is open and the player's best there reaches the platform
// it asks for: its `unlockPlatform`, or by default the first platform of the
// previous world's endless tier (The Sprout Trail: 1000). Pure, so it can be
// unit-tested.

export interface WorldAccess {
  world: WorldContent;
  unlocked: boolean;
  // What opens a locked world: reach `platform` in `after`.
  needs: { after: WorldContent; platform: number } | null;
}

export function sortWorlds(worlds: readonly WorldContent[]): WorldContent[] {
  return [...worlds].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}

// The first platform of a world's endless tier, with its tiers' default sizes.
export function endlessStart(world: WorldContent): number {
  return world.tiers.filter((t) => !t.endless).reduce((sum, t) => sum + (t.platforms ?? 0), 0) + 1;
}

export function worldAccess(worlds: readonly WorldContent[], best: Readonly<Record<string, number>>): WorldAccess[] {
  const ordered = sortWorlds(worlds);
  const access: WorldAccess[] = [];
  ordered.forEach((world, i) => {
    if (i === 0) return access.push({ world, unlocked: true, needs: null });
    const after = ordered[i - 1];
    const platform = world.unlockPlatform ?? endlessStart(after);
    // In order: a world opens only after the one before it is open too.
    access.push({ world, unlocked: access[i - 1].unlocked && (best[after.id] ?? 0) >= platform, needs: { after, platform } });
  });
  return access;
}
