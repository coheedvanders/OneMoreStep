// The leaderboard's paging and "your rank" rules, with no API or DOM.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addPage, emptyPages, rankBar, type BoardEntry, type BoardPages } from '../game/src/online/leaderboardPages.ts';

const row = (userId: string | null, rank: number): BoardEntry => ({ userId, rank });
const load = (...pages: { entries?: BoardEntry[]; nextCursor?: string | null }[]): BoardPages<BoardEntry> =>
  pages.reduce((sofar, page) => addPage(sofar, page).pages, emptyPages<BoardEntry>());
const users = (pages: BoardPages<BoardEntry>) => pages.entries.map((e) => e.userId);

test('pages add up, ranks continue, and nextCursor alone says whether there is more', () => {
  const first = load({ entries: [row('a', 1), row('b', 2)], nextCursor: 'c1' });
  assert.equal(first.nextCursor, 'c1');
  const both = addPage(first, { entries: [row('c', 3)], nextCursor: null });
  assert.deepEqual(both.added, [row('c', 3)]);
  assert.deepEqual(both.pages.entries.map((e) => e.rank), [1, 2, 3]);
  assert.equal(both.pages.nextCursor, null);
});

test('a short or empty page with a next page still has more', () => {
  assert.equal(load({ entries: [row('a', 1)], nextCursor: 'c1' }).nextCursor, 'c1');
  const empty = load({ entries: [row('a', 1)], nextCursor: 'c1' }, { entries: [], nextCursor: 'c2' });
  assert.equal(empty.nextCursor, 'c2');
  assert.deepEqual(users(empty), ['a']);
  assert.equal(load({ entries: [], nextCursor: 'c1' }).nextCursor, 'c1');
});

test('a repeated player keeps the first copy, and ranks are not renumbered', () => {
  const pages = load({ entries: [row('a', 1), row('b', 2)], nextCursor: 'c1' }, { entries: [row('b', 3), row('c', 4)], nextCursor: null });
  assert.deepEqual(pages.entries, [row('a', 1), row('b', 2), row('c', 4)]);
  const same = addPage(emptyPages<BoardEntry>(), { entries: [row('a', 1), row('a', 2)] });
  assert.deepEqual(same.added, [row('a', 1)]);
});

test('rows without a userId are never treated as repeats', () => {
  assert.equal(load({ entries: [row(null, 1), row(null, 2)] }).entries.length, 2);
});

test('a missing page or missing fields read as an empty last page', () => {
  assert.deepEqual(addPage(emptyPages<BoardEntry>(), null).pages, emptyPages<BoardEntry>());
  assert.deepEqual(addPage(emptyPages<BoardEntry>(), {}).pages, emptyPages<BoardEntry>());
});

test('the bar shows the entry only when it is in the loaded pages', () => {
  const pages = load({ entries: [row('a', 1), row('me', 2)], nextCursor: 'c1' });
  assert.deepEqual(rankBar(pages, 'me', 500), { entry: row('me', 2) });
});

test('the bar says what is true when the player is not loaded, and never a rank', () => {
  assert.deepEqual(rankBar(load({ entries: [row('a', 1)], nextCursor: 'c1' }), 'me', 500), { line: 'notLoaded' });
  assert.deepEqual(rankBar(load({ entries: [], nextCursor: 'c1' }), 'me', 500), { line: 'notLoaded' });
  assert.deepEqual(rankBar(load({ entries: [row('a', 1)] }), 'me', 500), { line: 'notOnBoard' });
  assert.deepEqual(rankBar(load({ entries: [row('a', 500)] }), 'me', 500), { line: 'notInTop' });
});

test('reaching the top counts a dropped repeat, since the API did send that rank', () => {
  const pages = load({ entries: [row('a', 499)], nextCursor: 'c1' }, { entries: [row('a', 500)], nextCursor: null });
  assert.deepEqual(users(pages), ['a']);
  assert.deepEqual(rankBar(pages, 'me', 500), { line: 'notInTop' });
});

test('no bar without a guest, or on a board with nothing on it', () => {
  assert.equal(rankBar(load({ entries: [row('a', 1)] }), null, 500), null);
  assert.equal(rankBar(load({ entries: [] }), 'me', 500), null);
});
