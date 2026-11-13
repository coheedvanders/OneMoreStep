// Every request to the API goes through callApi. The generated clients throw only the
// parsed body when there is one, which loses the status and Retry-After, and they throw a
// SyntaxError on a body that isn't JSON. So each call gets its own `http` object (the
// clients' constructor argument) that notes them, and the outcome is worked out here.
// API Gateway's own errors have no `result`, so nothing assumes it exists.

export type ApiFailure =
  | { kind: 'invalid'; message: string | null; code?: string } // 400: fix the input, don't retry
  | { kind: 'mismatch' } // 403 DEVICE_MISMATCH: this device doesn't own the user
  | { kind: 'notFound'; code?: string } // 404: USER_NOT_FOUND, RUN_NOT_FOUND, or the gateway's own with no code
  | { kind: 'forbidden'; code: string } // any other 403 with an error code: a custom climb's PASS_WRONG and the like
  | { kind: 'taken' } // 409 USERNAME_TAKEN
  | { kind: 'deletionPending' } // 409 DELETION_PENDING: this device's old guest is still going. Wait; the name is fine
  | { kind: 'termsOutdated' } // 409 TERMS_VERSION_MISMATCH: show the current terms again
  | { kind: 'nothingToReport' } // 409 NOTHING_TO_REPORT: nothing to do
  | { kind: 'conflict'; code?: string } // any other 409: CONFLICT (changed meanwhile, try again), or a custom climb's NAME_TAKEN, INSUFFICIENT_TREATS and the like
  | { kind: 'rateLimited'; retryAfterMs: number | null } // 429
  | { kind: 'server' } // the server answered: 5xx or anything unexpected. Retry later
  | { kind: 'temporary' }; // no answer: offline, or a failure the browser hides (CORS, the gateway's throttling). Retry later

export type ApiResult<T> = { ok: true; value: T } | { ok: false; failure: ApiFailure };

export interface Http {
  fetch(url: RequestInfo, init?: RequestInit): Promise<Response>;
}

type FetchFn = (url: RequestInfo, init?: RequestInit) => Promise<Response>;

// Retry-After as seconds or a date. It can be missing: API Gateway's own throttling sends no
// CORS headers, so it looks like a failed request. The caller keeps its own backoff for that.
export function parseRetryAfter(value: string | null, now: number): number | null {
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return seconds >= 0 ? seconds * 1000 : null;
  const date = Date.parse(value);
  return Number.isNaN(date) ? null : Math.max(0, date - now);
}

export function classifyFailure(status: number | null, retryAfter: string | null, thrown: unknown, now: number): ApiFailure {
  const body = thrown as { message?: unknown; result?: { errorCode?: unknown } | null } | null;
  const code = typeof body?.result?.errorCode === 'string' ? body.result.errorCode : undefined;
  if (status === null) return { kind: 'temporary' };
  if (status === 429) return { kind: 'rateLimited', retryAfterMs: parseRetryAfter(retryAfter, now) };
  if (status === 400) return { kind: 'invalid', message: typeof body?.message === 'string' ? body.message : null, ...(code ? { code } : {}) };
  if (status === 413) return { kind: 'invalid', message: null, code: 'REQUEST_TOO_LARGE' };
  if (status === 404) return { kind: 'notFound', ...(code ? { code } : {}) };
  if (status === 403 && code === 'DEVICE_MISMATCH') return { kind: 'mismatch' };
  // A custom climb's PASS_WRONG, PASS_REQUIRED, NO_ACCESS, NOT_OWNER; the gateway's own 403 has no code.
  if (status === 403 && code) return { kind: 'forbidden', code };
  if (status === 409) {
    if (code === 'USERNAME_TAKEN') return { kind: 'taken' };
    if (code === 'DELETION_PENDING') return { kind: 'deletionPending' };
    if (code === 'TERMS_VERSION_MISMATCH') return { kind: 'termsOutdated' };
    if (code === 'NOTHING_TO_REPORT') return { kind: 'nothingToReport' };
    return { kind: 'conflict', ...(code ? { code } : {}) };
  }
  return { kind: 'server' };
}

export async function callApi<C, T>(makeClient: (http: Http) => C, fetchFn: FetchFn, use: (client: C) => Promise<T>, now: () => number = Date.now): Promise<ApiResult<T | null>> {
  let status: number | null = null;
  let retryAfter: string | null = null;
  const http: Http = {
    fetch: async (url, init) => {
      const response = await fetchFn(url, init);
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
