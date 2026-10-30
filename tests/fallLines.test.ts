// Unit tests for the Falling start / Falling stop lines (owner, 2026-10-30): their order,
// the stretches they make, which platforms the collapse wave takes by them, and when the
// pet passes a start line.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COLLAPSE_WAVE } from '../game/src/config/platformConfig.ts';
import { CollapseWave, collapseIntervalMs } from '../shared/src/levels/collapse.ts';
import { fallLineProblems, fallStretches, inFallStretch, linesPassed, noticePassed, waveTakes, type FallLine } from '../shared/src/levels/fallLines.ts';

const start = (h: number): FallLine => ({ kind: 'start', h });
const stop = (h: number): FallLine => ({ kind: 'stop', h });

test('lines go start, stop, start, stop from the bottom up, in any stored order', () => {
  assert.deepEqual(fallLineProblems([]), []);
  assert.deepEqual(fallLineProblems([start(100)]), []);
  assert.deepEqual(fallLineProblems([stop(500), start(100), start(900)]), []);
  assert.equal(fallLineProblems([stop(100)]).length, 1, 'a stop needs a start below it');
  assert.equal(fallLineProblems([start(100), start(300), stop(500)]).length, 2, 'a start inside a stretch');
  assert.equal(fallLineProblems([start(100), stop(300), stop(500)]).length, 1, 'two stops');
  assert.ok(fallLineProblems([start(100), stop(100)]).some((p) => p.includes('two lines')), 'same height');
  assert.ok(fallLineProblems([{ kind: 'begin', h: 1 }])[0].includes('kind'));
  assert.ok(fallLineProblems([{ kind: 'start', h: Number.NaN }])[0].includes('.h'));
  assert.ok(fallLineProblems([null])[0].includes('object'));
});

test('stretches run from each start to the next stop, the last one up for good', () => {
  const stretches = fallStretches([start(900), stop(500), start(100)]);
  assert.deepEqual(stretches, [{ from: 100, to: 500 }, { from: 900, to: Infinity }]);
  assert.ok(!inFallStretch(99, stretches));
  assert.ok(inFallStretch(100, stretches), 'a platform on the start line falls');
  assert.ok(inFallStretch(499, stretches));
  assert.ok(!inFallStretch(500, stretches), 'a platform on the stop line stays');
  assert.ok(!inFallStretch(899, stretches));
  assert.ok(inFallStretch(50_000, stretches));
});

test('with lines the automatic #300 start is off; without them, and on the endless random floors, it stays', () => {
  const from = COLLAPSE_WAVE.from;
  const lines = [start(1000), stop(3000)];
  const stretches = fallStretches(lines);
  // No lines: by floor number only.
  assert.equal(waveTakes(299, 50_000, 999, [], [], from), false);
  assert.equal(waveTakes(300, 0, 999, [], [], from), true);
  // Lines: by height, whatever the floor number.
  assert.equal(waveTakes(10, 1200, 999, lines, stretches, from), true, 'below #300 inside the stretch');
  assert.equal(waveTakes(500, 3500, 999, lines, stretches, from), false, 'above #300 past the stop');
  assert.equal(waveTakes(500, 500, 999, lines, stretches, from), false, 'below the start');
  // The random floors past the hand-made ones keep the automatic wave.
  assert.equal(waveTakes(1000, 3500, 999, lines, stretches, from), true);
});

test('the wave takes only the platforms its lines name, and stops at a stop line', () => {
  // Platforms 100 px apart: #n at height 100n. Falling from 400 px (#4) to 800 px (#8).
  const stretches = fallStretches([start(400), stop(800)]);
  const wave = new CollapseWave(COLLAPSE_WAVE, 0, (n) => waveTakes(n, n * 100, 999, [start(400), stop(800)], stretches, COLLAPSE_WAVE.from));
  const all = () => true;
  assert.equal(wave.step(16, 3, 99999, all), null, 'below the start line: nothing falls');
  assert.equal(wave.step(16, 10, 0, all), 4, 'past it: from the first platform on the line');
  const got: number[] = [];
  for (let i = 0; i < 30; i++) {
    const n = wave.step(collapseIntervalMs(300, COLLAPSE_WAVE), 12, 99999, all);
    if (n !== null) got.push(n);
  }
  assert.deepEqual(got, [5, 6, 7], 'nothing from the stop line up (#8 on it, #9–12 above)');
});

test('rewind lets moved lines take platforms the wave had passed over', () => {
  let lines = [start(1000)];
  const wave = new CollapseWave(COLLAPSE_WAVE, 0, (n) => waveTakes(n, n * 100, 999, lines, fallStretches(lines), COLLAPSE_WAVE.from));
  assert.equal(wave.step(16, 8, 99999, () => true), null);
  lines = [start(500)];
  assert.equal(wave.step(16, 8, 99999, () => true), null, 'already passed over #5–#8');
  wave.rewind(1);
  assert.equal(wave.step(16, 8, 99999, () => true), 5);
});

test('a start or stop line shows its text once, when the feet rise past it (stop: 2026-10-31)', () => {
  const lines = [start(400), stop(800), start(1200)];
  assert.equal(noticePassed(lines, 0, 399), null);
  assert.equal(noticePassed(lines, 0, 400), 'start', 'standing on the line counts');
  assert.equal(noticePassed(lines, 400, 799), null, 'already passed');
  assert.equal(noticePassed(lines, 400, 1100), 'stop', 'the stop line shows its own text');
  assert.equal(noticePassed(lines, 800, 1100), null);
  assert.equal(noticePassed(lines, 300, 1000), 'stop', 'a start and its stop at once: the higher one');
  assert.equal(noticePassed(lines, 300, 1300), 'start');
  assert.deepEqual(linesPassed(lines, 300, 1300), [start(400), stop(800), start(1200)]);
});
