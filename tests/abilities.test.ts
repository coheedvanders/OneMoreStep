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

// A chain: two momentum jumps, the second taken `gapMs` after landing the first.
// `useDuring` double jumps are used in its first jump. Returns the second landing's award.
const WINDOW = 700;
function qualifyingChain(n: DoubleJumpCharges, useDuring = 0, r = rules, gapMs = 100) {
  n.groundJump(true, 5000);
  for (let i = 0; i < useDuring; i++) n.use(true);
  n.landing(true, r);
  n.groundJump(true, gapMs);
  return n.landing(true, r);
}
const fresh = (charges = 0) => new DoubleJumpCharges(charges, PER_JUMP, WINDOW);

test('no free double jump: a run starts with the configured charges (0)', () => {
  const n = fresh();
  assert.equal(n.jumps, 0);
  assert.equal(n.canUse(true), false);
  assert.equal(n.use(true), false);
});

test('5 charges make one double jump, and using it spends all 5', () => {
  const n = fresh();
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
  const n = fresh(9);
  assert.equal(n.use(false), false);
  assert.equal(n.charges, 9);
  assert.equal(n.use(true), true);
  assert.equal(n.charges, 4);
  assert.equal(n.use(true), false, '4 charges are not a double jump');
  assert.equal(n.charges, 4);
});

test('the chain window: a momentum jump within it carries the chain on, a late one starts a new chain', () => {
  const n = fresh();
  assert.equal(qualifyingChain(n, 0, rules, WINDOW), 'charge', 'exactly at the window still counts');
  const m = fresh();
  assert.equal(qualifyingChain(m, 0, rules, WINDOW + 1), null, 'too late: a new chain of one');
  // Turning resets momentum but not the chain: the next jump only has to be a momentum
  // jump again, within the window (the time taken to turn and run is part of the gap).
  const k = fresh();
  assert.equal(qualifyingChain(k, 0, rules, 450), 'charge');
});

test('a qualifying chain earns once; ordinary landings, single momentum jumps and non-momentum jumps earn nothing', () => {
  const n = fresh();
  n.groundJump(false, 5000);
  assert.equal(n.landing(false, rules), null);
  n.groundJump(true, 100); // after an ordinary landing: a new chain of one
  assert.equal(n.landing(true, rules), null);
  n.groundJump(false, 100); // not a momentum jump: breaks the chain
  assert.equal(n.landing(false, rules), null);
  assert.equal(n.charges, 0);
  assert.equal(qualifyingChain(n), 'charge');
  n.groundJump(true, 100); // a third momentum jump in the same chain
  assert.equal(n.landing(true, rules), null);
  assert.equal(n.charges, 1);
});

test('a chain that used a double jump earns nothing, however many and wherever', () => {
  const n = fresh(10);
  assert.equal(qualifyingChain(n, 1), 'spent');
  assert.equal(n.charges, 5);
  const m = fresh(10);
  assert.equal(qualifyingChain(m, 2), 'spent');
  assert.equal(m.charges, 0);
  const k = fresh(5);
  k.groundJump(true, 5000);
  k.landing(true, rules);
  k.groundJump(true, 100);
  k.use(true); // in the chain's second jump
  assert.equal(k.landing(true, rules), 'spent');
  assert.equal(k.charges, 0);
});

test('the used flag holds through the chain and clears only when a new chain starts', () => {
  const n = fresh(5);
  n.groundJump(true, 5000);
  n.use(true);
  assert.equal(n.sequenceSpent, true);
  n.landing(true, rules); // an intermediate landing doesn't clear it
  n.groundJump(true, 100); // a chained jump doesn't either
  assert.equal(n.sequenceSpent, true);
  n.landing(true, rules);
  n.groundJump(true, 5000); // too late: the next independent chain
  assert.equal(n.sequenceSpent, false);
  n.landing(true, rules);
  n.groundJump(true, 100);
  assert.equal(n.landing(true, rules), 'charge');
});

test('charges stop at the capacity (in double jumps), and a lower capacity keeps what is held', () => {
  const n = fresh(14);
  assert.equal(qualifyingChain(n), 'doubleJump');
  assert.equal(n.jumps, 3);
  assert.equal(qualifyingChain(n), 'capped');
  assert.equal(n.charges, 15);
  // A later tier with capacity 1: the 3 double jumps held stay, nothing is added.
  assert.equal(qualifyingChain(n, 0, { capacity: 1, reward: 1 }), 'capped');
  assert.equal(n.jumps, 3);
  // A larger reward is clipped to the capacity.
  const m = fresh(13);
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
