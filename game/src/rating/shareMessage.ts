// The share sheet's message (owner, 2026-11-12; GAME_DESIGN §2 "Rating and sharing"): the
// player's best floor in the selected world when there is one. No imports, so it can be
// unit-tested (tests/shareMessage.test.ts).

export function shareMessage(best: number | null, copy: { withBest: string; noBest: string }, url: string): string {
  const has = best !== null && Number.isInteger(best) && best > 0;
  return (has ? copy.withBest.replace('{best}', String(best)) : copy.noBest).replace('{url}', url);
}

// A finished climb (owner, 2026-12-11). `top`: it was reached, otherwise an endless climb.
export interface Score {
  floors: number;
  time: string;
  where: string;
  top: boolean;
}

export function scoreMessage(score: Score, copy: { top: string; endless: string }, url: string): string {
  const words = score.top ? copy.top : copy.endless;
  // The name goes in last, so nothing in it is read as a place to fill.
  return words.replace('{floors}', String(score.floors)).replace('{time}', score.time).replace('{url}', url).replace('{where}', () => score.where);
}
