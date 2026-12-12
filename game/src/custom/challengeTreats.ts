// A challenge climb's treats (owner, 2026-12-12): the game scatters them, nobody places them. Every
// run has its own number of them, at random spots over the platforms. No Phaser, so it is tested.

import type { Climb, ClimbTreat } from '../../../shared/src/levels/climb.ts';
import { CUSTOM_CLIMBS } from '../config/customClimbConfig.ts';

export function challengeTreats(climb: Pick<Climb, 'platforms' | 'walls'>, rng: () => number, aboveSurface: number): ClimbTreat[] {
  const { min, max, trunkClear } = CUSTOM_CLIMBS.challengeTreats;
  const count = min + Math.floor(rng() * (max - min + 1));
  const shuffled = <T,>(list: T[]): T[] => {
    for (let k = list.length - 1; k > 0; k--) {
      const j = Math.floor(rng() * (k + 1));
      [list[k], list[j]] = [list[j], list[k]];
    }
    return list;
  };
  const inTrunk = (x: number, h: number) => climb.walls.some((w) => h >= w.bottomH && h <= w.topH && (w.faceX - x) * w.faceDir >= 0 && (w.faceX - x) * w.faceDir <= trunkClear);
  // Three spots a platform, in three rounds, so a platform gets a second only once all have one.
  const rounds: ClimbTreat[][] = [[], [], []];
  for (const platform of climb.platforms) {
    const h = Math.round(platform.h + aboveSurface);
    shuffled([0.2, 0.5, 0.8])
      .map((at) => ({ x: Math.round(platform.left + (platform.right - platform.left) * at), h }))
      .filter((spot) => !inTrunk(spot.x, spot.h))
      .forEach((spot, i) => rounds[i].push(spot));
  }
  return rounds.flatMap(shuffled).slice(0, count).sort((a, b) => a.h - b.h);
}
