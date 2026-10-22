// Unit tests for double-jump charges, the treat balance, and treat placement.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { validateWorld } from '../src/game/content/schema.ts';
import { defaultPlan, rangeOf, type ClimbPlatform } from '../src/game/levels/climb.ts';
import { generateClimbPlatforms, mulberry32 } from '../src/game/levels/generator.ts';
import { jumpRise, type ReachParams } from '../src/game/levels/reach.ts';
import { bonusHeight, generateClimbTreats, placeTreats, type TreatPlacement } from '../src/game/levels/treats.ts';
import { DoubleJumpCharges } from '../src/game/state/doubleJumpCharges.ts';
import { loadTreats, parseTreats, saveTreats, serializeTreats, TREATS_KEY } from '../src/game/state/treatStore.ts';

// Capacity in double jumps (3 = 15 charges); 1 charge per qualifying chain.
const rules = { capacity: 3, reward: 1 };
const PER_JUMP = 5;

// The same physics values the game uses (reachConfig.ts), without Phaser.
const P: ReachParams = {
  jumpVelocity: 1040, gravity: 2600, runSpeed: 400, bodyWidth: 72, bodyHeight: 116, launchVelocity: 1500,
  capOfHost: 0.5, bodyOfCap: 0.6, mushroomHeightPerHostWidth: 0.35, trunkCorePerHeight: 0.3, trunkTopInsetPerHeight: 0.1,
  jumpEfficiency: 199 / 208, launchEfficiency: 389 / 433, riseSafety: 0.85, reachSafety: 0.8,
};
const PLACEMENT: TreatPlacement = { route: 0.15, bonus: 0.04, aboveSurface: 48, bonusFeetRise: 1.4, hitRadius: 24 };

// A chain: the first momentum jump (chain 0) starts a sequence; landing the second
// (chain 1) qualifies. `useDuring` double jumps are used in its first jump.
function qualifyingChain(n: DoubleJumpCharges, useDuring = 0, r = rules) {
  n.groundJump(0);
  for (let i = 0; i < useDuring; i++) n.use(true);
  n.landing(true, 0, r);
  n.groundJump(1);
  return n.landing(true, 1, r);
}

test('no free double jump: a run starts with the configured charges (0)', () => {
  const n = new DoubleJumpCharges(0, PER_JUMP);
  assert.equal(n.jumps, 0);
  assert.equal(n.canUse(true), false);
  assert.equal(n.use(true), false);
});

test('5 charges make one double jump, and using it spends all 5', () => {
  const n = new DoubleJumpCharges(0, PER_JUMP);
  for (let i = 1; i <= 4; i++) {
    assert.equal(qualifyingChain(n), 'charge');
    assert.equal(n.progress, i);
    assert.equal(n.jumps, 0);
  }
  assert.equal(qualifyingChain(n), 'doubleJump');
  assert.equal(n.jumps, 1);
  assert.equal(n.progress, 0);
  assert.equal(n.use(true), true);
  assert.equal(n.charges, 0);
});

test('never used while grounded or not ready', () => {
  const n = new DoubleJumpCharges(9, PER_JUMP);
  assert.equal(n.use(false), false);
  assert.equal(n.charges, 9);
  assert.equal(n.use(true), true);
  assert.equal(n.charges, 4);
  assert.equal(n.use(true), false, '4 charges are not a double jump');
  assert.equal(n.charges, 4);
});

test('a qualifying chain earns once; ordinary landings and single momentum jumps earn nothing', () => {
  const n = new DoubleJumpCharges(0, PER_JUMP);
  n.groundJump(0);
  assert.equal(n.landing(false, 0, rules), null);
  n.groundJump(0);
  assert.equal(n.landing(true, 0, rules), null);
  assert.equal(n.charges, 0);
  assert.equal(qualifyingChain(n), 'charge');
  n.groundJump(2); // carrying the same chain on
  assert.equal(n.landing(true, 2, rules), null);
  assert.equal(n.charges, 1);
});

test('a chain that used a double jump earns nothing, however many and wherever', () => {
  const n = new DoubleJumpCharges(10, PER_JUMP);
  assert.equal(qualifyingChain(n, 1), 'spent');
  assert.equal(n.charges, 5);
  const m = new DoubleJumpCharges(10, PER_JUMP);
  assert.equal(qualifyingChain(m, 2), 'spent');
  assert.equal(m.charges, 0);
  const k = new DoubleJumpCharges(5, PER_JUMP);
  k.groundJump(0);
  k.landing(true, 0, rules);
  k.groundJump(1);
  k.use(true); // in the chain's second jump
  assert.equal(k.landing(true, 1, rules), 'spent');
  assert.equal(k.charges, 0);
});

test('the used flag holds through the chain and clears only when a new chain starts', () => {
  const n = new DoubleJumpCharges(5, PER_JUMP);
  n.groundJump(0);
  n.use(true);
  assert.equal(n.sequenceSpent, true);
  n.landing(true, 0, rules); // an intermediate landing doesn't clear it
  n.groundJump(1); // a chained jump doesn't either
  assert.equal(n.sequenceSpent, true);
  n.landing(true, 1, rules);
  n.groundJump(0); // the next independent sequence
  assert.equal(n.sequenceSpent, false);
  n.landing(true, 0, rules);
  n.groundJump(1);
  assert.equal(n.landing(true, 1, rules), 'charge');
});

test('charges stop at the capacity (in double jumps), and a lower capacity keeps what is held', () => {
  const n = new DoubleJumpCharges(14, PER_JUMP);
  assert.equal(qualifyingChain(n), 'doubleJump');
  assert.equal(n.jumps, 3);
  assert.equal(qualifyingChain(n), 'capped');
  assert.equal(n.charges, 15);
  // A later tier with capacity 1: the 3 double jumps held stay, nothing is added.
  assert.equal(qualifyingChain(n, 0, { capacity: 1, reward: 1 }), 'capped');
  assert.equal(n.jumps, 3);
  // A larger reward is clipped to the capacity.
  const m = new DoubleJumpCharges(13, PER_JUMP);
  qualifyingChain(m, 0, { capacity: 3, reward: 4 });
  assert.equal(m.charges, 15);
});

test('the treat balance round-trips, falls back safely, and rejects nonsense', () => {
  const data = new Map<string, string>();
  const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
  assert.equal(loadTreats(storage), 0);
  assert.equal(saveTreats(12, storage), true);
  assert.equal(loadTreats(storage), 12);
  assert.equal(parseTreats(serializeTreats(7)), 7);
  for (const raw of [null, '', 'x', '{}', '{"v":2,"total":3}', '{"v":1,"total":-1}', '{"v":1,"total":1.5}', '{"v":1,"total":"3"}']) assert.equal(parseTreats(raw), null, String(raw));
  assert.equal(saveTreats(-1, storage), false);
  assert.equal(data.get(TREATS_KEY), serializeTreats(12));
  const throwing = { getItem: () => { throw new Error('SecurityError'); }, setItem: () => { throw new Error('QuotaExceededError'); } };
  assert.equal(loadTreats(throwing), 0);
  assert.equal(saveTreats(3, throwing), false);
  assert.equal(loadTreats(null), 0);
});

test('treats go on standard and leaf platforms only, route ones just above, bonus ones out of normal reach', () => {
  const platforms: ClimbPlatform[] = [];
  for (let i = 0; i < 400; i++) {
    const kind = i % 7 === 3 ? 'mover' : i % 5 === 0 ? 'leaf' : 'standard';
    const left = i % 2 ? 100 : 450;
    platforms.push({ kind, left, right: left + 160, h: 100 * (i + 1), ...(kind === 'mover' ? { mover: { axis: 'x' as const, range: 100 } } : {}), ...(i % 11 === 0 && kind === 'standard' ? { mushroom: { at: 0.5 } } : {}) });
  }
  const treats = placeTreats(platforms, 0, platforms.length, { ...PLACEMENT, route: 0.3, bonus: 0.3 }, mulberry32(7), P);
  assert.ok(treats.length > 50);
  const bonus = bonusHeight(PLACEMENT, P);
  for (const t of treats) {
    const host = platforms.find((p) => Math.round((p.left + p.right) / 2) === t.x && (t.h === p.h + 48 || t.h === Math.round(p.h + bonus)));
    assert.ok(host, `treat at ${t.x}, ${t.h} has a host`);
    assert.ok(host.kind !== 'mover' && !host.mushroom);
  }
  // A bonus treat is above what a normal jump's head reaches from its host.
  assert.ok(bonus - P.bodyHeight - PLACEMENT.hitRadius > jumpRise(P) * 1.3);
});

test('generated climbs get treats in auto ranges only, the same every time', () => {
  const world = validateWorld(JSON.parse(readFileSync(new URL('../content/worlds/the-sprout-trail/world.json', import.meta.url), 'utf8')), 'world.json');
  const plan = defaultPlan(world.tiers);
  const platforms = generateClimbPlatforms(plan, world.tiers, 42, P);
  const a = generateClimbTreats(plan, platforms, 42, PLACEMENT, P);
  const b = generateClimbTreats(plan, platforms, 42, PLACEMENT, P);
  assert.deepEqual(a, b);
  assert.ok(a.length > 80 && a.length < 400, `${a.length} treats`);
  const bonus = Math.round(bonusHeight(PLACEMENT, P));
  for (const t of a) {
    const i = platforms.findIndex((p) => Math.round((p.left + p.right) / 2) === t.x && (t.h === p.h + 48 || t.h === p.h + bonus));
    assert.ok(i >= 0, 'every treat has a host');
    assert.equal(rangeOf(plan, i + 1)?.range.mode, 'auto', `treat over #${i + 1} is in an auto range`);
  }
});
