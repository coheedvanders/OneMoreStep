// The admin app's Climbs tab (owner, 2026-11-12): the decisions it offers, the words for climbs
// that are gone or already decided, and player text only ever as text. Nothing here calls the API.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CLIMB_DECISION_WORDS, CLIMB_DECISIONS } from '../admin/src/climbActions.ts';
import { classifyFailure } from '../admin/src/failures.ts';

const body = (errorCode: string) => ({ isSuccess: false, message: 'server words', result: { errorCode } });

test('a waiting climb can be approved or rejected, each with a confirm', () => {
  assert.deepEqual(CLIMB_DECISIONS, ['approve', 'reject']);
  for (const decision of CLIMB_DECISIONS) {
    const words = CLIMB_DECISION_WORDS[decision];
    assert.ok(words.button.endsWith('…'), decision);
    assert.ok(words.confirm.startsWith('Yes'), decision);
  }
  assert.match(CLIMB_DECISION_WORDS.reject.done, /private/);
});

test('a climb that is gone or already decided says so, in the app’s own words', () => {
  const gone = classifyFailure(404, null, body('CLIMB_NOT_FOUND'), 0);
  assert.equal(gone.kind, 'notFound');
  assert.match(gone.text, /gone/);
  const decided = classifyFailure(409, null, body('NOT_IN_REVIEW'), 0);
  assert.equal(decided.kind, 'closed');
  assert.ok(!decided.text.includes('server words'));
});

test('a climb’s name is only ever a text node', () => {
  const source = readFileSync(new URL('../admin/src/ui/ClimbsScreen.ts', import.meta.url), 'utf8');
  assert.match(source, /el\('p', \{ className: 'snapshot' \}, climb\.name \?\? ''\)/);
  assert.ok(!/innerHTML|insertAdjacentHTML|outerHTML/.test(source));
});
