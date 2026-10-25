// Progress toward the previous best (owner, 2026-10-24; the "floors to best" badge
// above the pet). `bestAtStart` is the record captured when the run began
// (RunState.bestAtStart), so the target never moves up while this run sets a new one.
// Pure, no Phaser, so it can be unit-tested (tests/bestProgress.test.ts).

export type BestProgress =
  | { kind: 'none' } // no previous best (a first run, or a practice run)
  | { kind: 'toGo'; floors: number } // floors left to reach the previous best
  | { kind: 'tied' } // standing exactly on the previous best
  | { kind: 'beaten' }; // above it: a new record

export function bestProgress(bestAtStart: number | null, current: number): BestProgress {
  if (bestAtStart === null || bestAtStart <= 0) return { kind: 'none' };
  const floors = Math.max(0, bestAtStart - current);
  if (floors > 0) return { kind: 'toGo', floors };
  return current === bestAtStart ? { kind: 'tied' } : { kind: 'beaten' };
}
