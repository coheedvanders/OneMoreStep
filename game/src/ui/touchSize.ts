// The < and > buttons' size in real millimetres (owner, 2026-10-31: bigger move buttons,
// sized for a large adult thumb; research in GAME_DESIGN.md §4). The game's 720 px fill
// the screen's width (Phaser.Scale.EXPAND), so a fixed game-px size is a different size
// in mm on every phone; this turns millimetres into game px for this screen. Browsers
// don't expose a screen's true density, so `cssPxPerMm` is an assumed phone average.
// Pure, no Phaser (tests/touchSize.test.ts).

export interface MoveButtonRules {
  mm: number; // the wanted size, both ways
  cssPxPerMm: number; // CSS px per real mm on phones (assumed)
  minPx: number; // never smaller than this (game px), e.g. on a desktop screen
}

// Game px for `mm` real millimetres, given the game px per CSS px (Phaser's displayScale).
export function mmToGamePx(mm: number, cssPxPerMm: number, gamePxPerCssPx: number): number {
  return mm * cssPxPerMm * gamePxPerCssPx;
}

// The move buttons' width and height (game px, whole): `mm` tall, and as wide as `mm`
// unless the row has less room (`maxWidth`, each button's share of it); never below `minPx`.
export function moveButtonSize(rules: MoveButtonRules, gamePxPerCssPx: number, maxWidth: number): { width: number; height: number } {
  const want = mmToGamePx(rules.mm, rules.cssPxPerMm, gamePxPerCssPx);
  const height = Math.round(Math.max(rules.minPx, want));
  const width = Math.round(Math.max(rules.minPx, Math.min(want, maxWidth)));
  return { width, height };
}
