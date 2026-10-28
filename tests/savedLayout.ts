// Test fixture (not a test file): The Sprout Trail's tiers with the stage sizes and
// hand-made intros its saved climbs were laid out with (#1–100, #101–300, #301–600,
// #601–999, intros 20 / 15 / 15 / 20), read from its saved atlas climb's plan. Since
// 2026-10-27 a climb sets its own floors in the World Generator and world.json stages
// carry none, so the generator and checker tests take this layout from a real climb.
import { readFileSync } from 'node:fs';
import { validateWorld, type WorldTier } from '../shared/src/content/schema.ts';
import type { TierPlan } from '../shared/src/levels/climb.ts';

const WORLD_FILE = 'game/content/worlds/the-sprout-trail/world.json';
const CLIMB_FILE = 'game/content/worlds/the-sprout-trail/climb/the-sprout-trail-atlas-climb01.json';
const read = (path: string) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));

export function withSavedLayout(tiers: readonly WorldTier[]): WorldTier[] {
  const plan = (read(CLIMB_FILE) as { plan: TierPlan[] }).plan;
  return tiers.map((t) => {
    const p = plan.find((x) => x.tier === t.id);
    if (!p) return { ...t };
    const manual = p.ranges.find((r) => r.mode === 'manual');
    return { ...t, platforms: p.to - p.from + 1, manualIntro: manual ? manual.to - manual.from + 1 : 0 };
  });
}

// The world as saved, with that layout.
export function savedWorld() {
  const world = validateWorld(read(WORLD_FILE), WORLD_FILE);
  return { ...world, tiers: withSavedLayout(world.tiers) };
}
