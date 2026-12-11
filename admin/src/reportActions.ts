// Which decisions a report offers: only those that fit its reason and state.

export type ReportAction = 'dismiss' | 'replaceName' | 'clearMessage' | 'restore';

export interface ReportState {
  reason?: string;
  status?: string;
  isCurrentContent?: boolean;
  isHidden?: boolean;
}

export const OPEN_STATUS = 'Open';

export function actionsFor(report: ReportState): ReportAction[] {
  if (report.status !== OPEN_STATUS) return [];
  const actions: ReportAction[] = ['dismiss'];
  // Once the player has moved on, replacing or clearing would hit new content.
  if (report.isCurrentContent && (report.reason === 'USERNAME' || report.reason === 'CLIMB_NAME')) actions.push('replaceName');
  if (report.isCurrentContent && (report.reason === 'CELEBRATION_MESSAGE' || report.reason === 'ASSIST_MESSAGE')) actions.push('clearMessage');
  if (report.isHidden) actions.push('restore');
  return actions;
}

export const ACTIONS: Record<ReportAction, { label: string; explain: string; done: string; confirm: boolean }> = {
  dismiss: { label: 'Dismiss', explain: 'No action against the player. Shows the content again if it was hidden.', done: 'Dismissed.', confirm: false },
  replaceName: { label: 'Replace name', explain: 'Gives the player a generated name and frees the old one.', done: 'Name replaced.', confirm: true },
  clearMessage: { label: 'Clear message', explain: 'Removes the player’s message.', done: 'Message cleared.', confirm: true },
  restore: { label: 'Restore', explain: 'Shows the content again, and more reports of it can’t hide it.', done: 'Restored.', confirm: false },
};

// A climb's name is replaced by the same decision, on the climb instead of the player.
export const explainAction = (action: ReportAction, reason?: string): string =>
  action === 'replaceName' && reason === 'CLIMB_NAME' ? 'Gives the climb a plain name and frees the old one.' : ACTIONS[action].explain;
