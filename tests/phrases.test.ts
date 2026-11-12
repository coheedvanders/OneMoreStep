// The preset phrases a custom climb can show (owner, 2026-11-12): three types, stable ids that
// the API's CustomClimbs:PhraseIds lists too, and short enough for a sign in a climb.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const file = JSON.parse(readFileSync(new URL('../game/content/phrases.json', import.meta.url), 'utf8')) as { version: number; phrases: { id: string; type: string; text: string }[] };
const prefixes: Record<string, string> = { encouraging: 'enc', challenging: 'chl', neutral: 'neu' };

test('the phrase list: version 1, 10 of each type, ids the API knows', () => {
  assert.equal(file.version, 1);
  for (const [type, prefix] of Object.entries(prefixes)) {
    const ids = file.phrases.filter((p) => p.type === type).map((p) => p.id);
    // The API's default list: enc-01 … enc-10, chl-01 … chl-10, neu-01 … neu-10.
    assert.deepEqual(ids, Array.from({ length: 10 }, (_, i) => `${prefix}-${String(i + 1).padStart(2, '0')}`), type);
  }
  assert.equal(file.phrases.length, 30);
});

test('every phrase is short, one line and plain text', () => {
  for (const { id, text } of file.phrases) {
    assert.ok(text.length > 0 && text.length <= 32, id);
    assert.ok(!/[\n<>{}]/.test(text), id);
    assert.equal(text, text.trim(), id);
  }
});
