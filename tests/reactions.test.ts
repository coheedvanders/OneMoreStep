// The preset reactions left with a custom climb's rating (owner, 2026-11-14; Phase 5): stable ids
// that the API's CustomClimbs:ReactionIds lists too (rx-01 … rx-20), short plain text, and a
// speaker from the lore or none (an emote).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const file = JSON.parse(readFileSync(new URL('../game/content/reactions.json', import.meta.url), 'utf8')) as { version: number; reactions: { id: string; emoji: string; who: string; text: string }[] };
const SPEAKERS = new Set(['', 'Choco', 'Boba', 'Baggus', 'Joji', 'Coral', 'Espi']);

test('the reaction list: version 1, the ids the API knows, in order', () => {
  assert.equal(file.version, 1);
  // The API's default list: rx-01 … rx-20.
  assert.deepEqual(
    file.reactions.map((r) => r.id),
    Array.from({ length: 20 }, (_, i) => `rx-${String(i + 1).padStart(2, '0')}`),
  );
});

test('every reaction is short, one line, plain text, by a known speaker', () => {
  for (const { id, emoji, who, text } of file.reactions) {
    assert.ok(emoji, id);
    assert.ok(SPEAKERS.has(who), id);
    assert.ok(text.length > 0 && text.length <= 40, id);
    assert.ok(!/[\n<>{}]/.test(text), id);
    assert.equal(text, text.trim(), id);
  }
  assert.equal(new Set(file.reactions.map((r) => r.text)).size, file.reactions.length);
});
