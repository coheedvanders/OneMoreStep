// A spoken line laid out in pages of at most `maxRows` rows, no row wider than `maxWidth` (a word
// wider than that keeps a row of its own). No imports, so it can be unit-tested
// (tests/bubblePages.test.ts); `measure` gives a string's width in the bubble's font.
export function bubblePages(line: string, measure: (text: string) => number, maxWidth: number, maxRows: number): string[][][] {
  const rows: string[][] = [];
  for (const word of line.trim().split(/\s+/)) {
    const row = rows[rows.length - 1];
    if (row && measure([...row, word].join(' ')) <= maxWidth) row.push(word);
    else rows.push([word]);
  }
  const pages: string[][][] = [];
  for (let i = 0; i < rows.length; i += maxRows) pages.push(rows.slice(i, i + maxRows));
  return pages;
}
