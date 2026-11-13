// The player's own custom climbs as MY CLIMBS shows them (owner, 2026-11-13). No game imports,
// so it can be unit-tested (tests/customClimbs.test.ts).
import type { CustomClimbModel } from '../../../shared/src/services/OperationService.ts';

export type MyClimbState = 'pending' | 'review' | 'rejected' | 'live';

// Which version the owner plays: the one waiting for their clear, else the live one. A version
// waiting for review can't take runs, so it has no PLAY.
export function versionToPlay(climb: Pick<CustomClimbModel, 'pendingVersion' | 'playableVersion'>): number | null {
  return climb.pendingVersion ?? climb.playableVersion ?? null;
}

export function climbState(climb: Pick<CustomClimbModel, 'pendingVersion' | 'reviewVersion' | 'playableVersion' | 'isRejected'>): MyClimbState {
  if (climb.pendingVersion != null) return 'pending';
  if (climb.reviewVersion != null) return 'review';
  if (climb.isRejected && climb.playableVersion == null) return 'rejected';
  return climb.playableVersion != null ? 'live' : 'pending';
}
