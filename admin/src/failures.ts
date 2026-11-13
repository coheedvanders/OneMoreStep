// Every request goes through callAdmin. The generated client throws only the parsed body when
// there is one, which loses the status and Retry-After, and a SyntaxError on a body that isn't
// JSON. So each call gets its own `http` object (the client's constructor argument) that notes
// them. Messages are the app's own words only: nothing here repeats a request, its headers or
// what came back.

export type FailureKind =
  | 'unauthorized' // 401: the key or MAC is wrong. Go to settings and stop asking
  | 'rateLimited' // 429: wait
  | 'closed' // 409 REPORT_CLOSED: refresh the list
  | 'contentChanged' // 409 REPORT_CONTENT_CHANGED: offer dismiss
  | 'notHidden' // 409 REPORT_NOT_HIDDEN
  | 'notFound' // 404 REPORT_NOT_FOUND, USER_NOT_FOUND or ISSUE_NOT_FOUND
  | 'invalid' // 400 VALIDATION_FAILED
  | 'server' // 5xx, or an answer not expected
  | 'network'; // no answer: offline, CORS, or API Gateway's throttling, which the browser hides

export interface AdminFailure {
  kind: FailureKind;
  code: string | null;
  retryAfterMs: number | null;
  text: string;
}

export type AdminResult<T> = { ok: true; value: T } | { ok: false; failure: AdminFailure };

export interface Http {
  fetch(url: RequestInfo, init?: RequestInit): Promise<Response>;
}

type FetchFn = (url: RequestInfo, init?: RequestInit) => Promise<Response>;

// Retry-After as seconds or a date.
export function parseRetryAfter(value: string | null, now: number): number | null {
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return seconds >= 0 ? seconds * 1000 : null;
  const date = Date.parse(value);
  return Number.isNaN(date) ? null : Math.max(0, date - now);
}

// The parsed body the client threw, or the raw text of its SwaggerException for a status it
// wasn't told about.
function errorCodeOf(thrown: unknown): string | null {
  const body = thrown as { result?: { errorCode?: unknown } | null; response?: unknown } | null;
  if (typeof body?.result?.errorCode === 'string') return body.result.errorCode;
  if (typeof body?.response !== 'string') return null;
  try {
    const parsed = JSON.parse(body.response) as { result?: { errorCode?: unknown } | null } | null;
    return typeof parsed?.result?.errorCode === 'string' ? parsed.result.errorCode : null;
  } catch {
    return null;
  }
}

function waitWords(retryAfterMs: number | null): string {
  return retryAfterMs === null ? 'Wait a little and try again.' : `Wait ${Math.ceil(retryAfterMs / 1000)} seconds and try again.`;
}

export function classifyFailure(status: number | null, retryAfter: string | null, thrown: unknown, now: number): AdminFailure {
  const code = status === null ? null : errorCodeOf(thrown);
  const failure = (kind: FailureKind, text: string, retryAfterMs: number | null = null): AdminFailure => ({ kind, code, retryAfterMs, text });
  if (status === null) return failure('network', 'No answer from the API. This can be no connection, API Gateway throttling, or a CORS problem (the app must run at exactly http://localhost:4175).');
  if (status === 401) return failure('unauthorized', 'The key or MAC address is missing or wrong (the API doesn’t say which). Checks have stopped until you save them again.');
  if (status === 429) {
    const wait = parseRetryAfter(retryAfter, now);
    return failure('rateLimited', `Too many failed attempts from this address. The right values keep working. ${waitWords(wait)}`, wait);
  }
  if (status === 400) return failure('invalid', 'The API refused this: a bad report ID, player ID, issue ID, status, page, cursor or actor, or an action that doesn’t fit the report’s reason.');
  if (status === 404) return failure('notFound', code === 'USER_NOT_FOUND' ? 'No such player.' : code === 'REPORT_NOT_FOUND' ? 'No such report.' : code === 'ISSUE_NOT_FOUND' ? 'No such issue.' : code === 'CLIMB_NOT_FOUND' ? 'This climb is gone: its creator removed it or deleted their data.' : 'Not found.');
  if (status === 409) {
    if (code === 'REPORT_CLOSED') return failure('closed', 'A decision has already been made on this report. The list has been refreshed.');
    if (code === 'NOT_IN_REVIEW') return failure('closed', 'This climb isn’t waiting for review any more: decided already, or its creator made it private.');
    if (code === 'REPORT_CONTENT_CHANGED') return failure('contentChanged', 'The player no longer has the reported text, so there’s nothing to replace or clear. Dismiss it instead.');
    if (code === 'REPORT_NOT_HIDDEN') return failure('notHidden', 'This content isn’t hidden, so there’s nothing to restore.');
    return failure('server', 'The API reported a conflict. Refresh and try again.');
  }
  if (status === 503) return failure('server', `The API is unavailable for a moment. ${waitWords(parseRetryAfter(retryAfter, now))}`, parseRetryAfter(retryAfter, now));
  if (status >= 500) return failure('server', 'The API hit an unexpected error. Try again.');
  return failure('server', `The API gave an answer this app didn’t expect (status ${status}).`);
}

export async function callAdmin<C, T>(makeClient: (http: Http) => C, fetchFn: FetchFn, use: (client: C) => Promise<T>, now: () => number = Date.now): Promise<AdminResult<T | null>> {
  let status: number | null = null;
  let retryAfter: string | null = null;
  const http: Http = {
    fetch: async (url, init) => {
      // Player text and the headers stay out of the browser's own cache, and no cookies go.
      const response = await fetchFn(url, { ...init, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' });
      status = response.status;
      retryAfter = response.headers.get('Retry-After');
      return response;
    },
  };
  try {
    // A generated client resolves null for a 200 or 204 it wasn't told to expect.
    return { ok: true, value: await use(makeClient(http)) };
  } catch (thrown) {
    return { ok: false, failure: classifyFailure(status, retryAfter, thrown, now()) };
  }
}
