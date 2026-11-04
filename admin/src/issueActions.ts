// Which actions an issue or suggestion offers. A resolved one can't be reopened, but it can still
// be deleted, because it may hold personal details until it expires.

export type IssueStatus = 'Open' | 'Resolved';

export const ISSUE_STATUSES: IssueStatus[] = ['Open', 'Resolved'];

export type IssueAction = 'resolve' | 'delete';

export function issueActionsFor(status: string | undefined): IssueAction[] {
  return status === 'Open' ? ['resolve', 'delete'] : ['delete'];
}
