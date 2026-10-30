// The Falling start and Falling stop lines (owner, 2026-10-30: "put a line where the
// falling of platforms is going to start", and a stop line, "a breathing room for
// players"). Placed by hand in the World Builder at a height (px above the base), across
// the whole width. From the bottom up they go start, stop, start, stop…: the platforms
// from a start line up to the next stop line (or up for good when none follows) are a
// falling stretch, taken by the collapse wave (collapse.ts) once the pet passes the start
// line. A climb with any line has no automatic start (COLLAPSE_WAVE.from); the endless
// random floors past its hand-made ones keep it. Pure, no Phaser (tests/fallLines.test.ts).

export type FallLineKind = 'start' | 'stop';
export const FALL_LINE_KINDS: readonly FallLineKind[] = ['start', 'stop'];

export interface FallLine {
  kind: FallLineKind;
  h: number;
}

// Heights [from, to) where platforms fall (`to` Infinity: up for good).
export interface FallStretch {
  from: number;
  to: number;
}

export function sortedLines(lines: readonly FallLine[]): FallLine[] {
  return [...lines].sort((a, b) => a.h - b.h);
}

// Problems with a climb's lines, or [] if each is a start or stop at a whole height and,
// from the bottom up, they go start, stop, start, stop… with no two at the same height.
export function fallLineProblems(lines: readonly unknown[]): string[] {
  const problems: string[] = [];
  lines.forEach((l, i) => {
    const line = l as Partial<FallLine> | null;
    if (!line || typeof line !== 'object') return problems.push(`fallLines[${i}] should be an object`);
    if (!FALL_LINE_KINDS.includes(line.kind as FallLineKind)) problems.push(`fallLines[${i}].kind should be "start" or "stop"`);
    if (typeof line.h !== 'number' || !Number.isFinite(line.h)) problems.push(`fallLines[${i}].h should be a height`);
  });
  if (problems.length) return problems;
  sortedLines(lines as FallLine[]).forEach((line, i, all) => {
    const expected: FallLineKind = i % 2 === 0 ? 'start' : 'stop';
    if (line.kind !== expected) problems.push(`the line at height ${line.h} should be a ${expected} line (from the bottom up: start, stop, start, stop…)`);
    if (i > 0 && all[i - 1].h === line.h) problems.push(`two lines at height ${line.h}`);
  });
  return problems;
}

export function fallStretches(lines: readonly FallLine[]): FallStretch[] {
  const stretches: FallStretch[] = [];
  for (const line of sortedLines(lines)) {
    if (line.kind === 'start') stretches.push({ from: line.h, to: Infinity });
    else if (stretches.length && stretches[stretches.length - 1].to === Infinity) stretches[stretches.length - 1].to = line.h;
  }
  return stretches;
}

export function inFallStretch(h: number, stretches: readonly FallStretch[]): boolean {
  return stretches.some((s) => h >= s.from && h < s.to);
}

// Whether the collapse wave takes platform n (its top at h) of a climb with `handFloors`
// hand-made floors and these lines: without lines, or past the hand-made floors (the
// endless random ones), from its automatic start `autoFrom` up; else inside a stretch.
export function waveTakes(n: number, h: number, handFloors: number, lines: readonly FallLine[], stretches: readonly FallStretch[], autoFrom: number): boolean {
  if (!lines.length || n > handFloors) return n >= autoFrom;
  return inFallStretch(h, stretches);
}

// The lines a rise from `belowH` (exclusive) to `toH` passes, lowest first.
export function linesPassed(lines: readonly FallLine[], belowH: number, toH: number): FallLine[] {
  return sortedLines(lines).filter((l) => l.h > belowH && l.h <= toH);
}

// The notice a rise shows: a start line's ("Platforms starting falling. . .") or a stop
// line's (owner, 2026-10-31: show that platform falling has stopped); passing several at
// once shows the highest one's, the state the pet is in now. Null when it passes none.
export function noticePassed(lines: readonly FallLine[], belowH: number, toH: number): FallLineKind | null {
  const passed = linesPassed(lines, belowH, toH);
  return passed.length ? passed[passed.length - 1].kind : null;
}
