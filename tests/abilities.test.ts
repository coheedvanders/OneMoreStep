// Unit tests for double-jump charges, mana, the store, the treat balance, treat
// placement, and store platforms in generated climbs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { savedWorld } from './savedLayout.ts';
import { validateWorld } from '../shared/src/content/schema.ts';
import { defaultPlan, rangeOf, type ClimbPlatform } from '../shared/src/levels/climb.ts';
import { generateClimbPlatforms, mulberry32 } from '../shared/src/levels/generator.ts';
import { assistedReach, momentumReach } from '../shared/src/levels/placement.ts';
import { PLACEMENT as PLACEMENT_RULES } from '../shared/src/config/placementConfig.ts';
import { jumpRise, type ReachParams } from '../shared/src/levels/reach.ts';
import { bonusHeight, generateClimbTreats, placeTreats, type TreatPlacement } from '../shared/src/levels/treats.ts';
import { DoubleJumpCharges, HeightRecord } from '../game/src/state/doubleJumpCharges.ts';
import { ManaPool } from '../game/src/state/manaPool.ts';
import { buyItem, storeOffer, type StoreBalances } from '../game/src/state/store.ts';
import { loadTreats, parseTreats, saveTreats, serializeTreats, TREATS_KEY } from '../game/src/state/treatStore.ts';

// Capacity in double jumps (3 = 15 charges); 1 charge per qualifying landing.
const rules = { capacity: 3, reward: 1 };
const PER_JUMP = 5;

// The same physics values the game uses (reachConfig.ts), without Phaser.
const P: ReachParams = {
  jumpVelocity: 1040, gravity: 2600, runSpeed: 400, bodyWidth: 72, bodyHeight: 116, launchVelocity: 1500,
  capOfHost: 0.5, bodyOfCap: 0.6, mushroomHeightPerHostWidth: 0.35, trunkCorePerHeight: 0.3, trunkTopInsetPerHeight: 0.1,
  jumpEfficiency: 199 / 208, launchEfficiency: 389 / 433, riseSafety: 0.85, reachSafety: 0.8,
};
// The placement rules' reach for these physics values (Boba's Pounce rise, ~148 px).
const REACH = { normal: P, momentum: momentumReach(P, 0.5, 600), skill: assistedReach(P, { doubleJumps: 0, skillRise: 148 }), doubleJump: assistedReach(P, { doubleJumps: 1, skillRise: 148 }) };
const PLACEMENT: TreatPlacement = { route: 0.15, bonus: 0.04, aboveSurface: 48, bonusFeetRise: 1.4, hitRadius: 24 };

// One jump sequence: a jump from the ground, `useDuring` double jumps in the air,
// then a landing (`rose`: on a different, higher platform). Returns the award.
function hop(n: DoubleJumpCharges, rose = true, useDuring = 0, r = rules) {
  n.groundJump();
  for (let i = 0; i < useDuring; i++) n.use(true);
  return n.landing(rose, r);
}
const fresh = (charges = 0) => new DoubleJumpCharges(charges, PER_JUMP);

test('no free double jump: a run starts with the configured charges (0)', () => {
  const n = fresh();
  assert.equal(n.jumps, 0);
  assert.equal(n.canUse(true), false);
  assert.equal(n.use(true), false);
});

test('5 charges make one double jump, and using it spends all 5', () => {
  const n = fresh();
  for (let i = 1; i <= 4; i++) {
    assert.equal(hop(n), 'charge');
    assert.equal(n.progress, i);
    assert.equal(n.jumps, 0);
  }
  assert.equal(hop(n), 'doubleJump');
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

test('a jump from the ground landing higher on another platform earns; anything else earns nothing', () => {
  const n = fresh();
  assert.equal(hop(n, false), null, 'same platform, or not higher');
  assert.equal(n.landing(true, rules), null, 'a landing without a jump from the ground (walked off, fell)');
  assert.equal(hop(n, true), 'charge');
  assert.equal(n.landing(true, rules), null, 'one landing per jump: a second landing (a bounce) earns nothing');
  assert.equal(n.charges, 1);
});

test('a sequence that used a double jump earns nothing; the flag clears at the next ground jump', () => {
  const n = fresh(10);
  assert.equal(hop(n, true, 1), 'spent');
  assert.equal(n.charges, 5);
  const m = fresh(10);
  assert.equal(hop(m, true, 2), 'spent');
  assert.equal(m.charges, 0);
  const k = fresh(5);
  k.groundJump();
  k.use(true);
  assert.equal(k.sequenceSpent, true);
  assert.equal(k.landing(true, rules), 'spent');
  k.groundJump();
  assert.equal(k.sequenceSpent, false, 'the next jump from the ground clears it');
  assert.equal(k.landing(true, rules), 'charge');
});

test('charges stop at the capacity (in double jumps), and a lower capacity keeps what is held', () => {
  const n = fresh(14);
  assert.equal(hop(n), 'doubleJump');
  assert.equal(n.jumps, 3);
  assert.equal(hop(n), 'capped');
  assert.equal(n.charges, 15);
  // A later tier with capacity 1: the 3 double jumps held stay, nothing is added.
  assert.equal(hop(n, true, 0, { capacity: 1, reward: 1 }), 'capped');
  assert.equal(n.jumps, 3);
  // A larger reward is clipped to the capacity.
  const m = fresh(13);
  hop(m, true, 0, { capacity: 3, reward: 4 });
  assert.equal(m.charges, 15);
  // The store's refill never passes the capacity either.
  const k = fresh(12);
  assert.equal(k.restore(5, rules), 3);
  assert.equal(k.charges, 15);
  assert.equal(k.restore(5, rules), 0);
});

test('mana: a skill is paid once when affordable; never below 0 or above the max', () => {
  const m = new ManaPool(100, 100);
  assert.equal(m.spend(35), true);
  assert.equal(m.value, 65);
  assert.equal(m.spend(35), true);
  assert.equal(m.spend(35), false, 'not enough: nothing taken');
  assert.equal(m.value, 30);
  assert.equal(m.canAfford(25), true);
  assert.equal(m.restore(50), 50);
  assert.equal(m.restore(50), 20, 'clipped to the max');
  assert.equal(m.value, 100);
  assert.equal(new ManaPool(150, 100).value, 100);
  assert.equal(new ManaPool(-5, 100).value, 0);
});

test('store: a limit counts purchases per item, then it is sold out with nothing taken', () => {
  const mana = { id: 'mana' as const, price: 10, amount: 50, limit: 2 };
  const jump = { id: 'doubleJump' as const, price: 15, amount: 1, limit: 25 };
  const start: StoreBalances = { treats: 100, mana: 0, manaMax: 100, charges: 0, chargesMax: 150, chargesPerJump: 5 };
  assert.equal(storeOffer(mana, start).left, 2);
  const one = buyItem(mana, { ...start, mana: 90 })!;
  assert.equal(one.mana, 100, 'cut short by capacity');
  assert.equal(storeOffer(mana, { ...one, mana: 0 }).left, 1, 'counts even when the restore was cut short');
  const two = buyItem(mana, { ...one, mana: 0 })!;
  const out = storeOffer(mana, { ...two, mana: 0 });
  assert.deepEqual([out.left, out.soldOut, out.canBuy, out.full], [0, true, false, false]);
  assert.equal(buyItem(mana, { ...two, mana: 0 }), null, 'sold out: balances unchanged');
  assert.equal(storeOffer(jump, two).left, 25, 'each item counts on its own');
  assert.equal(storeOffer({ ...mana, limit: undefined }, two).left, null, 'no limit');
  assert.equal(storeOffer(mana, { ...two, mana: 0, bought: {} }).left, 2, 'a new climb starts empty');
});

test('store: buys only when affordable and not full, takes the price once, restores up to capacity', () => {
  const mana = { id: 'mana' as const, price: 10, amount: 50 };
  const b: StoreBalances = { treats: 30, mana: 70, manaMax: 100, charges: 2, chargesMax: 15, chargesPerJump: 5 };
  assert.deepEqual(storeOffer(mana, b), { item: mana, restores: 30, affordable: true, full: false, left: null, soldOut: false, canBuy: true });
  const after = buyItem(mana, b);
  assert.deepEqual(after, { ...b, treats: 20, mana: 100, bought: { mana: 1 } });
  assert.equal(storeOffer(mana, after!).full, true);
  assert.equal(buyItem(mana, after!), null, 'full: nothing taken');
  const poor = { ...b, treats: 9 };
  assert.equal(storeOffer(mana, poor).affordable, false);
  assert.equal(buyItem(mana, poor), null, 'too few treats: balances unchanged, never negative');
});

test('store: the double-jump item adds whole double jumps (15 treats = 1 double jump), up to capacity', () => {
  const dj = { id: 'doubleJump' as const, price: 15, amount: 1 };
  const b: StoreBalances = { treats: 40, mana: 100, manaMax: 100, charges: 2, chargesMax: 15, chargesPerJump: 5 };
  assert.equal(storeOffer(dj, b).restores, 1, 'one double jump');
  const one = buyItem(dj, b)!;
  assert.deepEqual(one, { ...b, treats: 25, charges: 7, bought: { doubleJump: 1 } }, '1 double jump, the 2 charges towards the next one kept');
  const two = buyItem(dj, one)!;
  assert.deepEqual(two, { ...one, treats: 10, charges: 12, bought: { doubleJump: 2 } });
  // At 3 of 3 double jumps it is full; at 2 + 3 charges one more fits, the extra charges are dropped.
  assert.equal(storeOffer(dj, { ...b, charges: 15 }).full, true);
  assert.deepEqual(buyItem(dj, { ...b, charges: 13 }), { ...b, treats: 25, charges: 15, bought: { doubleJump: 1 } });
  // A larger amount is cut to the room left.
  assert.equal(storeOffer({ ...dj, amount: 2 }, { ...b, charges: 10 }).restores, 1);
});

test('every 200th floor is a store platform, a plain standard one', () => {
  const world = savedWorld();
  const plan = defaultPlan(world.tiers);
  for (const seed of [1, 42, 977]) {
    const platforms = generateClimbPlatforms(plan, world.tiers, seed, PLACEMENT_RULES.rules, REACH).platforms;
    const stores = platforms.flatMap((p, i) => (p.store ? [i + 1] : []));
    assert.deepEqual(stores, [200, 400, 600, 800], `seed ${seed}`);
    for (const n of stores) {
      const p = platforms[n - 1];
      assert.ok(p.kind === 'standard' && !p.mover && !p.mushroom, `#${n} is plain`);
    }
    assert.equal(generateClimbTreats(plan, platforms, seed, PLACEMENT, P).filter((t) => stores.some((n) => Math.round((platforms[n - 1].left + platforms[n - 1].right) / 2) === t.x && t.h >= platforms[n - 1].h && t.h - platforms[n - 1].h < 400)).length, 0, 'no treats on stores');
  }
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
  const world = savedWorld();
  const plan = defaultPlan(world.tiers);
  const platforms = generateClimbPlatforms(plan, world.tiers, 42, PLACEMENT_RULES.rules, REACH).platforms;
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

// Owner, 2026-11-03: floor 0 to 1, back down and up again farmed charges.
test('a height pays once a run: going back down and up again earns nothing', () => {
  const heights = new HeightRecord();
  const n = new DoubleJumpCharges(0, 5);
  const land = (from: number, to: number): unknown => {
    n.groundJump();
    const award = n.landing(to >= from + 8 && heights.beats(to, 8), { capacity: 25, reward: 1 });
    if (award === 'charge') heights.note(to);
    return award;
  };
  assert.equal(land(0, 150), 'charge', 'the first climb to floor 1');
  assert.equal(land(150, 0), null, 'dropping back');
  for (let i = 0; i < 5; i++) assert.equal(land(0, 150), null, 'the same height again');
  assert.equal(n.charges, 1);
  assert.equal(land(150, 300), 'charge', 'a new height pays again');
});
