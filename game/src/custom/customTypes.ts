// What moves between the Custom Challenge screen and ClimbScene for custom climbs
// (owner, 2026-11-13).

// A custom climb played for real: its run goes on this version's board.
export interface CustomPlay {
  climbId: string;
  version: number;
  boardWorldId: string;
  // The climb's name, for its board at the game over.
  name?: string;
}

// Back to the Custom Challenge screen after a custom climb or a test-play.
export interface CustomReturn {
  // A test-play's draft: the maker opens on it again.
  draftId?: string;
  // …in its builder (a test-play left before the top).
  build?: boolean;
  // TRY IT was cleared from the bottom: its certificate.
  certificate?: { floors: number; time: string };
  // A custom climb reached its top.
  cleared?: boolean;
  // Which one (played for real), so the screen opens its page to rate it (Phase 5).
  climbId?: string;
  // …or opened by its link or QR: just its page.
  open?: boolean;
  name?: string;
  // A cleared climb's score, to share from its page.
  score?: import('../rating/shareMessage').Score;
}
