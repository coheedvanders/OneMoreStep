// The preset reactions left with a custom climb's rating (owner, 2026-11-14; custom climbs'
// Phase 5): emotes as words and lines from Adventure 1, stored by id. The list is
// game/content/reactions.json (tests/reactions.test.ts checks it against the API's ids).

export interface Reaction {
  emoji: string;
  id: string;
  // Who says it ('' for an emote).
  who: string;
  text: string;
}

const FILES = import.meta.glob<{ reactions?: Reaction[] }>('../../content/reactions.json', { eager: true, import: 'default' });

export const REACTIONS: readonly Reaction[] = Object.values(FILES)[0]?.reactions ?? [];

export function reactionById(id: string | null | undefined): Reaction | undefined {
  return id ? REACTIONS.find((r) => r.id === id) : undefined;
}

// A climb's reaction counts, most first (then in the list's order); ids the game doesn't know are left out.
export function reactionCounts(counts: Record<string, number> | null | undefined): { reaction: Reaction; count: number }[] {
  return REACTIONS.map((reaction) => ({ reaction, count: counts?.[reaction.id] ?? 0 }))
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count);
}
