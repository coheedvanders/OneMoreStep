// Unit tests for world order, unlocking, and the selected-world storage.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { crossCheck, validateGame, validateWorld, type WorldContent } from '../shared/src/content/schema.ts';
import { endlessStart, sortWorlds, worldAccess } from '../shared/src/content/worldOrder.ts';
import { loadSelectedWorld, parseSelectedWorld, saveSelectedWorld, SELECTED_WORLD_KEY, serializeSelectedWorld } from '../game/src/state/worldSelectionStorage.ts';

const root = new URL('../', import.meta.url);
const read = (path: string): unknown => JSON.parse(readFileSync(new URL(path, root), 'utf8'));
const sprout = validateWorld(read('game/content/worlds/the-sprout-trail/world.json'), 'world.json');
const game = validateGame(read('game/content/game.json'));

function world(id: string, order: number, extra: Partial<WorldContent> = {}): WorldContent {
  return { ...structuredClone(sprout), id, name: id.toUpperCase(), order, ...extra };
}

test('the Sprout Trail endless tier starts at platform 1000', () => {
  assert.equal(endlessStart(sprout), 1000);
});

test('worlds open in order: the first always, the next at the previous world endless tier', () => {
  const worlds = [world('c', 3), world('a', 1), world('b', 2)];
  assert.deepEqual(sortWorlds(worlds).map((w) => w.id), ['a', 'b', 'c']);
  const open = (best: Record<string, number>) => worldAccess(worlds, best).map((x) => x.unlocked);
  assert.deepEqual(open({}), [true, false, false]);
  assert.deepEqual(open({ a: 999 }), [true, false, false]);
  assert.deepEqual(open({ a: 1000 }), [true, true, false]);
  assert.deepEqual(open({ a: 1000, b: 1000 }), [true, true, true]);
  // Only the world just before counts.
  assert.deepEqual(open({ b: 5000 }), [true, false, false]);
  const needs = worldAccess(worlds, {})[1].needs!;
  assert.equal(needs.after.id, 'a');
  assert.equal(needs.platform, 1000);
});

test('unlockPlatform overrides the default', () => {
  const worlds = [world('a', 1), world('b', 2, { unlockPlatform: 300 })];
  assert.equal(worldAccess(worlds, { a: 299 })[1].unlocked, false);
  assert.equal(worldAccess(worlds, { a: 300 })[1].unlocked, true);
});

test('content checks: unique order, start world first, unlockPlatform a whole number', () => {
  assert.deepEqual(crossCheck(game, [sprout], []).filter((p) => /order/.test(p)), []);
  const clash = crossCheck(game, [sprout, world('other', 1)], []);
  assert.ok(clash.some((p) => /order 1 is also used/.test(p)), clash.join('\n'));
  const before = crossCheck(game, [sprout, world('other', 0)], []);
  assert.ok(before.some((p) => /lowest world order/.test(p)), before.join('\n'));
  const raw = structuredClone(sprout) as unknown as Record<string, unknown>;
  raw.unlockPlatform = 2.5;
  assert.throws(() => validateWorld(raw, 'broken.json'), /unlockPlatform/);
  delete raw.unlockPlatform;
  delete raw.order;
  assert.throws(() => validateWorld(raw, 'broken.json'), /order/);
});

test('selected world storage round-trips and validates', () => {
  const data = new Map<string, string>();
  const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
  assert.equal(saveSelectedWorld('b', storage), true);
  assert.equal(loadSelectedWorld(['a', 'b'], storage), 'b');
  assert.equal(loadSelectedWorld(['a'], storage), null, 'a removed world is no selection');
  assert.equal(parseSelectedWorld(serializeSelectedWorld('a'), ['a']), 'a');
  for (const raw of [null, '', 'x', '{}', '{"v":2,"world":"a"}', '{"v":1,"world":3}', '[]']) assert.equal(parseSelectedWorld(raw, ['a']), null, String(raw));
  const throwing = {
    getItem: () => {
      throw new Error('SecurityError');
    },
    setItem: () => {
      throw new Error('QuotaExceededError');
    },
  };
  assert.equal(loadSelectedWorld(['a'], throwing), null);
  assert.equal(saveSelectedWorld('a', throwing), false);
  assert.equal(data.has(SELECTED_WORLD_KEY), true);
});
