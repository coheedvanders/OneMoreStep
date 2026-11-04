// The admin app's error mapping and polling, with a fake client: nothing here calls the API.
// Node's type stripping can't load the generated client, so these copy how it answers: it
// throws the parsed body for a status it knows, a SwaggerException with the raw text for one
// it doesn't, and a SyntaxError for a body that isn't JSON.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { callAdmin, classifyFailure, parseRetryAfter, type AdminFailure, type Http } from '../admin/src/failures.ts';
import { Poller } from '../admin/src/poller.ts';

const body = (errorCode: string) => ({ isSuccess: false, message: 'server words', result: { errorCode } });
const kindOf = (status: number | null, code?: string) => classifyFailure(status, null, code ? body(code) : new Error('x'), 0).kind;

test('each API error maps to what the app should do', () => {
  assert.equal(kindOf(401, 'UNAUTHORIZED'), 'unauthorized');
  assert.equal(kindOf(429, 'RATE_LIMITED'), 'rateLimited');
  assert.equal(kindOf(400, 'VALIDATION_FAILED'), 'invalid');
  assert.equal(kindOf(404, 'REPORT_NOT_FOUND'), 'notFound');
  assert.equal(kindOf(404, 'USER_NOT_FOUND'), 'notFound');
  assert.equal(kindOf(409, 'REPORT_CLOSED'), 'closed');
  assert.equal(kindOf(409, 'REPORT_CONTENT_CHANGED'), 'contentChanged');
  assert.equal(kindOf(409, 'REPORT_NOT_HIDDEN'), 'notHidden');
  assert.equal(kindOf(409, 'SOMETHING_NEW'), 'server');
  assert.equal(kindOf(500, 'INTERNAL_ERROR'), 'server');
  assert.equal(kindOf(503, 'SERVICE_UNAVAILABLE'), 'server');
  assert.equal(kindOf(403), 'server');
  assert.equal(kindOf(null), 'network');
});

test('a network failure says what it can mean, not a blank', () => {
  const text = classifyFailure(null, null, new TypeError('Failed to fetch'), 0).text;
  for (const word of ['connection', 'throttling', 'CORS', 'http://localhost:4175']) assert.ok(text.includes(word), word);
});

test('404s say which, and messages use no words from the server', () => {
  assert.match(classifyFailure(404, null, body('USER_NOT_FOUND'), 0).text, /player/);
  assert.match(classifyFailure(404, null, body('REPORT_NOT_FOUND'), 0).text, /report/);
  for (const status of [400, 401, 404, 409, 429, 500, 503]) assert.ok(!classifyFailure(status, null, body('X'), 0).text.includes('server words'), String(status));
});

test('the code is read from the raw text when the client wasn’t told about the status', () => {
  const swagger = { message: 'An unexpected server error occurred.', status: 409, response: JSON.stringify(body('REPORT_CLOSED')), result: null };
  assert.equal(classifyFailure(409, null, swagger, 0).kind, 'closed');
  assert.equal(classifyFailure(409, null, { response: 'not json' }, 0).kind, 'server');
});

test('Retry-After: seconds, a date, nothing or nonsense', () => {
  assert.equal(parseRetryAfter('30', 0), 30_000);
  assert.equal(parseRetryAfter(new Date(5000).toUTCString(), 1000), 4000);
  assert.equal(parseRetryAfter(null, 0), null);
  assert.equal(parseRetryAfter('soon', 0), null);
  assert.equal(parseRetryAfter('-1', 0), null);
  const failure = classifyFailure(429, '12', body('RATE_LIMITED'), 0);
  assert.equal(failure.retryAfterMs, 12_000);
  assert.match(failure.text, /12 seconds/);
});

function fakeFetch(status: number, text: string, headers: Record<string, string> = {}) {
  const seen: (RequestInit | undefined)[] = [];
  const fetchFn = async (_url: RequestInfo, init?: RequestInit) => {
    seen.push(init);
    return new Response(status === 204 ? null : text, { status, headers });
  };
  return { fetchFn, seen };
}

// Reads the body and answers as the generated client does.
const fakeClient = (http: Http) => ({
  get: async () => {
    const response = await http.fetch('https://api.test/x', { method: 'GET', headers: { 'X-Admin-Key': 'k' } });
    const parsed: unknown = JSON.parse(await response.text());
    if (response.status !== 200) throw parsed;
    return parsed;
  },
});

test('callAdmin gives the value, and asks the browser not to cache or send cookies', async () => {
  const { fetchFn, seen } = fakeFetch(200, '{"result":1}');
  const answer = await callAdmin(fakeClient, fetchFn, (client) => client.get());
  assert.deepEqual(answer, { ok: true, value: { result: 1 } });
  assert.equal(seen[0]?.cache, 'no-store');
  assert.equal(seen[0]?.credentials, 'omit');
  assert.equal(seen[0]?.referrerPolicy, 'no-referrer');
  assert.deepEqual(seen[0]?.headers, { 'X-Admin-Key': 'k' });
});

test('callAdmin keeps the status and Retry-After, even with a body that isn’t JSON', async () => {
  const known = await callAdmin(fakeClient, fakeFetch(429, JSON.stringify(body('RATE_LIMITED')), { 'Retry-After': '7' }).fetchFn, (client) => client.get());
  assert.ok(!known.ok);
  assert.equal(known.failure.kind, 'rateLimited');
  assert.equal(known.failure.retryAfterMs, 7000);
  const gateway = await callAdmin(fakeClient, fakeFetch(502, '<html>Bad gateway</html>').fetchFn, (client) => client.get());
  assert.ok(!gateway.ok);
  assert.equal(gateway.failure.kind, 'server');
  assert.ok(!gateway.failure.text.includes('html'));
});

test('callAdmin reports a failed fetch as no answer', async () => {
  const offline = async () => {
    throw new TypeError('Failed to fetch');
  };
  const answer = await callAdmin(fakeClient, offline, (client) => client.get());
  assert.ok(!answer.ok);
  assert.equal(answer.failure.kind, 'network');
});

function fakeTimers() {
  const pending = new Map<number, { run: () => void; ms: number }>();
  let next = 0;
  return {
    pending,
    set: (run: () => void, ms: number) => {
      next += 1;
      pending.set(next, { run, ms });
      return next;
    },
    clear: (id: unknown) => void pending.delete(id as number),
    fire: async () => {
      const entry = [...pending.entries()][0]!;
      pending.delete(entry[0]);
      entry[1].run();
      await new Promise((done) => setImmediate(done));
    },
  };
}
const settle = () => new Promise((done) => setImmediate(done));
const failure = (kind: AdminFailure['kind'], retryAfterMs: number | null = null): AdminFailure => ({ kind, code: null, retryAfterMs, text: '' });

test('the poller checks at once, then on its interval', async () => {
  const timers = fakeTimers();
  let checks = 0;
  const poller = new Poller(async () => (checks++, null), 1000, 5000, timers);
  poller.start();
  await settle();
  assert.equal(checks, 1);
  assert.deepEqual([...timers.pending.values()].map((t) => t.ms), [1000]);
  await timers.fire();
  assert.equal(checks, 2);
  assert.equal(timers.pending.size, 1);
});

test('a 401 stops the poller, so a wrong key doesn’t use up the failed-attempt limit', async () => {
  const timers = fakeTimers();
  let checks = 0;
  const poller = new Poller(async () => (checks++, failure('unauthorized')), 1000, 5000, timers);
  poller.start();
  await settle();
  assert.equal(checks, 1);
  assert.equal(timers.pending.size, 0);
  assert.equal(poller.running, false);
});

test('a 429 waits as told, or the configured time; other failures keep the interval', async () => {
  for (const [answer, wait] of [[failure('rateLimited', 30_000), 30_000], [failure('rateLimited'), 5000], [failure('network'), 1000], [failure('server'), 1000], [failure('server', 9000), 9000]] as const) {
    const timers = fakeTimers();
    new Poller(async () => answer, 1000, 5000, timers).start();
    await settle();
    assert.deepEqual([...timers.pending.values()].map((t) => t.ms), [wait]);
  }
});

test('stopping while a check is on its way schedules nothing', async () => {
  const timers = fakeTimers();
  let finish: (value: null) => void = () => undefined;
  const poller = new Poller(() => new Promise((done) => (finish = done)), 1000, 5000, timers);
  poller.start();
  poller.stop();
  finish(null);
  await settle();
  assert.equal(timers.pending.size, 0);
  // A saved setting starts it again.
  poller.start();
  assert.equal(poller.running, true);
});
