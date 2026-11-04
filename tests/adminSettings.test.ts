// The admin app's settings: dev by default, safe with bad or blocked storage, forget clears.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptySettings, isActor, isComplete, parseSettings, SETTINGS_KEY, SettingsStore, settingsProblem, type AdminSettings } from '../admin/src/settings.ts';

const memory = () => {
  const m = new Map<string, string>();
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};
const blocked = {
  getItem: () => {
    throw new Error('blocked');
  },
  setItem: () => {
    throw new Error('blocked');
  },
  removeItem: () => {
    throw new Error('blocked');
  },
};
const good: AdminSettings = { stage: 'dev', key: 'k-1', mac: 'm-1', actor: 'owner' };

test('empty settings are on dev, as the owner, with no key or MAC', () => {
  assert.deepEqual(emptySettings(), { stage: 'dev', key: '', mac: '', actor: 'owner' });
  assert.ok(!isComplete(emptySettings()));
});

test('settings save, reload and forget', () => {
  const storage = memory();
  const store = new SettingsStore(storage);
  assert.equal(store.save({ ...good, stage: 'prod', actor: 'a b' }), true);
  assert.deepEqual(new SettingsStore(storage).get(), { ...good, stage: 'prod', actor: 'a b' });
  assert.equal(store.forget(), true);
  assert.equal(storage.m.has(SETTINGS_KEY), false);
  assert.deepEqual(store.get(), emptySettings());
  assert.deepEqual(new SettingsStore(storage).get(), emptySettings());
});

test('blocked or missing storage falls back and keeps them for the session', () => {
  for (const storage of [blocked, null]) {
    const store = new SettingsStore(storage);
    assert.deepEqual(store.get(), emptySettings());
    assert.equal(store.save(good), false);
    assert.deepEqual(store.get(), good);
    assert.equal(store.forget(), storage === null);
    assert.deepEqual(store.get(), emptySettings());
  }
});

test('invalid stored settings fall back, field by field', () => {
  for (const raw of [null, '', '{', 'null', '[]', '{"v":2,"key":"x"}']) assert.deepEqual(parseSettings(raw), emptySettings(), String(raw));
  assert.deepEqual(parseSettings('{"v":1,"stage":"staging","key":5,"mac":null,"actor":"no/slash"}'), emptySettings());
  assert.deepEqual(parseSettings('{"v":1,"stage":"prod","key":"k","mac":"m","actor":"x"}'), { stage: 'prod', key: 'k', mac: 'm', actor: 'x' });
});

test('the actor follows the API: 1 to 64 letters, digits, spaces or . _ @ -', () => {
  for (const actor of ['owner', 'a', 'miguel r.', 'a_b-c@d.e', 'x'.repeat(64)]) assert.ok(isActor(actor), actor);
  for (const actor of ['', 'x'.repeat(65), 'a/b', 'a,b', 'ñ', 'a\nb']) assert.ok(!isActor(actor), actor);
});

test('problems name the field and never repeat a value', () => {
  assert.equal(settingsProblem(good), null);
  assert.match(settingsProblem({ ...good, key: '' })!, /key/);
  assert.match(settingsProblem({ ...good, mac: '' })!, /MAC/);
  assert.match(settingsProblem({ ...good, actor: 'a/b' })!, /actor/);
  for (const bad of ['sécret-value', 'line\nbreak-value']) {
    for (const settings of [{ ...good, key: bad }, { ...good, mac: bad }]) {
      const problem = settingsProblem(settings)!;
      assert.ok(problem);
      assert.ok(!problem.includes('value'), problem);
    }
  }
});
