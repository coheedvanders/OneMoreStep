// Unit tests for falling and fading platforms: curves, timing, collision in step with
// the look, and which platforms may get a behaviour.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FADING_PLATFORM, FALLING_PLATFORM } from '../game/src/config/platformConfig.ts';
import { PLACEMENT } from '../shared/src/config/placementConfig.ts';
import { difficultyAt } from '../shared/src/levels/difficulty.ts';
import { behaviorChance, canTakeBehavior, curveAt, fadingCycleMs, fadingOffsetMs, fadingState, fallingPhase, fallingWarnMs, isTimeLimited } from '../shared/src/levels/hazards.ts';

const CHANCES = PLACEMENT.rules.hazards;
// The difficulty by floor in an endless climb (levels/difficulty.ts).
const ENDLESS = (floor: number) => difficultyAt(floor, 'endless', PLACEMENT.rules.difficulty);

test('curves: linear between points, flat outside them', () => {
  const c = [[100, 1200], [1000, 600]] as const;
  assert.equal(curveAt(50, c), 1200);
  assert.equal(curveAt(100, c), 1200);
  assert.equal(curveAt(550, c), 900);
  assert.equal(curveAt(1000, c), 600);
  assert.equal(curveAt(5000, c), 600);
});

test('falling: none before #100; the warning shortens with height, never below the last point', () => {
  assert.equal(behaviorChance('falling', 99, CHANCES, ENDLESS), 0);
  assert.ok(behaviorChance('falling', 100, CHANCES, ENDLESS) > 0);
  assert.ok(behaviorChance('falling', 900, CHANCES, ENDLESS) > behaviorChance('falling', 100, CHANCES, ENDLESS), 'more often higher up');
  assert.ok(behaviorChance('falling', 5000, CHANCES, ENDLESS) < 0.5, 'never most platforms');
  const at100 = fallingWarnMs(100, FALLING_PLATFORM);
  const at1000 = fallingWarnMs(1000, FALLING_PLATFORM);
  assert.equal(at100, 1200);
  assert.equal(at1000, 600);
  assert.ok(fallingWarnMs(500, FALLING_PLATFORM) < at100 && fallingWarnMs(500, FALLING_PLATFORM) > at1000);
  assert.equal(fallingWarnMs(3000, FALLING_PLATFORM), 600);
});

test('falling: ready and solid until landed on, solid while shaking, not solid once it drops', () => {
  const warn = 800;
  assert.deepEqual(fallingPhase(null, warn, FALLING_PLATFORM), { phase: 'ready', solid: true });
  assert.deepEqual(fallingPhase(0, warn, FALLING_PLATFORM), { phase: 'shaking', solid: true });
  assert.deepEqual(fallingPhase(warn - 1, warn, FALLING_PLATFORM), { phase: 'shaking', solid: true });
  assert.deepEqual(fallingPhase(warn, warn, FALLING_PLATFORM), { phase: 'falling', solid: false });
  assert.deepEqual(fallingPhase(warn + FALLING_PLATFORM.dropMs, warn, FALLING_PLATFORM), { phase: 'gone', solid: false });
});

test('fading: none before #500, 10% of eligible platforms at #500, rising gently, configurable', () => {
  assert.equal(behaviorChance('fading', 499, CHANCES, ENDLESS), 0);
  assert.equal(behaviorChance('fading', 500, CHANCES, ENDLESS), 0.1);
  assert.ok(behaviorChance('fading', 1000, CHANCES, ENDLESS) > 0.1);
  assert.ok(behaviorChance('fading', 5000, CHANCES, ENDLESS) <= 0.3);
  assert.equal(behaviorChance('fading', 500, { ...CHANCES, fading: { from: 500, chance: [0.4, 0.5] } }, ENDLESS), 0.4);
});

test('fading: solid exactly while fully there; flickers before going; a faint ghost while gone', () => {
  const t = FADING_PLATFORM;
  const cycle = fadingCycleMs(t);
  let solidMs = 0;
  let phases = new Set<string>();
  for (let ms = 0; ms < cycle; ms += 5) {
    const s = fadingState(ms, t);
    phases.add(s.phase);
    if (s.solid) {
      solidMs += 5;
      assert.ok(s.phase === 'visible' || s.phase === 'warning', `solid only while there (${s.phase} at ${ms})`);
      assert.ok(s.alpha >= t.flickerAlpha, `solid means clearly visible (${s.alpha} at ${ms})`);
    } else {
      assert.ok(s.alpha < 1 || s.phase === 'fadingIn', `not solid means not fully drawn (${s.phase} at ${ms})`);
    }
    if (s.phase === 'gone') assert.equal(s.alpha, t.ghostAlpha);
  }
  assert.deepEqual([...phases].sort(), ['fadingIn', 'fadingOut', 'gone', 'visible', 'warning']);
  assert.ok(Math.abs(solidMs - t.visibleMs) <= 5, `solid ${solidMs} ms of ${t.visibleMs}`);
  // The flicker alternates.
  const warnStart = Math.min(t.fadeMs, t.goneMs / 2) + t.visibleMs - t.warnMs;
  const alphas = [0, 1, 2, 3].map((k) => fadingState(warnStart + k * t.flickerMs + 1, t).alpha);
  assert.deepEqual(alphas, [1, t.flickerAlpha, 1, t.flickerAlpha]);
  // Neighbours start at different points of the cycle, the same every time.
  assert.notEqual(fadingOffsetMs(500, t), fadingOffsetMs(501, t));
  assert.equal(fadingOffsetMs(500, t), fadingOffsetMs(500, t));
});

test('behaviours only on plain standard platforms; leaves and behaviours are time-limited', () => {
  const plain = { kind: 'standard' as const, left: 0, right: 100, h: 0 };
  assert.equal(canTakeBehavior(plain), true);
  assert.equal(canTakeBehavior({ ...plain, store: true }), false);
  assert.equal(canTakeBehavior({ ...plain, mushroom: { at: 0.5 } }), false);
  assert.equal(canTakeBehavior({ ...plain, kind: 'mover', mover: { axis: 'x', range: 50 } }), false);
  assert.equal(canTakeBehavior({ ...plain, behavior: 'falling' }), false);
  assert.equal(isTimeLimited({ ...plain, kind: 'leaf' }), true);
  assert.equal(isTimeLimited({ ...plain, behavior: 'fading' }), true);
  assert.equal(isTimeLimited(plain), false);
});
