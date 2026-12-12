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
import { addPlatform, addWall, moveWall, addBranch, snapBranch, duplicatePlatform, duplicateWall, layoutKey, movePlatform, removePlatform, removeWall, resizePlatform, toggleMushroom, turnMover, addDanger, addPusher, moveDanger, removeDanger, platformDistance, applyGap, platformWords, setWords, setKind, setBehavior, resizeTravel, canBehave, setTrunk, setDanger, addFallLine, moveFallLine, removeFallLine, layoutKey as keyOf } from '../game/src/custom/editClimb.ts';
import { planLength, planProblems, type Climb } from '../shared/src/levels/climb.ts';
import { defaultRows, draftProblems, makeCustomClimb, makerStages, regenerateFloors, splitFloors, tidyName, totalFloors, uploadProblems, emptyClimb, type MakeDeps } from '../game/src/custom/makeClimb.ts';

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

import { challengeTreats } from '../game/src/custom/challengeTreats.ts';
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
  assert.deepEqual(made.treats, [], 'the game scatters them, per run');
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
  assert.equal(versionToPlay({ pendingVersion: null, playableVersion: null }), null, 'nothing to play yet');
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

test('a climb from the API plays with its phrases as words, unknown ones left out', async () => {
  const { climbForPlaying } = await import('../game/src/custom/makeClimb.ts');
  const official = JSON.parse(readFileSync(new URL('../game/content/worlds/the-sprout-trail/climb/the-sprout-trail-atlas-climb01.json', import.meta.url), 'utf8'));
  const withPhrases = { ...official, texts: [{ ...official.texts[0], text: 'enc-01' }] };
  assert.deepEqual(climbForPlaying(withPhrases, 'the-sprout-trail')?.texts?.map((x) => x.text), ['One more step!']);
  const unknown = { ...official, texts: [{ ...official.texts[0], text: 'zzz-99' }] };
  assert.deepEqual(climbForPlaying(unknown, 'the-sprout-trail')?.texts, []);
  assert.equal(climbForPlaying(withPhrases, 'another-world'), null, 'another world is refused');
});

test('only a custom climb\'s board sends the player\'s ids', () => {
  assert.equal(isCustomBoard(boardWorldId('u-k7p2qx9mab12', 3)), true);
  assert.equal(isCustomBoard('the-sprout-trail'), false);
  assert.equal(isCustomBoard('u-k7p2qx9mab12-v0'), false);
});

test('the builder’s edits keep platforms numbered by height, with stages and dangers following', () => {
  const made: Climb = { ...makeCustomClimb(draft(), TIERS, DEPS), dangers: [{ kind: 'chaser', platform: 30, side: 'above', trigger: { on: 'touched' } }] };
  const dangerOn = (c: Climb) => c.platforms[(c.dangers![0] as { platform: number }).platform - 1];
  const target = dangerOn(made);
  const whole = (c: Climb) => {
    assert.deepEqual(planProblems(c.plan), []);
    assert.equal(planLength(c.plan), c.platforms.length);
    assert.deepEqual(uploadProblems(c, 'the-sprout-trail'), []);
  };

  const added = addPlatform(made, 'mover', 20, made.platforms[9].h + 1);
  assert.equal(added.index, 10);
  assert.equal(added.climb.platforms.length, 81);
  assert.deepEqual(dangerOn(added.climb), target, 'the danger stays with its platform');
  assert.ok(added.climb.platforms[10].left >= 0 && added.climb.platforms[10].mover);
  whole(added.climb);

  const up = movePlatform(added.climb, 10, 360, made.platforms[50].h + 1);
  assert.ok(up.index > 40, 'moved far up, it takes a higher number');
  assert.ok(up.climb.platforms.every((p, i) => i === 0 || p.h >= up.climb.platforms[i - 1].h));
  assert.deepEqual(dangerOn(up.climb), target);
  const down = movePlatform(up.climb, up.index, 360, 100);
  assert.deepEqual(dangerOn(down.climb), target);

  const removed = removePlatform(added.climb, 10);
  assert.deepEqual(removed.platforms, made.platforms);
  assert.equal(removePlatform(made, made.platforms.indexOf(target)).dangers!.length, 0, 'its danger goes with it');
  const least = { ...made, platforms: made.platforms.slice(0, 50) };
  assert.equal(removePlatform(least, 0).platforms.length, least.platforms.length - 1, 'every one can go');
});

test('the builder: bounces, trunks and mover turns', () => {
  const made = makeCustomClimb(draft(), TIERS, DEPS);
  const plain = addPlatform(made, 'standard', 360, 90).climb;
  const bounced = toggleMushroom(plain, 0, 360);
  assert.deepEqual(bounced.platforms[0].mushroom, { at: 0.5 });
  assert.equal(toggleMushroom(bounced, 0, 360).platforms[0].mushroom, undefined);
  const leaf = addPlatform(made, 'leaf', 360, 90).climb;
  assert.equal(toggleMushroom(leaf, 0, 360), leaf, 'no bounce on a leaf');
  const mover = addPlatform(made, 'mover', 100, 90).climb;
  assert.equal(turnMover(mover, 0).platforms[0].mover!.axis, 'y');
  assert.equal(resizePlatform(plain, 0, 1).platforms[0].right - resizePlatform(plain, 0, 1).platforms[0].left, 190);
  const wall = addWall(made, 650, 1000, 0.35);
  assert.equal(wall.climb.walls.at(-1)!.faceDir, -1, 'on the right side, facing in');
  assert.equal(removeWall(wall.climb, wall.index).walls.length, made.walls.length);
});

test('a hand-made layout is the draft’s own, and a clear holds only while the layout is unchanged', () => {
  const made = makeCustomClimb(draft(), TIERS, DEPS);
  const edited = addWall(made, 700, 500).climb;
  assert.deepEqual(makeCustomClimb(draft({ edited, name: 'New Name' }), TIERS, DEPS), { ...edited, name: 'New Name' });
  assert.equal(layoutKey(made), layoutKey({ ...made, name: 'Other' }));
  assert.notEqual(layoutKey(made), layoutKey(edited));
  const drafts = new ClimbDrafts(memory());
  drafts.save(draft({ done: { size: true } }));
  drafts.markCleared('d1', layoutKey(made));
  assert.deepEqual(drafts.get('d1')!.done, { size: true, cleared: layoutKey(made) });
});

test('the builder’s dangers: a cloud or bees by a ledge, a pusher in a wall', () => {
  const made: Climb = { ...makeCustomClimb(draft(), TIERS, DEPS), dangers: [] };
  const stormy = addDanger(made, 'punisher', 9);
  assert.deepEqual(stormy.dangers![0], { kind: 'punisher', platform: 10, side: 'above', trigger: { on: 'touched' } });
  assert.equal(addDanger(stormy, 'punisher', 9), stormy, 'one of a kind on a ledge');
  const target = made.platforms[20];
  const moved = moveDanger(stormy, 0, (target.left + target.right) / 2, target.h + 10);
  assert.equal((moved.dangers![0] as { platform: number }).platform, 21);
  const pushed = addPusher(moved, 700, 900);
  assert.equal(pushed.dangers![1].side, 'right');
  assert.equal(moveDanger(pushed, 1, 10, 1200).dangers![1].side, 'left');
  assert.equal(removeDanger(pushed, 0).dangers!.length, 1);
  assert.deepEqual(uploadProblems(pushed, 'the-sprout-trail'), []);
  assert.notEqual(layoutKey(pushed), layoutKey(made), 'a new danger means trying again');
});

test('the ruler: the sideways gap, the rise and the straight distance', () => {
  assert.deepEqual(platformDistance({ left: 0, right: 100, h: 100 }, { left: 140, right: 240, h: 220 }), { gap: 40, rise: 120, apart: 184 });
  assert.deepEqual(platformDistance({ left: 100, right: 300, h: 220 }, { left: 200, right: 400, h: 100 }), { gap: -100, rise: -120, apart: 156 });
});

test('the ruler’s gap applied to the floors above: the same rise and sideways gap, nothing lost', () => {
  const made = makeCustomClimb(draft(), TIERS, DEPS);
  const wanted = platformDistance(made.platforms[0], made.platforms[1]);
  const next = applyGap(made, 1, 0);
  assert.deepEqual(next.platforms.slice(0, 2), made.platforms.slice(0, 2), 'the two stay put');
  assert.equal(next.platforms.length, made.platforms.length);
  assert.equal(next.treats!.length, made.treats!.length);
  assert.equal(next.walls.length, made.walls.length);
  for (let i = 2; i < next.platforms.length; i++) {
    const p = next.platforms[i];
    assert.equal(p.h - next.platforms[i - 1].h, wanted.rise, `floor ${i + 1}`);
    assert.ok(p.left >= 0 && p.right <= 720, `floor ${i + 1} on screen`);
    assert.equal(p.right - p.left, made.platforms[i].right - made.platforms[i].left);
  }
  assert.deepEqual(uploadProblems(next, 'the-sprout-trail'), []);
  assert.equal(applyGap(made, 3, 3), made);
  assert.equal(applyGap(made, 0, made.platforms.length - 1), made, 'nothing above the top');
});

test('words on a platform: kept with it as it moves, widens or goes, accepted for upload', () => {
  const made = makeCustomClimb(draft(), TIERS, DEPS);
  const worded = setWords(made, 4, 'enc-09');
  assert.equal(platformWords(worded, 4), 'enc-09');
  assert.equal(layoutKey(worded), layoutKey(made), 'words do not undo a clear');
  assert.deepEqual(uploadProblems(worded, 'the-sprout-trail'), []);
  assert.notDeepEqual(uploadProblems({ ...worded, texts: [{ ...worded.texts![0], text: 'my own words' }] }, 'the-sprout-trail'), []);
  const p = worded.platforms[4];
  const moved = movePlatform(worded, 4, 20, p.h + 5);
  assert.equal(platformWords(moved.climb, moved.index), 'enc-09');
  assert.equal(platformWords(resizePlatform(moved.climb, moved.index, 1), moved.index), 'enc-09');
  const above = setWords(made, 9, 'neu-02');
  assert.equal(platformWords(applyGap(above, 0, 1), 9), 'neu-02');
  assert.deepEqual(removePlatform(worded, 4).texts, []);
  assert.deepEqual(setWords(worded, 4, null).texts, []);
  assert.equal(setWords(made, 4, 'nope'), made);
});

test('a platform’s card changes its kind, behaviour and travel', () => {
  const climb = { version: 1, world: 'the-sprout-trail', id: 'custom', name: '', seed: 0, plan: [], walls: [], platforms: [{ kind: 'standard', left: 100, right: 260, h: 200 }] } as Climb;
  const first = (c: Climb) => c.platforms[0];

  const falling = setBehavior(climb, 0, 'falling');
  assert.equal(first(falling).behavior, 'falling');

  const mover = setKind(falling, 0, 'mover');
  assert.equal(first(mover).mover?.axis, 'x');
  assert.equal(first(mover).behavior, undefined);
  assert.equal(canBehave(first(mover)), false);
  assert.equal(setBehavior(mover, 0, 'fading'), mover);

  assert.equal(first(resizeTravel(mover, 0, -1)).mover?.range, 130);
  assert.equal(first(resizeTravel(mover, 0, 99)).mover?.range, 460);

  const leaf = setKind(toggleMushroom(climb, 0, 180), 0, 'leaf');
  assert.equal(first(leaf).kind, 'leaf');
  assert.equal(first(leaf).mushroom, undefined);
});

test('a trunk’s and a danger’s card keep them against the wall and change what sets them off', () => {
  const climb = { version: 1, world: 'the-sprout-trail', id: 'custom', name: '', seed: 0, plan: [], platforms: [], walls: [{ faceX: 60, faceDir: 1, bottomH: 100, topH: 540 }], dangers: [{ kind: 'pusher-blocker', side: 'left', h: 300, trigger: { on: 'passed' }, generated: true }] } as unknown as Climb;
  const core = 0.2;

  const moved = setTrunk(climb, 0, { side: 'right', height: 5000, bury: 0.5 }, core).walls[0];
  assert.equal(moved.faceDir, -1);
  assert.equal(moved.topH - moved.bottomH, 1200);
  assert.equal(moved.faceX, 720 - 120);

  const pusher = setDanger(climb, 0, { side: 'right', h: 10, trigger: { on: 'visible', seconds: 3 } }).dangers![0];
  assert.deepEqual(pusher, { kind: 'pusher-blocker', side: 'right', h: 60, trigger: { on: 'visible', seconds: 3 } });
});

test('the falling lines keep their order, count as a change, and a start takes its stop', () => {
  const climb = { version: 1, world: 'the-sprout-trail', id: 'custom', name: '', seed: 0, plan: [], platforms: [], walls: [] } as unknown as Climb;
  assert.equal(addFallLine(climb, 'stop', 500).problem, 'needStart');

  const started = addFallLine(climb, 'start', 400).climb;
  const both = addFallLine(started, 'stop', 900).climb;
  assert.deepEqual(both.fallLines, [{ kind: 'start', h: 400 }, { kind: 'stop', h: 900 }]);
  assert.notEqual(keyOf(both), keyOf(climb));
  assert.equal(moveFallLine(both, 1, 100).problem, 'order');
  assert.equal(moveFallLine(both, 1, 700).climb.fallLines![1].h, 700);

  const gone = removeFallLine(both, 0);
  assert.equal(gone.fallLines, undefined);
  assert.equal(keyOf(gone), keyOf(climb));
});


test('a trunk can stand free of the sides, stays free when moved, and goes back to a side', () => {
  const core = 0.3;
  const added = addWall({ version: 1, world: 'w', id: 'custom', name: '', seed: 0, plan: [], platforms: [], walls: [] }, 100, 600, core).climb;
  const free = setTrunk(added, 0, { side: 'free' }, core);
  assert.equal(free.walls[0].anywhere, true);
  const moved = moveWall(free, 0, 400, free.walls[0].bottomH, core);
  assert.equal(moved.walls[0].anywhere, true);
  assert.equal(moved.walls[0].faceX, 400);
  assert.equal(setTrunk(moved, 0, { side: 'right' }, core).walls[0].anywhere, undefined);
});

test('a branch is set against the screen edge or a log, whichever is nearer', () => {
  const art = { bbox: [0, 0, 100, 50], surfaceX: [20, 80] };
  const empty = { version: 1, world: 'w', id: 'custom', name: '', seed: 0, plan: [], platforms: [], walls: [] } as Climb;
  const walled = { ...empty, walls: [{ faceX: 400, faceDir: 1 as const, bottomH: 0, topH: 900 }] };
  const added = addBranch(walled, 500, 300);
  const onLog = snapBranch(added.climb, added.index, 500, art, 0.3).platforms[0];
  assert.equal(onLog.anchor, 'left');
  assert.ok(onLog.left > 400 && onLog.left < 460);
  const atEdge = snapBranch(added.climb, added.index, 700, art, 0.3).platforms[0];
  assert.equal(atEdge.anchor, 'right');
  assert.ok(atEdge.right > 660);
});

test('a climb emptied of every platform can be built up again', () => {
  const tier = { name: 'a', from: 1, to: 1, ranges: [{ from: 1, to: 1, mode: 'auto' as const }] };
  const one = { version: 1, world: 'w', id: 'custom', name: '', seed: 0, plan: [tier], platforms: [{ kind: 'standard' as const, left: 0, right: 160, h: 140 }], walls: [] } as unknown as Climb;
  const none = removePlatform(one, 0);
  assert.equal(none.platforms.length, 0);
  const again = addPlatform(none, 'standard', 300, 200).climb;
  assert.equal(again.platforms.length, 1);
  assert.deepEqual(again.plan.map((t) => [t.from, t.to]), [[1, 1]]);
});

test('a duplicated platform or log sits above the one it copies', () => {
  const tier = { name: 'a', from: 1, to: 1, ranges: [{ from: 1, to: 1, mode: 'auto' as const }] };
  const one = { version: 1, world: 'w', id: 'custom', name: '', seed: 0, plan: [tier], platforms: [{ kind: 'standard' as const, left: 0, right: 160, h: 140, mushroom: { at: 0.5 } }], walls: [{ faceX: 100, faceDir: 1 as const, bottomH: 0, topH: 400 }] } as unknown as Climb;
  const two = duplicatePlatform(one, 0);
  assert.equal(two.index, 1);
  assert.ok(two.climb.platforms[1].h > 140 && two.climb.platforms[1].mushroom);
  assert.deepEqual(two.climb.plan.map((t) => [t.from, t.to]), [[1, 2]]);
  assert.ok(duplicateWall(one, 0).climb.walls[1].bottomH > 400);
});

test('a challenge climb gets 30 to 75 treats at random spots, a new lot each run', () => {
  const platforms = Array.from({ length: 60 }, (_, i) => ({ kind: 'standard' as const, left: 280, right: 440, h: 140 + i * 120 }));
  const climb = { platforms, walls: [] };
  const seeded = (n: number) => () => ((n = (n * 48271) % 2147483647) / 2147483647);
  const counts = new Set<number>();
  for (let run = 1; run <= 40; run++) {
    const treats = challengeTreats(climb, seeded(run * 977), 48);
    assert.ok(treats.length >= 30 && treats.length <= 75, String(treats.length));
    assert.equal(new Set(treats.map((x) => `${x.x},${x.h}`)).size, treats.length, 'no two on one spot');
    counts.add(treats.length);
  }
  assert.ok(counts.size > 10, 'the number differs between runs');
  assert.equal(challengeTreats({ platforms: platforms.slice(0, 2), walls: [] }, seeded(5), 48).length, 6, 'no more than there is room for');
});
