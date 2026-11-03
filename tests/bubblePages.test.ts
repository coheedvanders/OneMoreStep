// Unit tests for how a spoken line is laid out in the bubble.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bubblePages } from '../game/src/ui/bubblePages.ts';

const measure = (text: string) => text.length * 10;

test('a short line is one row, as wide as it needs', () => {
  assert.deepEqual(bubblePages('One more step', measure, 400, 2), [[['One', 'more', 'step']]]);
});

test('no row goes over the width', () => {
  const pages = bubblePages('aaaa bbbb cccc dddd eeee ffff', measure, 100, 2);
  for (const page of pages) for (const row of page) assert.ok(measure(row.join(' ')) <= 100);
});

test('past two rows a line goes on to the next page, with every word kept in order', () => {
  const line = 'one two three four five six seven eight nine ten';
  const pages = bubblePages(line, measure, 100, 2);
  assert.ok(pages.length >= 2);
  for (const page of pages) assert.ok(page.length <= 2);
  assert.equal(pages.flat(2).join(' '), line);
});

test('a word wider than the box keeps a row of its own', () => {
  assert.deepEqual(bubblePages('hi extraordinarily yes', measure, 50, 2), [[['hi'], ['extraordinarily']], [['yes']]]);
});
