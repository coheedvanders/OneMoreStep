// Custom climbs in the game (owner, 2026-11-13; Phase 3): drafts on the device, the stage table,
// making a climb from a draft the API will accept, and regenerating a stretch.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { PLACEMENT } from '../shared/src/config/placementConfig.ts';
import { validateWorld } from '../shared/src/content/schema.ts';
import { assistedReach, momentumReach, riseFor, type PlacementReach } from '../shared/src/levels/placement.ts';
import type { ReachParams } from '../shared/src/levels/reach.ts';
import { CLIMB_DRAFTS_KEY, ClimbDrafts, MAX_DRAFTS, parseDrafts, type ClimbDraft } from '../game/src/state/climbDrafts.ts';
import { boardWorldId, climbAction, climbCode, climbState, isCustomBoard, mineList, readClimbCode, versionToPlay } from '../game/src/custom/myClimbs.ts';
import type { CustomClimbModel } from '../shared/src/services/OperationService.ts';
import { defaultRows, draftProblems, makeCustomClimb, makerStages, regenerateFloors, tidyName, totalFloors, uploadProblems, type MakeDeps } from '../game/src/custom/makeClimb.ts';

const WORLD_FILE = 'game/content/worlds/the-sprout-trail/world.json';
const TIERS = validateWorld(JSON.parse(readFileSync(new URL(`../${WORLD_FILE}`, import.meta.url), 'utf8')), WORLD_FILE).tiers;
const P: ReachParams = {
  jumpVelocity: 1040, gravity: 2600, runSpeed: 400, bodyWidth: 72, bodyHeight: 116, launchVelocity: 1500, capOfHost: 0.5, bodyOfCap: 0.8,
  mushroomHeightPerHostWidth: 0.5 * 0.9229, trunkCorePerHeight: 431 / 1215, trunkTopInsetPerHeight: 16 / 1215, jumpEfficiency: 199 / 208,
  launchEfficiency: 389 / 433, riseSafety: 0.85, reachSafety: 0.8,
};
const REACH: PlacementReach = { normal: P, momentum: momentumReach(P, 0.5, 600), skill: assistedReach(P, { doubleJumps: 0, skillRise: riseFor(900, P) }), doubleJump: assistedReach(P, { doubleJumps: 1, skillRise: riseFor(900, P) }) };
const DEPS: MakeDeps = { rules: PLACEMENT.rules, reach: REACH, treats: { route: 0.15, bonus: 0.04, aboveSurface: 48, bonusFeetRise: 1.4, hitRadius: 24 }, reachParams: P };

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};

const draft = (over: Partial<ClimbDraft> = {}): ClimbDraft => ({ id: 'd1', world: 'the-sprout-trail', name: 'Mossy Leap', visibility: 'private', floors: [20, 20, 20, 20], treats: [4, 4, 4, 4], seed: 12345, regenerated: [], updatedAt: 1, ...over });

test('drafts: up to 3, newest first, replaced by id, and only valid ones read', () => {
  const s = memory();
  const drafts = new ClimbDrafts(s);
  for (let i = 1; i <= MAX_DRAFTS; i++) assert.equal(drafts.save(draft({ id: `d${i}`, updatedAt: i })), true);
  assert.equal(drafts.canAdd(), false);
  assert.equal(drafts.save(draft({ id: 'd4' })), false, 'a fourth is refused');
  assert.equal(drafts.save(draft({ id: 'd1', name: 'Renamed', updatedAt: 9 })), true, 'an existing one can change');
  assert.deepEqual(drafts.list().map((d) => d.id), ['d1', 'd3', 'd2']);
  drafts.remove('d3');
  assert.equal(drafts.canAdd(), true);
  assert.equal(drafts.save(draft({ id: 'bad', floors: [-1, 0, 0, 0] })), false, 'a bad draft is never saved');
  for (const raw of [null, 'nope', '{"v":2,"drafts":[]}', '{"v":1,"drafts":"x"}']) assert.equal(parseDrafts(raw), null, String(raw));
  s.setItem(CLIMB_DRAFTS_KEY, JSON.stringify({ v: 1, drafts: [draft(), { ...draft({ id: 'x' }), floors: 'lots' }] }));
  assert.deepEqual(new ClimbDrafts(s).list().map((d) => d.id), ['d1']);
});

test('drafts: blocked storage keeps the session copy and never throws', () => {
  const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
  const drafts = new ClimbDrafts(broken);
  assert.equal(drafts.save(draft()), true);
  assert.equal(drafts.list().length, 1);
});

test('the stage table: the world’s stages without its endless one, a default near 150 floors', () => {
  assert.deepEqual(makerStages(TIERS).map((t) => t.id), ['starting', 'lower', 'mid', 'higher']);
  const rows = defaultRows(TIERS);
  assert.equal(rows.floors.length, 4);
  assert.ok(Math.abs(totalFloors(rows.floors) - 150) <= 2);
  assert.deepEqual(draftProblems({ name: 'Mossy Leap', floors: rows.floors }, true), []);
  assert.equal(draftProblems({ name: 'Mossy Leap', floors: [10, 10, 10, 10] }, false).length, 1, 'under 50 floors');
  assert.equal(draftProblems({ name: 'Mossy Leap', floors: [200, 200, 200, 0] }, false).length, 1, 'over 500 floors');
  assert.equal(draftProblems({ name: 'No', floors: rows.floors }, true).length, 1, 'a name only matters for creating');
  assert.equal(draftProblems({ name: 'No', floors: rows.floors }, false).length, 0);
  assert.equal(tidyName('  Mossy   Leap! '), 'Mossy Leap!');
  assert.equal(tidyName('<b>bad</b>'), null);
});

test('a draft makes the same climb every time, and the API would accept it', () => {
  const made = makeCustomClimb(draft(), TIERS, DEPS);
  assert.equal(made.platforms.length, 80);
  assert.equal(made.type, 'atlas');
  assert.equal(made.world, 'the-sprout-trail');
  assert.deepEqual(uploadProblems(made, 'the-sprout-trail'), []);
  assert.deepEqual(makeCustomClimb(draft(), TIERS, DEPS).platforms, made.platforms, 'same seed, same layout');
  assert.notDeepEqual(makeCustomClimb(draft({ seed: 999 }), TIERS, DEPS).platforms, made.platforms, 'a new seed, a new layout');
  assert.ok((made.treats ?? []).length > 0);
  assert.deepEqual(uploadProblems(made, 'another-world'), ['world must be the base world']);
  assert.deepEqual(uploadProblems({ ...made, platforms: made.platforms.slice(0, 40) }, 'the-sprout-trail'), ['50 to 500 platforms']);
});

test('regenerating a stretch changes only that stretch and keeps the climb valid', () => {
  const made = makeCustomClimb(draft(), TIERS, DEPS);
  const again = regenerateFloors(made, 30, 45, 4242, TIERS, DEPS);
  assert.equal(again.platforms.length, made.platforms.length);
  assert.deepEqual(again.platforms.slice(0, 29), made.platforms.slice(0, 29), 'below the stretch stays');
  assert.notDeepEqual(again.platforms.slice(29, 45), made.platforms.slice(29, 45), 'the stretch is new');
  assert.deepEqual(uploadProblems(again, 'the-sprout-trail'), []);
  // Kept in the draft, the stretch comes back the same.
  const withStretch = makeCustomClimb(draft({ regenerated: [{ from: 30, to: 45, seed: 4242 }] }), TIERS, DEPS);
  assert.deepEqual(withStretch.platforms, again.platforms);
  assert.deepEqual(regenerateFloors(made, 50, 40, 1, TIERS, DEPS), made, 'a backwards stretch changes nothing');
});

test('my climbs: what each shows, and which version PLAY plays', () => {
  assert.equal(climbState({ pendingVersion: 1 }), 'pending');
  assert.equal(versionToPlay({ pendingVersion: 1 }), 1, 'the creator plays the new one to publish it');
  assert.equal(climbState({ reviewVersion: 1 }), 'review');
  assert.equal(versionToPlay({ pendingVersion: null, playableVersion: null }), null, 'nothing to play while in review');
  assert.equal(climbState({ isRejected: true }), 'rejected');
  assert.equal(climbState({ playableVersion: 2 }), 'live');
  assert.equal(versionToPlay({ playableVersion: 2 }), 2);
  assert.equal(climbState({ playableVersion: 2, pendingVersion: 3 }), 'pending', 'a new version waits for its clear');
  assert.equal(versionToPlay({ playableVersion: 2, pendingVersion: 3 }), 3);
});

// Phase 4 (owner, 2026-11-14): other players' climbs.
test('a climb page offers PLAY, ENTER or the pass by who is reading it', () => {
  assert.deepEqual(climbAction({ isOwner: true, pendingVersion: 2, playableVersion: 1 }), { kind: 'play', version: 2 }, 'the creator plays the version waiting for their clear');
  assert.deepEqual(climbAction({ isOwner: true, pendingVersion: null, playableVersion: null }), { kind: 'none' }, 'in review');
  assert.deepEqual(climbAction({ visibility: 'public', playableVersion: 3, pendingVersion: 4, hasAccess: false }), { kind: 'enter' }, 'a public climb not entered');
  assert.deepEqual(climbAction({ visibility: 'public', playableVersion: 3, pendingVersion: 4, hasAccess: true }), { kind: 'play', version: 3 }, 'others play the live version, never the pending one');
  assert.deepEqual(climbAction({ visibility: 'private', playableVersion: 1, hasAccess: false }), { kind: 'pass' });
  assert.deepEqual(climbAction({ visibility: 'private', playableVersion: 1, hasAccess: true }), { kind: 'play', version: 1 });
  assert.deepEqual(climbAction({ visibility: 'public', playableVersion: null, hasAccess: true }), { kind: 'none' });
  assert.equal(boardWorldId('u-abc', 2), 'u-abc-v2');
});

test('a climb code is shown in capitals and read back leniently', () => {
  assert.equal(climbCode('u-k7p2qx9mab12'), 'U-K7P2QX9MAB12');
  assert.equal(readClimbCode('U-K7P2QX9MAB12'), 'u-k7p2qx9mab12');
  assert.equal(readClimbCode(' u-k7p2 qx9mab12 '), 'u-k7p2qx9mab12', 'spaces dropped');
  assert.equal(readClimbCode('k7p2qx9mab12'), 'u-k7p2qx9mab12', 'the u- added');
  assert.equal(readClimbCode(''), null);
  assert.equal(readClimbCode('u-'), null);
  assert.equal(readClimbCode('u-k7p2/../x'), null);
});

test('MINE: pinned climbs of this world first, then the player\'s own, each once', () => {
  const c = (climbId: string, baseWorldId = 'w') => ({ climbId, baseWorldId }) as CustomClimbModel;
  const own = [c('a'), c('b'), c('x', 'other')];
  const pinned = [c('p'), c('b'), c('q', 'other')];
  assert.deepEqual(mineList(own, pinned, 'w').map((x) => x.climbId), ['p', 'b', 'a']);
  assert.deepEqual(mineList([], [], 'w'), []);
});

test('a climb from the API plays without its phrases until the game shows them', async () => {
  const { climbForPlaying } = await import('../game/src/custom/makeClimb.ts');
  const official = JSON.parse(readFileSync(new URL('../game/content/worlds/the-sprout-trail/climb/the-sprout-trail-atlas-climb01.json', import.meta.url), 'utf8'));
  const withPhrases = { ...official, texts: [{ ...official.texts[0], text: 'enc-01' }] };
  assert.deepEqual(climbForPlaying(withPhrases, 'the-sprout-trail')?.texts, []);
  assert.equal(climbForPlaying(withPhrases, 'another-world'), null, 'another world is refused');
});

test('only a custom climb\'s board sends the player\'s ids', () => {
  assert.equal(isCustomBoard(boardWorldId('u-k7p2qx9mab12', 3)), true);
  assert.equal(isCustomBoard('the-sprout-trail'), false);
  assert.equal(isCustomBoard('u-k7p2qx9mab12-v0'), false);
});
