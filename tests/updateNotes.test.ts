// The menu's Update Notes: how the file reads, and that the real file has something to show.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parseUpdateNotes } from '../game/src/content/updateNotes.ts';

test('titles start notes, bullets and text stay in order, and the header is not shown', () => {
  const notes = parseUpdateNotes('# Header\r\nFor whoever edits this.\r\n\r\n## New\r\nHello\r\n- One\r\n\r\n## Old\r\n- Two\r\n');
  assert.deepEqual(notes, [
    { title: 'New', lines: [{ bullet: false, text: 'Hello' }, { bullet: true, text: 'One' }] },
    { title: 'Old', lines: [{ bullet: true, text: 'Two' }] },
  ]);
});

test('a file with no notes reads as none', () => {
  assert.deepEqual(parseUpdateNotes(''), []);
  assert.deepEqual(parseUpdateNotes('# Only a header\nwords'), []);
});

test('the game has its notes, newest first, each with something to read', () => {
  const notes = parseUpdateNotes(readFileSync(new URL('../game/content/update-notes.md', import.meta.url), 'utf8'));
  assert.ok(notes.length > 0);
  for (const note of notes) {
    assert.ok(note.title, 'a note needs a title');
    assert.ok(note.lines.length > 0, `${note.title} is empty`);
  }
  assert.match(notes[notes.length - 1].title, /Initial launch/);
});
