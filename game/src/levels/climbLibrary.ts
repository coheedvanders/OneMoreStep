import { climbTypeOf, type Climb, type ClimbType } from '../../../shared/src/levels/climb';

// Every saved climb, from content/worlds/<world>/climb/<world>-<type>-climbNN.json
// (written by the World Builder through its dev server). Bundled with the game.
const files = import.meta.glob<{ default: Climb }>('../../content/worlds/*/climb/*.json', { eager: true });

function collect(source: Record<string, { default: Climb }>): Climb[] {
  return Object.values(source)
    .map((m) => m.default)
    .filter((c) => c && c.version === 1)
    .sort((a, b) => a.world.localeCompare(b.world) || climbTypeOf(a).localeCompare(climbTypeOf(b)) || a.id.localeCompare(b.id));
}

// Kept as one array object so a saved file updates it in place during development
// (Vite hot update) instead of reloading the page.
export const CLIMBS: Climb[] = collect(files);

// A world's climbs, of one type (atlas or endless) when given.
export function climbsFor(world: string, type?: ClimbType): Climb[] {
  return CLIMBS.filter((c) => c.world === world && (!type || climbTypeOf(c) === type));
}

if (import.meta.hot) {
  import.meta.hot.accept((next) => {
    if (!next) return;
    const fresh = (next as unknown as { CLIMBS: Climb[] }).CLIMBS;
    CLIMBS.splice(0, CLIMBS.length, ...fresh);
    window.dispatchEvent(new CustomEvent('climbs-changed'));
  });
}
