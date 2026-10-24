// Test-play helpers for the World Generator (owner, 2026-10-24; dev only): unlimited
// fast play, mana and double jumps, so a climb can be tried without earning them, and
// the collapse wave (#300+) switched off. The switches are remembered in localStorage
// and passed to the test-play run (ClimbSceneData `cheats`); a normal run never gets them.

export interface TestCheats {
  fastPlay: boolean;
  mana: boolean;
  doubleJumps: boolean;
  noCollapse: boolean;
}

const KEY = 'one-more-step:editor-cheats';
const NONE: TestCheats = { fastPlay: false, mana: false, doubleJumps: false, noCollapse: false };

export function loadCheats(): TestCheats {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (typeof value !== 'object' || value === null) return { ...NONE };
    const v = value as Record<string, unknown>;
    return { fastPlay: v.fastPlay === true, mana: v.mana === true, doubleJumps: v.doubleJumps === true, noCollapse: v.noCollapse === true };
  } catch {
    return { ...NONE };
  }
}

export function saveCheats(cheats: TestCheats): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(cheats));
  } catch {
    // Blocked storage: the switches last this page only.
  }
}
