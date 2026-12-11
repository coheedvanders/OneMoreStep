// The admin app's help for working through lists: search and filters over the loaded cards, and
// how long something has been waiting. Nothing here calls the API or needs a page.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatAgo } from '../admin/src/dom.ts';
import { entryOf, matches } from '../admin/src/ui/CardList.ts';

const entry = entryOf(['USERNAME', 'hidden'], ['Climber_ABC', undefined, 'usr-b2', null]);

test('a search finds a name or ID whatever the capitals or spaces around it', () => {
  for (const query of ['', 'climber', '  CLIMBER_abc ', 'usr-b2']) assert.ok(matches(entry, query, ''), query);
  assert.ok(!matches(entry, 'someone else', ''));
});

test('a filter keeps only cards with its tag, together with the search', () => {
  assert.ok(matches(entry, '', 'hidden'));
  assert.ok(matches(entry, 'climber', 'USERNAME'));
  assert.ok(!matches(entry, '', 'ASSIST_MESSAGE'));
  assert.ok(!matches(entry, 'nobody', 'hidden'));
});

test('a card with its text gone is found by no search', () => {
  const gone = entryOf([], []);
  assert.ok(!matches(gone, 'climber', ''));
  assert.ok(!matches(gone, '', 'open'));
});

test('waiting time reads in the largest whole unit', () => {
  const now = new Date('2026-12-11T12:00:00Z');
  const ago = (minutes: number) => formatAgo(new Date(now.getTime() - minutes * 60_000), now);
  assert.equal(ago(0), 'just now');
  assert.equal(ago(1), '1 minute ago');
  assert.equal(ago(125), '2 hours ago');
  assert.equal(ago(3 * 1440), '3 days ago');
  assert.equal(ago(65 * 1440), '2 months ago');
  assert.equal(ago(800 * 1440), '2 years ago');
  assert.equal(formatAgo(undefined, now), '—');
  assert.equal(formatAgo(new Date('nonsense'), now), '—');
});
