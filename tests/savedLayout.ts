// Test fixture (not a test file): The Sprout Trail's tiers with the stage sizes and
// hand-made intros its first saved climbs were laid out with (#1–100, #101–300,
// #301–600, #601–999, intros 20 / 15 / 15 / 20). Since 2026-10-27 a climb sets its own
// floors in the World Builder and world.json stages carry none, so the generator and
// checker tests need a layout of their own. It is fixed here (it used to be read from the
// saved atlas climb, which broke the tests when the owner regenerated that climb with
// other stage sizes, 2026-10-28).
import { readFileSync } from 'node:fs';
import { validateWorld, type WorldTier } from '../shared/src/content/schema.ts';

const WORLD_FILE = 'game/content/worlds/the-sprout-trail/world.json';
const read = (path: string) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));

// Floors and hand-made intro per tier id; the endless tier keeps its own.
const LAYOUT: Readonly<Record<string, { platforms: number; manualIntro: number }>> = {
  starting: { platforms: 100, manualIntro: 20 },
  lower: { platforms: 200, manualIntro: 15 },
  mid: { platforms: 300, manualIntro: 15 },
  higher: { platforms: 399, manualIntro: 20 },
};

export function withSavedLayout(tiers: readonly WorldTier[]): WorldTier[] {
  return tiers.map((t) => (LAYOUT[t.id] ? { ...t, ...LAYOUT[t.id] } : { ...t }));
}

// The world as saved, with that layout.
export function savedWorld() {
  const world = validateWorld(read(WORLD_FILE), WORLD_FILE);
  return { ...world, tiers: withSavedLayout(world.tiers) };
}
