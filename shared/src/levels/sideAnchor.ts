// The side anchor (owner, 2026-10-26): a branch growing from the screen's side. The
// first time the pet lands on one it may shake something loose: a falling leaf, a
// floating mote (both the world's ambient objects, worth mana when touched) or a little
// ultimate charge; otherwise "nothing here". Pure, no Phaser (tests/sideAnchor.test.ts);
// the chances are SIDE_ANCHOR in platformConfig.ts.

export type SpitKind = 'falling' | 'floating' | 'ultimate';

export interface SpitChances {
  falling: number;
  floating: number;
  ultimate: number; // the rest of 1 is nothing
}

// What a roll in [0, 1) shakes loose: each kind takes its share of [0, 1) in turn,
// ultimate first (owner: "just 10%"), then the ambients; past them, nothing (null).
export function spitFor(roll: number, c: SpitChances): SpitKind | null {
  let at = roll;
  for (const kind of ['ultimate', 'falling', 'floating'] as const) {
    if (at < c[kind]) return kind;
    at -= c[kind];
  }
  return null;
}

// Where a side anchor's walkable surface lies for a given surface width: the art's bare
// end (its bbox's left edge) touches the left or right edge of the world, mirrored on
// the right, or `edgeX`, the face of a wallbounce it grows from (owner, 2026-10-28). `art`
// is the world's side-anchor art (bbox and surfaceX in source px).
export function anchorSpan(side: 'left' | 'right', width: number, art: { bbox: readonly number[]; surfaceX: readonly number[] }, worldWidth: number, edgeX?: number): { left: number; right: number } {
  const scale = width / (art.surfaceX[1] - art.surfaceX[0]);
  const gap = (art.surfaceX[0] - art.bbox[0]) * scale;
  const edge = edgeX ?? (side === 'left' ? 0 : worldWidth);
  return side === 'left' ? { left: edge + gap, right: edge + gap + width } : { left: edge - gap - width, right: edge - gap };
}

// The stretch of a side anchor the pet can stand on (owner, 2026-11-02: no gap at the end
// it grows from, and a landing that reaches the leaves holds): art.solidX around the
// climb's surface at the art's scale, mirrored on the right.
export function anchorSolid(p: { left: number; right: number; anchor: 'left' | 'right' }, art: { surfaceX: readonly number[]; solidX: readonly number[] }): { left: number; right: number } {
  const scale = (p.right - p.left) / (art.surfaceX[1] - art.surfaceX[0]);
  const back = (art.surfaceX[0] - art.solidX[0]) * scale;
  const out = (art.solidX[1] - art.surfaceX[1]) * scale;
  return p.anchor === 'left' ? { left: p.left - back, right: p.right + out } : { left: p.left - out, right: p.right + back };
}

// Whether a side anchor grows from the world's edge rather than a trunk's face: its bare
// end, at the art's scale, lands on the edge (within rounding).
export function growsFromWorldEdge(p: { left: number; right: number; anchor: 'left' | 'right' }, art: { bbox: readonly number[]; surfaceX: readonly number[] }, worldWidth: number): boolean {
  const flush = anchorSpan(p.anchor, p.right - p.left, art, worldWidth);
  return Math.abs(flush.left - p.left) <= 2;
}
