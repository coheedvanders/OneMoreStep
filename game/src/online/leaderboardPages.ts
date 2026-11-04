// A leaderboard's loaded pages and what the "your rank" bar says about them (owner,
// 2026-11-04; GAME_DESIGN.md §2). No DOM or API here. The API has no rank lookup, by the owner's
// choice, so nothing about a player's rank is known beyond the pages already loaded.

export interface BoardEntry {
  userId?: string | null;
  rank?: number;
}

export interface BoardPage<E> {
  entries?: E[] | null;
  nextCursor?: string | null;
}

export interface BoardPages<E> {
  entries: E[];
  // Only this says whether there's more: a page can be short, or empty, and still have a next one.
  nextCursor: string | null;
  // The highest rank the API has sent, kept when a repeated row is dropped.
  lastRank: number;
}

export function emptyPages<E>(): BoardPages<E> {
  return { entries: [], nextCursor: null, lastRank: 0 };
}

// Adds a page. A cursor is a position, so someone improving meanwhile can repeat a player: the
// first copy stays (owner, 2026-11-04), and ranks stay as the API sent them, gaps and all.
export function addPage<E extends BoardEntry>(pages: BoardPages<E>, page: BoardPage<E> | null | undefined): { pages: BoardPages<E>; added: E[] } {
  const seen = new Set(pages.entries.flatMap((entry) => (entry.userId ? [entry.userId] : [])));
  const added: E[] = [];
  let lastRank = pages.lastRank;
  for (const entry of page?.entries ?? []) {
    lastRank = Math.max(lastRank, entry.rank ?? 0);
    if (entry.userId) {
      if (seen.has(entry.userId)) continue;
      seen.add(entry.userId);
    }
    added.push(entry);
  }
  return { pages: { entries: [...pages.entries, ...added], nextCursor: page?.nextCursor ?? null, lastRank }, added };
}

// The bar under the list: the player's own row if it's loaded (shown while that row is out of
// view), otherwise a line that guesses nothing. `null`: no guest, or nothing on the board at all.
export type RankBar<E> = { entry: E } | { line: 'notLoaded' | 'notInTop' | 'notOnBoard' } | null;

export function rankBar<E extends BoardEntry>(pages: BoardPages<E>, me: string | null | undefined, top: number): RankBar<E> {
  if (!me) return null;
  if (pages.entries.length === 0 && !pages.nextCursor) return null;
  const entry = pages.entries.find((e) => e.userId === me);
  if (entry) return { entry };
  if (pages.nextCursor) return { line: 'notLoaded' };
  return { line: pages.lastRank >= top ? 'notInTop' : 'notOnBoard' };
}

// The player's own details as a change just returned them. The API caches a board's pages for
// about 30 seconds (2026-11-04), so for a while a board can hold the old ones.
export interface MyDetails {
  userId?: string;
  username?: string | null;
  celebrationMessage?: string | null;
  profilePictureRef?: string | null;
  countryCode?: string | null;
}

export interface MyChange {
  details: MyDetails;
  at: number;
}

// The player's own row with their recent change over it. Rank and score stay the API's. The
// board's own values come back after keepMs, so a name hidden later doesn't stay up here. A null
// is a value (a message removed), and a field the response didn't have keeps the board's.
export function withMyChange<E extends BoardEntry & MyDetails>(entry: E, me: string | null | undefined, change: MyChange | null, now: number, keepMs: number): E {
  if (!change || !me || entry.userId !== me || change.details.userId !== me) return entry;
  if (now - change.at >= keepMs) return entry;
  const { username, celebrationMessage, profilePictureRef, countryCode } = change.details;
  return {
    ...entry,
    ...(username !== undefined ? { username } : {}),
    ...(celebrationMessage !== undefined ? { celebrationMessage } : {}),
    ...(profilePictureRef !== undefined ? { profilePictureRef } : {}),
    ...(countryCode !== undefined ? { countryCode } : {}),
  };
}
