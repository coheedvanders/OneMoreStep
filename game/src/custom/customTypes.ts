// What moves between world selection, the Custom panel and ClimbScene for custom climbs
// (owner, 2026-11-13).

// A custom climb played for real: its run goes on this version's board.
export interface CustomPlay {
  climbId: string;
  version: number;
  boardWorldId: string;
}

// Where world selection reopens the Custom panel after a custom climb or a test-play.
export interface CustomReturn {
  tab: 'mine' | 'make';
  draftId?: string;
  // A custom climb reached its top.
  cleared?: boolean;
}
