// What an issue offers, and the words for one that has gone. Nothing here calls the API.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { classifyFailure } from '../admin/src/failures.ts';
import { issueActionsFor } from '../admin/src/issueActions.ts';

const body = (errorCode: string) => ({ isSuccess: false, message: 'server words', result: { errorCode } });

test('an open issue can be resolved or deleted', () => {
  assert.deepEqual(issueActionsFor('Open'), ['resolve', 'delete']);
});

test('a resolved issue can still be deleted, but not resolved again', () => {
  assert.deepEqual(issueActionsFor('Resolved'), ['delete']);
});

test('an unknown status offers only delete', () => {
  assert.deepEqual(issueActionsFor(undefined), ['delete']);
  assert.deepEqual(issueActionsFor('Something new'), ['delete']);
});

test('a missing issue says so, in the app’s own words', () => {
  const failure = classifyFailure(404, null, body('ISSUE_NOT_FOUND'), 0);
  assert.equal(failure.kind, 'notFound');
  assert.equal(failure.text, 'No such issue.');
});

test('a deleted message leaves no text on its card, and player text is only ever a text node', () => {
  const source = readFileSync(new URL('../admin/src/ui/IssuesScreen.ts', import.meta.url), 'utf8');
  assert.match(source, /card\.replaceChildren\(el\('p', \{ className: 'ok' \}, text\)\)/);
  assert.ok(!/innerHTML|insertAdjacentHTML|outerHTML/.test(source));
});
