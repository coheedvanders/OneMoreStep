// API requests in the apps go through the phone's own networking (owner, 2026-12-12; server
// cost). A web view's fetch sends a CORS preflight before nearly every call, which the API is
// billed for as a second request; a native request has none. Only the API's calls come here:
// the game's own files still load through the web view.

export interface NativeRequest {
  url: string;
  method: string;
  headers: Record<string, string>;
  data?: string;
  responseType: 'text';
  connectTimeout: number;
  readTimeout: number;
}

export interface NativeResponse {
  status: number;
  headers: Record<string, string>;
  data: unknown;
}

// What fetch would answer for the same request. The plugin hands a JSON body over already
// parsed, so it is written out again for the generated clients, which read text. A request that
// gets no answer rejects, as fetch does.
export function nativeFetch(request: (options: NativeRequest) => Promise<NativeResponse>, timeoutMs: number) {
  return async (url: RequestInfo, init?: RequestInit): Promise<Response> => {
    const body = init?.body;
    const answer = await request({
      url: String(url),
      method: init?.method ?? 'GET',
      // The generated clients pass plain objects; their names are kept as written.
      headers: { ...((init?.headers ?? {}) as Record<string, string>) },
      ...(typeof body === 'string' ? { data: body } : {}),
      responseType: 'text',
      connectTimeout: timeoutMs,
      readTimeout: timeoutMs,
    });
    const headers = new Headers();
    for (const [name, value] of Object.entries(answer.headers ?? {})) {
      try {
        headers.append(name, value);
      } catch {
        // A name fetch wouldn't allow: not one the game reads.
      }
    }
    const text = typeof answer.data === 'string' ? answer.data : JSON.stringify(answer.data ?? null);
    const empty = answer.status === 204 || answer.status === 205 || answer.status === 304;
    return new Response(empty ? null : text, { status: answer.status, headers });
  };
}
