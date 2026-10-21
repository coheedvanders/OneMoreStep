import type { BackgroundTier } from '../systems/BackgroundController';

// Run loop (GAME_DESIGN.md §2 Core loop, Confirmed 2026-10-21): the camera only
// rises, a fall below the screen ends the run, one tap retries, the best height is
// saved, tier banners mark milestones, and reaching the top completes World 1.
// Values and wording marked TEMPORARY are development defaults for details that
// are still Open.
export const RUN = {
  // TEMPORARY: height counts the highest platform stood on, shown in metres.
  pxPerMetre: 100,
  // TEMPORARY: the run ends once the pet's body is wholly this far below the
  // screen's bottom edge (0 = as soon as it has left the screen).
  fallOutMargin: 0,
  // TEMPORARY: the game-over screen appears this long after the fall (≤ 1 s total,
  // Confirmed), and taps are ignored for a moment after it appears, so a tap that
  // was meant as a jump can't skip it.
  endScreenDelayMs: 350,
  retryGuardMs: 300,
  // TEMPORARY: tier banner timing.
  bannerFadeMs: 250,
  bannerHoldMs: 1400,
  // Tier names from GAME_DESIGN.md §8.
  tierNames: {
    starting: 'The Starting Tree',
    lower: 'The Lower Canopy',
    mid: 'The High Canopy',
    higher: 'The Cloudline',
    peak: 'The Vinebound Peak',
  } satisfies Record<BackgroundTier, string>,
  // TEMPORARY wording, except `retry` (Confirmed: TAP TO RETRY).
  copy: {
    gameOver: 'GAME OVER',
    complete: 'WORLD 1 COMPLETE',
    height: 'HEIGHT',
    best: 'BEST',
    newBest: 'NEW BEST!',
    reached: 'REACHED',
    retry: 'TAP TO RETRY',
    bestLine: 'BEST',
  },
} as const;
