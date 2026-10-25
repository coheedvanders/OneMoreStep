import type Phaser from 'phaser';
import { sproutTrail } from './the-sprout-trail/world';

// The worlds' own code (owner, 2026-10-25: one folder per world, worlds/<id>/world.ts,
// so a world's code never tangles with the shared rules). A world is mostly content
// (game/content/worlds/<id>/world.json and its art); its folder holds only what its own
// code does differently. A world that is only content gets the default behaviour.

// Fast play's look in a world (each world shows it its own way, GAME_DESIGN §2).
export type FastPlayPhaseLook = 'active' | 'exhausted' | null;
export interface FastPlayLookFx {
  // A dash from the pet's centre at `from` to its centre at `to`.
  dash(now: number, from: { x: number; y: number }, to: { x: number; y: number }): void;
  // Each frame: the pet's body centre and top, the phase to show, the time left as a share.
  update(now: number, x: number, y: number, top: number, look: FastPlayPhaseLook, fraction: number): void;
}

export interface WorldBehavior {
  id: string;
  fastPlayLook(scene: Phaser.Scene): FastPlayLookFx;
}

const WORLDS: Record<string, WorldBehavior> = { [sproutTrail.id]: sproutTrail };

// A world's behaviour; a world without a code folder plays with The Sprout Trail's (the
// first world's) for now.
export function worldBehavior(id: string): WorldBehavior {
  return WORLDS[id] ?? { ...sproutTrail, id };
}
