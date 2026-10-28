import type { WorldContent } from './schema.ts';

// World order and unlocking (owner, 2026-10-22; GAME_DESIGN.md §1 "Worlds"). Worlds
// open in their world.json `order`. The first is always open; each later world opens
// once the world before it is open and the player's best there reaches the platform
// it asks for: its `unlockPlatform`, or by default the previous world's Peak, platform
// 1000. Pure, so it can be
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

// The platform to reach in a world to open the next one when the next doesn't set its
// own `unlockPlatform`: its Peak, platform 1000 (owner, 2026-10-22). (It was the first
// platform of the endless tier by the stages' default sizes, until the stages lost their
// sizes to the climbs, 2026-10-27.)
export const DEFAULT_UNLOCK_PLATFORM = 1000;
export function endlessStart(_world: WorldContent): number {
  return DEFAULT_UNLOCK_PLATFORM;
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
