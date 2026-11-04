// The rules of the menu's Issues / Suggestions form (owner, 2026-11-04), with no DOM or API.
import type { ApiFailure } from './apiCall.ts';

// As the API counts: the text with spaces trimmed from its ends, in UTF-16 units, so the form
// never lets through what the API refuses. Not the celebration message's count (messageLength).
export function issueLength(text: string): number {
  return text.trim().length;
}

export function canSendIssue(text: string, sending: boolean, max: number): boolean {
  const length = issueLength(text);
  return !sending && length > 0 && length <= max;
}

export interface IssueFailureCopy {
  rateLimited: (minutes: number | null) => string;
  invalid: string;
  device: string;
  notFound: string;
}

// What to say for an answer that has its own message; null: the game's usual failure text.
export function issueFailureText(failure: ApiFailure, copy: IssueFailureCopy): string | null {
  if (failure.kind === 'rateLimited') return copy.rateLimited(failure.retryAfterMs === null ? null : Math.max(1, Math.ceil(failure.retryAfterMs / 60_000)));
  if (failure.kind === 'invalid') return copy.invalid;
  if (failure.kind === 'mismatch') return copy.device;
  if (failure.kind === 'notFound') return copy.notFound;
  return null;
}
