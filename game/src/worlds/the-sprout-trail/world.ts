import type { WorldBehavior } from '../index';
import { FastPlayFx } from './fastPlayWind';

// The Sprout Trail's own behaviour (its content and art are in
// game/content/worlds/the-sprout-trail/world.json and assets/world/the-sprout-trail/):
// fast play turns the pet into a gust of wind (fastPlayWind.ts).
export const sproutTrail: WorldBehavior = {
  id: 'the-sprout-trail',
  fastPlayLook: (scene) => new FastPlayFx(scene),
};
