import { sproutTrail } from './the-sprout-trail/world';

// The worlds' own code (owner, 2026-10-25: one folder per world, worlds/<id>/world.ts,
// so a world's code never tangles with the shared rules). A world is mostly content
// (game/content/worlds/<id>/world.json and its art); its folder holds only what its own
// code does differently. A world that is only content gets the default behaviour.

// Nothing differs in code between worlds yet: the wind look that was The Sprout Trail's
// fast play is Choco's ultimate since 2026-10-25 (pets/choco/). A world's own code goes
// here when one needs it.
export interface WorldBehavior {
  id: string;
}

const WORLDS: Record<string, WorldBehavior> = { [sproutTrail.id]: sproutTrail };

// A world's behaviour; a world without a code folder plays with The Sprout Trail's (the
// first world's) for now.
export function worldBehavior(id: string): WorldBehavior {
  return WORLDS[id] ?? { ...sproutTrail, id };
}
