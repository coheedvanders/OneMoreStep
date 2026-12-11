// Custom climbs as the Custom Challenge screen shows them (owner, 2026-11-13 and 2026-11-14). No game imports,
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

// ---- Phase 4 (owner, 2026-11-14): other players' climbs ----

type Playable = Pick<CustomClimbModel, 'isOwner' | 'hasAccess' | 'visibility' | 'pendingVersion' | 'playableVersion'>;

// What a climb's page offers: PLAY (the owner's version to play, or the live one for a player
// who entered), ENTER (a public climb not entered yet), PASS (a private one: its pass), or nothing
// (not playable yet).
export type ClimbAction = { kind: 'play'; version: number } | { kind: 'enter' } | { kind: 'pass' } | { kind: 'none' };

export function climbAction(climb: Playable): ClimbAction {
  if (climb.isOwner) {
    const version = versionToPlay(climb);
    return version === null ? { kind: 'none' } : { kind: 'play', version };
  }
  const version = climb.playableVersion ?? null;
  if (version === null) return { kind: 'none' };
  if (climb.hasAccess) return { kind: 'play', version };
  return climb.visibility === 'private' ? { kind: 'pass' } : { kind: 'enter' };
}

// A version's leaderboard is the Atlas board of `<climbId>-v<n>` (the API's rule).
export const boardWorldId = (climbId: string, version: number) => `${climbId}-v${version}`;

// The climb code a creator shares with the pass (owner, 2026-11-14; a link carries both, online/climbLink.ts):
// the climb's id in capitals. What a player types is read back leniently: any case, spaces
// dropped, the "u-" added if left out.
export const climbCode = (climbId: string) => climbId.toUpperCase();

export function readClimbCode(typed: string): string | null {
  const plain = typed.replace(/\s+/g, '').toLowerCase();
  const id = plain.startsWith('u-') ? plain : `u-${plain}`;
  return /^u-[a-z0-9]{4,40}$/.test(id) ? id : null;
}

// MINE: the player's pinned climbs in this world first, then their own (each once).
export function mineList(own: readonly CustomClimbModel[], pinned: readonly CustomClimbModel[], worldId: string): CustomClimbModel[] {
  const seen = new Set<string>();
  const out: CustomClimbModel[] = [];
  for (const climb of [...pinned, ...own]) {
    if (climb.baseWorldId !== worldId || !climb.climbId || seen.has(climb.climbId)) continue;
    seen.add(climb.climbId);
    out.push(climb);
  }
  return out;
}

// A custom climb's board id (`<climbId>-v<n>`). Its board follows the climb's access, so the game
// sends the player's ids with it; official boards go without (owner, 2026-11-12; API 2026-11-14).
export const isCustomBoard = (worldId: string) => /^u-[a-z0-9]+-v[1-9][0-9]*$/.test(worldId);
