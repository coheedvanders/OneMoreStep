// Unit tests for where NPCs stand and which lines they say.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ClimbPlatform } from '../shared/src/levels/climb.ts';
import { mulberry32 } from '../shared/src/levels/generator.ts';
import { LineBag, NpcPlanner, takesNpc } from '../shared/src/levels/npcPlacement.ts';

const rules = { first: [1, 10] as const, minGap: 50, maxGap: 80, minWidthPx: 150 };
const plain = (h: number): ClimbPlatform => ({ kind: 'standard', left: 100, right: 300, h });
const climb = (n: number) => Array.from({ length: n }, (_, i) => plain(i * 100));

test('the first NPC is on platforms 1 to 10, then every 50 to 80 floors', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const spots = new NpcPlanner(['a', 'b'], rules, mulberry32(seed)).extend(climb(2000));
    assert.ok(spots.length > 20);
    assert.ok(spots[0].n >= 1 && spots[0].n <= 10, `first ${spots[0].n}`);
    for (let i = 1; i < spots.length; i++) {
      const gap = spots[i].n - spots[i - 1].n;
      assert.ok(gap >= 50 && gap <= 80, `gap ${gap}`);
    }
  }
});

test('only a plain, wide enough standard platform takes an NPC', () => {
  assert.equal(takesNpc(plain(0), 150), true);
  assert.equal(takesNpc({ ...plain(0), right: 200 }, 150), false, 'too narrow');
  assert.equal(takesNpc({ ...plain(0), store: true }, 150), false);
  assert.equal(takesNpc({ ...plain(0), kind: 'leaf' }, 150), false);
  assert.equal(takesNpc({ ...plain(0), kind: 'mover', mover: { axis: 'x', range: 50 } }, 150), false);
  assert.equal(takesNpc({ ...plain(0), mushroom: { at: 0.5 } }, 150), false);
});

test('a platform that cannot take one moves the NPC up, never closer', () => {
  const platforms = climb(100);
  for (let i = 0; i < 30; i++) platforms[i] = { ...platforms[i], kind: 'leaf' };
  const spots = new NpcPlanner(['a'], rules, mulberry32(3)).extend(platforms);
  assert.equal(spots[0].n, 31);
});

test('placing carries on as the endless part grows, with no repeats and the same gaps', () => {
  const planner = new NpcPlanner(['a'], rules, mulberry32(9));
  const all = climb(300);
  const first = planner.extend(all.slice(0, 100));
  const second = planner.extend(all);
  assert.ok(second[0].n >= first[first.length - 1].n + 50);
  assert.deepEqual(planner.extend(all), [], 'nothing new, nothing added');
});

test('a run started higher up counts the first NPC from where it starts', () => {
  const spots = new NpcPlanner(['a'], rules, mulberry32(4), 500).extend(climb(700));
  assert.ok(spots[0].n >= 500 && spots[0].n <= 509, `first ${spots[0].n}`);
});

test('everyone takes a turn before anyone appears again', () => {
  const spots = new NpcPlanner(['a', 'b', 'c'], rules, mulberry32(11)).extend(climb(2000));
  for (let i = 0; i + 3 <= spots.length; i += 3) {
    assert.deepEqual(spots.slice(i, i + 3).map((s) => s.id).sort(), ['a', 'b', 'c']);
  }
});

test('no NPCs chosen, no spots; a line does not repeat until all are said', () => {
  assert.deepEqual(new NpcPlanner([], rules, mulberry32(1)).extend(climb(100)), []);
  const bag = new LineBag(['x', 'y', 'z'], mulberry32(2));
  assert.deepEqual([bag.next(), bag.next(), bag.next()].sort(), ['x', 'y', 'z']);
  assert.equal(new LineBag([], mulberry32(2)).next(), null);
});
