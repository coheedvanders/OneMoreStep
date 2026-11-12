// The share sheet's message (owner, 2026-11-12; GAME_DESIGN §2 "Rating and sharing"): the
// player's best floor in the selected world when there is one. No imports, so it can be
// unit-tested (tests/shareMessage.test.ts).

export function shareMessage(best: number | null, copy: { withBest: string; noBest: string }, url: string): string {
  const has = best !== null && Number.isInteger(best) && best > 0;
  return (has ? copy.withBest.replace('{best}', String(best)) : copy.noBest).replace('{url}', url);
}
