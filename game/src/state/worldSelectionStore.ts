import { allWorlds, GAME } from '../content/content';
import { worldAccess, type WorldAccess } from '../../../shared/src/content/worldOrder';
import { loadBestPlatforms } from './bestPlatformStore';
import { loadSelectedWorld, saveSelectedWorld } from './worldSelectionStorage';
import { allows } from './limitedPlay';

// Single source of truth for the selected world (owner, 2026-10-22). The choice is
// remembered locally (worldSelectionStorage.ts) and restored on the next visit. A
// first-time player, or a saved world that no longer exists or is locked, gets
// content/game.json startWorld (the first world, always open).

let chosen: string | null = loadSelectedWorld(allWorlds().map((w) => w.id));

// Every world in order, with whether it is open (from the saved bests). The limited play mode
// (owner, 2026-12-12) has the first world only.
export function worldsWithAccess(): WorldAccess[] {
  const all = worldAccess(allWorlds(), loadBestPlatforms(GAME.startWorld));
  return allows('otherWorlds') ? all : all.filter((a) => a.world.id === GAME.startWorld);
}

// The world to play and to pre-select.
export function getSelectedWorld(): string {
  return chosen && worldsWithAccess().some((a) => a.world.id === chosen && a.unlocked) ? chosen : GAME.startWorld;
}

// Select a world and remember it. If storage is unavailable, the choice still holds
// for this session.
export function setSelectedWorld(world: string): void {
  chosen = world;
  saveSelectedWorld(world);
}
