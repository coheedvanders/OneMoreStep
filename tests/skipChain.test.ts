// Unit tests for the floor-skip chain rewards (detection and config; the look's values).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SKIP_CHAIN, type SkipChainConfig } from '../game/src/config/skipChainConfig.ts';
import { SkipChain, reducedMotion, resolveSkipChain, rewardWords, skipChainLook, streakBoost } from '../game/src/state/skipChain.ts';

const clone = (): SkipChainConfig => structuredClone(SKIP_CHAIN);

// The reward id each landing in `skips` earns (null: none), one landing each.
function play(skips: number[], cfg: SkipChainConfig = SKIP_CHAIN): (string | null)[] {
  const chain = new SkipChain(resolveSkipChain(cfg));
  return skips.map((n, i) => chain.landing(i, n)?.id ?? null);
}

test('the default rewards: all five enabled, with the owner\'s wording', () => {
  assert.deepEqual(
    resolveSkipChain(SKIP_CHAIN).map((r) => [r.id, r.text, r.intensity]),
    [
      ['momentum-burst', 'MOMENTUM BURST!', 5],
      ['power-surge', 'POWER SURGE!', 4],
      ['super-skip', 'SUPER SKIP!', 3],
      ['triple-skip', 'TRIPLE SKIP!', 2],
      ['double-skip', 'DOUBLE SKIP!', 1],
    ],
  );
});

test('consecutive same skips: the reward from the 2nd landing on, every landing', () => {
  assert.deepEqual(play([2, 2, 2]), [null, 'double-skip', 'double-skip']);
  assert.deepEqual(play([3, 3, 3]), [null, 'triple-skip', 'triple-skip']);
  assert.deepEqual(play([4, 4]), [null, 'super-skip']);
  assert.deepEqual(play([1, 1, 5, 5]), [null, null, null, null], 'no chain reward for +1 or +5');
});

test('an established +2 chain, then a bigger skip: POWER SURGE or MOMENTUM BURST', () => {
  assert.deepEqual(play([2, 2, 3]), [null, 'double-skip', 'power-surge']);
  assert.deepEqual(play([2, 2, 4]), [null, 'double-skip', 'power-surge']);
  assert.deepEqual(play([2, 2, 5]), [null, 'double-skip', 'momentum-burst']);
  assert.deepEqual(play([2, 2, 6]), [null, 'double-skip', 'momentum-burst']);
  assert.deepEqual(play([2, 2, 2, 12]).at(-1), 'momentum-burst', 'a longer chain counts too');
});

test('a single +2 is not an established chain', () => {
  assert.deepEqual(play([2, 3]), [null, null]);
  assert.deepEqual(play([2, 5]), [null, null]);
});

test('after a transition, the bigger skip starts its own chain', () => {
  // The POWER SURGE landing is the first +3 of a new chain; the next +3 makes it a pair.
  assert.deepEqual(play([2, 2, 3, 3]), [null, 'double-skip', 'power-surge', 'triple-skip']);
  assert.deepEqual(play([2, 2, 4, 4]), [null, 'double-skip', 'power-surge', 'super-skip']);
  assert.deepEqual(play([2, 2, 3, 2, 2]), [null, 'double-skip', 'power-surge', null, 'double-skip'], 'the +2 chain starts over');
});

test('a +2 chain interrupted by a different skip no longer counts', () => {
  assert.deepEqual(play([2, 2, 1, 3]), [null, 'double-skip', null, null]);
  assert.deepEqual(play([2, 2, 1, 5]), [null, 'double-skip', null, null]);
  assert.deepEqual(play([3, 3, 2, 3]), [null, 'triple-skip', null, null], 'a lone +2 between +3s');
});

test('a failed jump (the combo ended) resets the chain; stale state never fires', () => {
  const chain = new SkipChain(resolveSkipChain(SKIP_CHAIN));
  assert.equal(chain.landing(1, 2), null);
  assert.equal(chain.landing(2, 2)?.id, 'double-skip');
  chain.reset(); // the scene: combo ended (same/lower floor, trunk top, window ran out)
  assert.equal(chain.landing(3, 3), null, 'no POWER SURGE from the broken chain');
  assert.equal(chain.landing(4, 2), null);
  assert.equal(chain.landing(5, 0), null, 'an invalid skip gives nothing ...');
  assert.equal(chain.landing(6, 2), null, '... and breaks the chain');
  assert.equal(chain.landing(7, 2.5), null);
  assert.equal(chain.landing(8, Number.NaN), null);
});

test('a duplicate landing event never counts twice', () => {
  const chain = new SkipChain(resolveSkipChain(SKIP_CHAIN));
  assert.equal(chain.landing(1, 2), null);
  assert.equal(chain.landing(1, 2), null, 'the same landing again: ignored, the chain still 1 long');
  assert.equal(chain.landing(2, 2)?.id, 'double-skip');
  assert.equal(chain.landing(2, 2), null, 'no duplicate reward');
  assert.equal(chain.landing(0, 2), null, 'an older landing: ignored');
  assert.equal(chain.landing(3, 2)?.id, 'double-skip');
});

test('rapid landings: one reward per landing, never more', () => {
  const chain = new SkipChain(resolveSkipChain(SKIP_CHAIN));
  const got = Array.from({ length: 50 }, (_, i) => chain.landing(i, 2));
  assert.equal(got.filter(Boolean).length, 49);
});

test('a disabled reward does not fire; the others still do', () => {
  const cfg = clone();
  cfg.rewards.find((r) => r.id === 'power-surge')!.enabled = false;
  assert.deepEqual(play([2, 2, 3]), [null, 'double-skip', 'power-surge']);
  assert.deepEqual(play([2, 2, 3], cfg), [null, 'double-skip', null]);
  assert.deepEqual(play([2, 2, 5], cfg), [null, 'double-skip', 'momentum-burst']);
});

test('the whole system off: no rewards', () => {
  const cfg = clone();
  cfg.enabled = false;
  assert.deepEqual(resolveSkipChain(cfg), []);
  assert.deepEqual(play([2, 2, 2, 5, 3, 3], cfg), [null, null, null, null, null, null]);
});

test('new wording comes from the config alone', () => {
  const cfg = clone();
  cfg.rewards.find((r) => r.id === 'double-skip')!.text = 'TWO BY TWO!';
  const chain = new SkipChain(resolveSkipChain(cfg));
  chain.landing(1, 2);
  assert.equal(chain.landing(2, 2)?.text, 'TWO BY TWO!');
});

test('changed thresholds are respected', () => {
  const cfg = clone();
  const dbl = cfg.rewards.find((r) => r.id === 'double-skip')!;
  dbl.trigger = { type: 'chain', skip: 2, count: 3 };
  assert.deepEqual(play([2, 2, 2], cfg), [null, null, 'double-skip']);
  const surge = cfg.rewards.find((r) => r.id === 'power-surge')!;
  surge.trigger = { type: 'transition', afterSkip: 2, afterCount: 3, min: 3, max: 3 };
  assert.deepEqual(play([2, 2, 3], cfg), [null, null, null], 'the +2 chain now needs 3');
  assert.deepEqual(play([2, 2, 2, 4], cfg), [null, null, 'double-skip', null], '+4 is past the new max');
});

test('priority: the first that fires wins, transitions before chains', () => {
  const cfg = clone();
  // A chain reward for +3 pairs that would also match the POWER SURGE landing if it came first.
  cfg.rewards.push({ id: 'any-three', enabled: true, text: 'THREE!', color: '#fff', trigger: { type: 'chain', skip: 3, count: 1 }, intensity: 1 });
  assert.deepEqual(play([2, 2, 3], cfg), [null, 'double-skip', 'power-surge']);
  assert.deepEqual(play([3], cfg), ['any-three']);
});

test('invalid config values are handled safely', () => {
  const cfg = clone();
  cfg.speed = -3;
  cfg.timing.popMs = Number.NaN;
  cfg.rewards = [
    { id: 'bad-trigger', enabled: true, text: 'X', color: '#fff', trigger: { type: 'chain', skip: 0, count: 2 }, intensity: 1 },
    { id: 'bad-range', enabled: true, text: 'X', color: '#fff', trigger: { type: 'transition', afterSkip: 2, afterCount: 2, min: 5, max: 3 }, intensity: 1 },
    { id: 'no-text', enabled: true, text: '  ', color: '#fff', trigger: { type: 'chain', skip: 2, count: 2 }, intensity: 1 },
    { id: 'ok', enabled: true, text: 'OK!', color: '#fff', trigger: { type: 'chain', skip: 2, count: 2 }, intensity: 99, holdMs: -5, durationMs: Number.POSITIVE_INFINITY },
    { id: 'ok', enabled: true, text: 'DUPLICATE ID', color: '#fff', trigger: { type: 'chain', skip: 3, count: 2 }, intensity: 1 },
  ];
  const resolved = resolveSkipChain(cfg);
  assert.deepEqual(resolved.map((r) => r.id), ['ok']);
  const ok = resolved[0];
  assert.equal(ok.intensity, cfg.levels.length, 'clamped to the top level');
  assert.equal(ok.timing.popMs, 180, 'a broken pop falls back; a bad speed is 1');
  assert.equal(ok.timing.holdMs, 950, 'a negative hold falls back to the default');
  assert.ok(Object.values(ok.timing).every(Number.isFinite));
});

test('per-reward overrides of the global defaults', () => {
  const cfg = clone();
  cfg.particles = true;
  cfg.speed = 2;
  const dbl = cfg.rewards.find((r) => r.id === 'double-skip')!;
  dbl.holdMs = 1000;
  dbl.durationMs = 1000 + 465; // half the moving phases (930)
  dbl.particles = false;
  const r = resolveSkipChain(cfg).find((x) => x.id === 'double-skip')!;
  assert.deepEqual(r.timing, { popMs: 45, shakeMs: 100, holdMs: 500, fadeMs: 87.5 }, 'halved by the override, halved again by speed 2');
  assert.equal(r.particles, false);
  assert.equal(resolveSkipChain(cfg).find((x) => x.id === 'triple-skip')!.particles, true, 'the others keep the global');
  cfg.particles = false;
  assert.ok(resolveSkipChain(cfg).every((x) => !x.particles), 'the global off wins');
});

test('the default timing is about 1.2 s', () => {
  const t = resolveSkipChain(SKIP_CHAIN)[0].timing;
  assert.equal(t.popMs + t.shakeMs + t.holdMs + t.fadeMs, 1880);
});

test('each reward looks stronger than the one below it', () => {
  const looks = resolveSkipChain(SKIP_CHAIN)
    .sort((a, b) => a.intensity - b.intensity)
    .map((r) => skipChainLook(r, SKIP_CHAIN, false));
  for (let i = 1; i < looks.length; i++) {
    assert.ok(looks[i].peak > looks[i - 1].peak, 'a bigger pop');
    assert.ok(looks[i].shakePx > looks[i - 1].shakePx, 'a harder shake');
    assert.ok(looks[i].glowPx > looks[i - 1].glowPx && looks[i].glowAlpha > looks[i - 1].glowAlpha, 'a bigger, brighter glow');
    assert.ok(looks[i].particles > looks[i - 1].particles, 'more sparkles');
  }
  assert.ok(looks[3].risePx > 0, 'POWER SURGE bursts upward');
  assert.ok(looks.every((l) => l.rays), 'rays at every level (owner, 2026-11-03)');
});

test('reduced motion: a plain fade, nothing moves', () => {
  assert.equal(reducedMotion('system', true), true);
  assert.equal(reducedMotion('system', false), false);
  assert.equal(reducedMotion('always', false), true);
  assert.equal(reducedMotion('never', true), false);
  const top = resolveSkipChain(SKIP_CHAIN)[0];
  const level = SKIP_CHAIN.levels[top.intensity - 1];
  assert.deepEqual(skipChainLook(top, SKIP_CHAIN, true), { reduced: true, size: level.size, flash: 0, cheer: level.cheer, popFrom: 1, peak: 1, shakePx: 0, glowPx: 0, glowAlpha: 0, particles: 0, risePx: 0, floatPx: 0, rays: false });
});

test('a longer chain shakes and glows more, up to a limit', () => {
  const r = resolveSkipChain(SKIP_CHAIN).find((x) => x.id === 'double-skip')!;
  const at = (streak: number) => skipChainLook(r, SKIP_CHAIN, false, streak);
  assert.equal(streakBoost(2, SKIP_CHAIN), 1, 'no count on the words yet, no boost');
  assert.ok(at(3).glowPx > at(2).glowPx && at(3).shakePx > at(2).shakePx);
  assert.ok(at(4).glowPx > at(3).glowPx);
  assert.equal(streakBoost(99, SKIP_CHAIN), SKIP_CHAIN.streakBoost.max);
  assert.ok(at(99).glowAlpha <= 1);
});

test('the intensity multiplier scales the look', () => {
  const cfg = clone();
  cfg.intensityMultiplier = 0;
  const look = skipChainLook(resolveSkipChain(cfg)[0], cfg, false);
  assert.deepEqual([look.peak, look.shakePx, look.particles, look.risePx, look.rays], [1, 0, 0, 0, false]);
});

// Owner, 2026-11-03: "more impactful and encouraging".
test('a chain shows its count once it has grown; a transition never does', () => {
  const rewards = resolveSkipChain(SKIP_CHAIN);
  const chain = new SkipChain(rewards);
  let at = 0;
  chain.landing(++at, 2);
  const second = chain.landing(++at, 2)!;
  assert.equal(rewardWords(second, chain.streak, SKIP_CHAIN), 'DOUBLE SKIP!');
  const third = chain.landing(++at, 2)!;
  assert.equal(rewardWords(third, chain.streak, SKIP_CHAIN), 'DOUBLE SKIP! x3');
  const surge = chain.landing(++at, 3)!;
  assert.equal(rewardWords(surge, 9, SKIP_CHAIN), 'POWER SURGE!');
});

test('stronger rewards are bigger; every one has a cheer; reduced motion never flashes', () => {
  const rewards = resolveSkipChain(SKIP_CHAIN);
  const byId = (id: string) => skipChainLook(rewards.find((r) => r.id === id)!, SKIP_CHAIN, false);
  assert.ok(byId('double-skip').size < byId('triple-skip').size && byId('triple-skip').size < byId('super-skip').size);
  for (const r of rewards) {
    assert.ok(skipChainLook(r, SKIP_CHAIN, false).cheer);
    assert.equal(skipChainLook(r, SKIP_CHAIN, true).flash, 0);
  }
});
