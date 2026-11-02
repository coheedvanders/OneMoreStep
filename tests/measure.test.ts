// Unit tests for the world editor's art measuring (owner, 2026-10-26): poses found in a
// sheet, a platform's box, walkable top and surface.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { anchorSolidX, platformSurface, sheetFrames, visibleBox, type Pixels } from '../world-builder/src/editor/measure.ts';

// A transparent image with opaque rectangles [left, top, right, bottom) painted in.
function image(width: number, height: number, rects: [number, number, number, number][]): Pixels {
  const data = new Uint8ClampedArray(width * height * 4);
  for (const [l, t, r, b] of rects) for (let y = t; y < b; y++) for (let x = l; x < r; x++) data[(y * width + x) * 4 + 3] = 255;
  return { width, height, data };
}

test('poses side by side come out as one box each; specks are dropped', () => {
  const px = image(200, 60, [
    [10, 20, 40, 50],
    [60, 10, 90, 45],
    [120, 25, 160, 55],
    [180, 5, 182, 7], // a speck
  ]);
  assert.deepEqual(sheetFrames(px), [
    [10, 20, 40, 50],
    [60, 10, 90, 45],
    [120, 25, 160, 55],
  ]);
  // Shared rows: one top and bottom for every pose.
  assert.deepEqual(
    sheetFrames(px, { shareRows: true }).map((b) => [b[1], b[3]]),
    [
      [10, 55],
      [10, 55],
      [10, 55],
    ],
  );
  // Parts of one pose a few columns apart stay together.
  assert.equal(sheetFrames(image(100, 20, [[10, 2, 30, 18], [33, 2, 50, 18]])).length, 1);
  assert.equal(visibleBox(image(10, 10, [])), null);
});

test("a platform's walkable top sits under tufts sticking up, its surface under that", () => {
  // Grass tufts at the top, then the full-width top of the platform at y 30.
  const px = image(200, 100, [
    [40, 20, 46, 30],
    [120, 22, 126, 30],
    [20, 30, 180, 80],
  ]);
  assert.deepEqual(platformSurface(px), { bbox: [20, 20, 180, 80], walkableTop: 30, surfaceX: [20, 180] });
});

test('a side anchor is solid from its bare end to where the art leaves walkable height', () => {
  // A branch at y 50 from x 10, leaves to x 150 at that height, a sprig higher up to x 190.
  const px = image(200, 200, [[10, 50, 100, 90], [100, 40, 150, 90], [150, 0, 190, 10]]);
  assert.deepEqual(anchorSolidX(px, { bbox: [10, 0, 190, 90], walkableTop: 50, surfaceX: [40, 100] }), [10, 150]);
});
