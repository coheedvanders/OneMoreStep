// The Issues / Suggestions form's rules, with no API or DOM.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canSendIssue, issueFailureText, issueLength } from '../game/src/online/issueForm.ts';

const copy = { rateLimited: (m: number | null) => `wait ${m}`, invalid: 'invalid', device: 'device', notFound: 'gone' };

test('the count is the API\'s: ends trimmed, line breaks kept, UTF-16 units', () => {
  assert.equal(issueLength('  a\nb  '), 3);
  assert.equal(issueLength('😀'), 2);
  assert.equal(issueLength(' \n\t '), 0);
});

test('send needs text within the limit, and not already sending', () => {
  assert.equal(canSendIssue('', false, 2000), false);
  assert.equal(canSendIssue('  \n ', false, 2000), false);
  assert.equal(canSendIssue('x'.repeat(2000), false, 2000), true);
  assert.equal(canSendIssue(`  ${'x'.repeat(2000)}  `, false, 2000), true);
  assert.equal(canSendIssue('x'.repeat(2001), false, 2000), false);
  assert.equal(canSendIssue('hello', true, 2000), false);
});

test('each failure has the right message', () => {
  assert.equal(issueFailureText({ kind: 'rateLimited', retryAfterMs: 90_000 }, copy), 'wait 2');
  assert.equal(issueFailureText({ kind: 'rateLimited', retryAfterMs: 0 }, copy), 'wait 1');
  assert.equal(issueFailureText({ kind: 'rateLimited', retryAfterMs: null }, copy), 'wait null');
  assert.equal(issueFailureText({ kind: 'invalid', message: 'x', code: 'ISSUE_TOO_LONG' }, copy), 'invalid');
  assert.equal(issueFailureText({ kind: 'mismatch' }, copy), 'device');
  assert.equal(issueFailureText({ kind: 'notFound', code: 'USER_NOT_FOUND' }, copy), 'gone');
  assert.equal(issueFailureText({ kind: 'temporary' }, copy), null);
  assert.equal(issueFailureText({ kind: 'server' }, copy), null);
});
