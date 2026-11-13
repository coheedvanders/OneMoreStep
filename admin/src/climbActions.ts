// The owner's review of public custom climbs (owner, 2026-11-12): approve lists the climb; reject
// sends it back to private. The words each decision uses. Nothing here calls the API.

export type ClimbDecision = 'approve' | 'reject';

export const CLIMB_DECISIONS: ClimbDecision[] = ['approve', 'reject'];

export const CLIMB_DECISION_WORDS: Record<ClimbDecision, { button: string; confirm: string; done: string; explain: string }> = {
  approve: {
    button: 'Approve…',
    confirm: 'Yes, approve and list it',
    done: 'Approved. It is now in the public lists and search.',
    explain: 'Its waiting version becomes the one players play, and the climb is listed.',
  },
  reject: {
    button: 'Reject…',
    confirm: 'Yes, reject it',
    done: 'Rejected. It went back to private with a new pass; its creator sees it wasn’t approved.',
    explain: 'It goes back to private: still playable by its creator and anyone with its new pass, never listed.',
  },
};
