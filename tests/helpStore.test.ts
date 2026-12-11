import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HELP_KEY, atlasFails, helpClaim, noteAtlasFail, setHelpClaim, setToldHelper, toldHelper } from '../game/src/state/helpStore.ts';

function memory() {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
}

test('atlas fails are counted per world', () => {
  const storage = memory();
  assert.equal(atlasFails('one', storage), 0);
  noteAtlasFail('one', storage);
  noteAtlasFail('one', storage);
  noteAtlasFail('two', storage);
  assert.equal(atlasFails('one', storage), 2);
  assert.equal(atlasFails('two', storage), 1);
});

test('the claim and the told helper are kept; bad data reads as none', () => {
  const storage = memory();
  setHelpClaim({ seekerId: 'usr-1', name: 'Ana', done: false }, storage);
  setToldHelper('Ben', storage);
  assert.deepEqual(helpClaim(storage), { seekerId: 'usr-1', name: 'Ana', done: false });
  assert.equal(toldHelper(storage), 'Ben');
  setHelpClaim(null, storage);
  assert.equal(helpClaim(storage), null);
  storage.setItem(HELP_KEY, JSON.stringify({ v: 1, fails: { one: 'many' }, claim: { name: 3 } }));
  assert.equal(atlasFails('one', storage), 0);
  assert.equal(helpClaim(storage), null);
});
