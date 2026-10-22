// Unit tests for Nitro charges, the treat balance, and treat placement.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { validateWorld } from '../src/game/content/schema.ts';
import { defaultPlan, rangeOf, type ClimbPlatform } from '../src/game/levels/climb.ts';
import { generateClimbPlatforms, mulberry32 } from '../src/game/levels/generator.ts';
import { jumpRise, type ReachParams } from '../src/game/levels/reach.ts';
import { bonusHeight, generateClimbTreats, placeTreats, type TreatPlacement } from '../src/game/levels/treats.ts';
import { NitroCharges } from '../src/game/state/nitroCharges.ts';
import { loadTreats, parseTreats, saveTreats, serializeTreats, TREATS_KEY } from '../src/game/state/treatStore.ts';

const rules = { capacity: 5, reward: 1 };

// The same physics values the game uses (reachConfig.ts), without Phaser.
const P: ReachParams = {
  jumpVelocity: 1040, gravity: 2600, runSpeed: 400, bodyWidth: 72, bodyHeight: 116, launchVelocity: 1500,
  capOfHost: 0.5, bodyOfCap: 0.6, mushroomHeightPerHostWidth: 0.35, trunkCorePerHeight: 0.3, trunkTopInsetPerHeight: 0.1,
  jumpEfficiency: 199 / 208, launchEfficiency: 389 / 433, riseSafety: 0.85, reachSafety: 0.8,
};
const PLACEMENT: TreatPlacement = { route: 0.15, bonus: 0.04, aboveSurface: 48, bonusFeetRise: 1.4, hitRadius: 24 };

// A chain: the first momentum jump (chain 0) starts a sequence; landing the second
// (chain 1) qualifies.
function qualifyingChain(n: NitroCharges, spendDuring = 0) {
  n.groundJump(0);
  for (let i = 0; i < spendDuring; i++) n.use(true);
  n.landing(true, 0, rules);
  n.groundJump(1);
  return n.landing(true, 1, rules);
}

test('starts with the configured charges; a midair use spends exactly one', () => {
  const n = new NitroCharges(2);
  assert.equal(n.count, 2);
  assert.equal(n.use(true), true);
  assert.equal(n.count, 1);
});

test('never spends while grounded or empty', () => {
  const n = new NitroCharges(1);
  assert.equal(n.use(false), false);
  assert.equal(n.count, 1);
  n.use(true);
  assert.equal(n.use(true), false);
  assert.equal(n.count, 0);
  assert.equal(n.canUse(true), false);
});

test('a qualifying chain without spending earns the reward, once per chain', () => {
  const n = new NitroCharges(2);
  assert.equal(qualifyingChain(n), 'awarded');
  assert.equal(n.count, 3);
  // Carrying the same chain on earns nothing more.
  n.groundJump(2);
  assert.equal(n.landing(true, 2, rules), null);
  assert.equal(n.count, 3);
});

test('ordinary landings and single momentum jumps earn nothing', () => {
  const n = new NitroCharges(2);
  n.groundJump(0);
  assert.equal(n.landing(false, 0, rules), null);
  n.groundJump(0);
  assert.equal(n.landing(true, 0, rules), null);
  assert.equal(n.count, 2);
});

test('a chain that spent a charge earns nothing, even with several spends or a qualifying landing', () => {
  const n = new NitroCharges(3);
  assert.equal(qualifyingChain(n, 1), 'spent');
  assert.equal(n.count, 2);
  const m = new NitroCharges(3);
  assert.equal(qualifyingChain(m, 2), 'spent');
  assert.equal(m.count, 1);
  // Spending during the second jump of the chain disqualifies it too.
  const k = new NitroCharges(3);
  k.groundJump(0);
  k.landing(true, 0, rules);
  k.groundJump(1);
  k.use(true);
  assert.equal(k.landing(true, 1, rules), 'spent');
  assert.equal(k.count, 2);
});

test('the spent flag holds through the chain and clears only when a new chain starts', () => {
  const n = new NitroCharges(3);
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
  assert.equal(n.landing(true, 1, rules), 'awarded');
});

test('charges stop at the capacity, and a lower capacity keeps what is held', () => {
  const n = new NitroCharges(4);
  assert.equal(qualifyingChain(n), 'awarded');
  assert.equal(n.count, 5);
  assert.equal(qualifyingChain(n), 'capped');
  assert.equal(n.count, 5);
  // A later tier with capacity 3: the 5 held stay, nothing is added.
  n.groundJump(0);
  n.landing(true, 0, rules);
  n.groundJump(1);
  assert.equal(n.landing(true, 1, { capacity: 3, reward: 1 }), 'capped');
  assert.equal(n.count, 5);
  // A larger reward is clipped to the capacity.
  const m = new NitroCharges(4);
  m.groundJump(0);
  m.landing(true, 0, rules);
  m.groundJump(1);
  m.landing(true, 1, { capacity: 5, reward: 3 });
  assert.equal(m.count, 5);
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
