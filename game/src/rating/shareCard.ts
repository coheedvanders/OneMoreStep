// What the picture shared with a message says
// (owner, 2027-01-02: a drawn score card; GAME_DESIGN §2 "Rating and sharing"). Only game facts go on it: a
// floor, a time, a world's or climb's name. Never a username, a code or a pass. No imports,
// so it can be unit-tested (tests/shareCard.test.ts); ui/shareImage.ts draws it.

export interface ShareCard {
  title: string;
  // The floor, large, with its word under it (null: a card without a number).
  floors: number | null;
  floorsWord: string;
  time: string | null;
  // The world or climb.
  where: string | null;
}

export interface ShareCardCopy {
  top: string;
  endless: string;
  best: string;
  challenge: string;
  help: string;
  treat: string;
  floor: string;
  floors: string;
}

const card = (copy: ShareCardCopy, title: string, where: string | null, floors: number | null = null, time: string | null = null): ShareCard => ({
  title,
  floors,
  floorsWord: floors === 1 ? copy.floor : copy.floors,
  time,
  where: where || null,
});

// A finished climb's score. `top`: it was reached, otherwise an endless climb.
export function scoreCard(copy: ShareCardCopy, score: { floors: number; time: string; where: string; top: boolean }): ShareCard {
  return card(copy, score.top ? copy.top : copy.endless, score.where, score.floors, score.time);
}

// The game's own share: the best floor when there is one.
export function gameCard(copy: ShareCardCopy, best: number | null, world: string): ShareCard {
  const has = best !== null && Number.isInteger(best) && best > 0;
  return has ? card(copy, copy.best, world, best) : card(copy, copy.challenge, world);
}

export const climbCard = (copy: ShareCardCopy, name: string): ShareCard => card(copy, copy.challenge, name);
export const helpCard = (copy: ShareCardCopy, world: string): ShareCard => card(copy, copy.help, world);
export const treatCard = (copy: ShareCardCopy): ShareCard => card(copy, copy.treat, null);
