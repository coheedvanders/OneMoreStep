// Unit tests for the apps' native requests. The plugin is a stand-in here: what these cannot
// show is how Android and iOS send and answer them, which needs a phone.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { callApi } from '../game/src/online/apiCall.ts';
import { nativeFetch, type NativeRequest, type NativeResponse } from '../game/src/online/nativeFetch.ts';

const answering = (answer: NativeResponse, seen: NativeRequest[] = []) =>
  nativeFetch(async (options) => {
    seen.push(options);
    return answer;
  }, 1000);

test('a request goes out as the client wrote it', async () => {
  const seen: NativeRequest[] = [];
  const send = answering({ status: 200, headers: {}, data: {} }, seen);
  await send('https://api.test/v1/x?a=1', { method: 'POST', headers: { 'X-Device-Id': 'd', 'Content-Type': 'application/json' }, body: '{"a":1}' });
  await send('https://api.test/v1/x');
  assert.deepEqual(seen[0], { url: 'https://api.test/v1/x?a=1', method: 'POST', headers: { 'X-Device-Id': 'd', 'Content-Type': 'application/json' }, data: '{"a":1}', responseType: 'text', connectTimeout: 1000, readTimeout: 1000 });
  assert.equal(seen[1].method, 'GET');
  assert.equal('data' in seen[1], false);
});

test('a parsed JSON body is text again, with the status and headers', async () => {
  const response = await answering({ status: 429, headers: { 'retry-after': '30' }, data: { result: { errorCode: 'X' } } })('https://api.test');
  assert.equal(response.status, 429);
  assert.equal(response.headers.get('Retry-After'), '30');
  assert.deepEqual(await response.json(), { result: { errorCode: 'X' } });
});

test('a text body and an empty 204 are kept', async () => {
  assert.equal(await (await answering({ status: 502, headers: {}, data: 'bad gateway' })('https://api.test')).text(), 'bad gateway');
  assert.equal(await (await answering({ status: 204, headers: {}, data: '' })('https://api.test')).text(), '');
});

test('no answer is a temporary failure, as with fetch', async () => {
  const send = nativeFetch(async () => Promise.reject(new Error('offline')), 1000);
  const result = await callApi((http) => http, send, (http) => http.fetch('https://api.test'));
  assert.deepEqual(result, { ok: false, failure: { kind: 'temporary' } });
});
