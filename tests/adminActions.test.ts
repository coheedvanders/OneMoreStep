// Which decisions a report offers: only those that fit its reason and state.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACTIONS, actionsFor, explainAction } from '../admin/src/reportActions.ts';

const report = (reason: string, isCurrentContent: boolean, isHidden: boolean, status = 'Open') => ({ reason, isCurrentContent, isHidden, status });

test('a name report offers replace name; a message report offers clear message', () => {
  assert.deepEqual(actionsFor(report('USERNAME', true, false)), ['dismiss', 'replaceName']);
  assert.deepEqual(actionsFor(report('CELEBRATION_MESSAGE', true, false)), ['dismiss', 'clearMessage']);
});

test('restore shows only when the content is hidden', () => {
  assert.deepEqual(actionsFor(report('USERNAME', true, true)), ['dismiss', 'replaceName', 'restore']);
  assert.deepEqual(actionsFor(report('CELEBRATION_MESSAGE', true, true)), ['dismiss', 'clearMessage', 'restore']);
});

test('once the player has moved on, only dismiss is left', () => {
  assert.deepEqual(actionsFor(report('USERNAME', false, false)), ['dismiss']);
  assert.deepEqual(actionsFor(report('CELEBRATION_MESSAGE', false, false)), ['dismiss']);
});

test('a closed report offers nothing', () => {
  for (const status of ['Dismissed', 'Actioned', 'Restored', undefined]) {
    assert.deepEqual(actionsFor({ reason: 'USERNAME', isCurrentContent: true, isHidden: true, status }), [], String(status));
  }
});

test('an unknown reason offers no action that wouldn’t fit', () => {
  assert.deepEqual(actionsFor(report('SOMETHING_NEW', true, false)), ['dismiss']);
});

test('replace name and clear message ask first; dismiss and restore don’t', () => {
  assert.equal(ACTIONS.replaceName.confirm, true);
  assert.equal(ACTIONS.clearMessage.confirm, true);
  assert.equal(ACTIONS.dismiss.confirm, false);
  assert.equal(ACTIONS.restore.confirm, false);
});

test('a climb name report offers replace name, worded for the climb', () => {
  assert.deepEqual(actionsFor(report('CLIMB_NAME', true, true)), ['dismiss', 'replaceName', 'restore']);
  assert.match(explainAction('replaceName', 'CLIMB_NAME'), /climb/);
  assert.equal(explainAction('replaceName', 'USERNAME'), ACTIONS.replaceName.explain);
});
