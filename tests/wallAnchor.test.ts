// Wallbounces on a side (owner, 2026-10-28): always against the world's left or right edge,
// the face into the playable area, partly buried; side anchors growing from a trunk's face;
// the generated trunks' height range a world can set.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { savedWorld } from './savedLayout.ts';
import { PLACEMENT } from '../shared/src/config/placementConfig.ts';
import { validateWorld } from '../shared/src/content/schema.ts';
import { endlessChunk, randomClimb } from '../shared/src/levels/generator.ts';
import { assistedReach, momentumReach, riseFor, type PlacementReach } from '../shared/src/levels/placement.ts';
import type { ReachParams } from '../shared/src/levels/reach.ts';
import { anchorSolid, anchorSpan, growsFromWorldEdge } from '../shared/src/levels/sideAnchor.ts';
import { anchoredFace, anchorWallAt, freeWallAt, reanchorWall, wallBury, wallCentre, wallSide } from '../shared/src/levels/wallAnchor.ts';

const CORE_PER = 431 / 1215;
const P: ReachParams = {
  jumpVelocity: 1040, gravity: 2600, runSpeed: 400, bodyWidth: 72, bodyHeight: 116, launchVelocity: 1500,
  capOfHost: 0.5, bodyOfCap: 0.8, mushroomHeightPerHostWidth: 0.5 * 0.9229, trunkCorePerHeight: CORE_PER, trunkTopInsetPerHeight: 16 / 1215,
  jumpEfficiency: 199 / 208, launchEfficiency: 389 / 433, riseSafety: 0.85, reachSafety: 0.8,
};
const REACH: PlacementReach = { normal: P, momentum: momentumReach(P, 0.5, 600), skill: assistedReach(P, { doubleJumps: 0, skillRise: riseFor(1040, P) }), doubleJump: assistedReach(P, { doubleJumps: 1, skillRise: riseFor(1040, P) }) };

test('a trunk on a side: its face into the playable area, buried by a share of its solid width', () => {
  const core = CORE_PER * 400; // ≈ 142 px
  assert.deepEqual(anchoredFace('left', core, 0), { faceX: Math.round(core), faceDir: 1 });
  assert.deepEqual(anchoredFace('right', core, 0.5), { faceX: Math.round(720 - core / 2), faceDir: -1 });
  const w = { ...anchoredFace('left', core, 0.25), bottomH: 100, topH: 500 };
  assert.equal(wallSide(w), 'left');
  assert.ok(Math.abs(wallBury(w, core) - 0.25) < 0.01);
  // Moved: to the side nearer its face, buried by how far in the face is, within the range.
  const moved = anchorWallAt(w, 650, CORE_PER, [0, 0.8]);
  assert.equal(moved.faceDir, -1);
  assert.ok(Math.abs(wallBury(moved, core) - (1 - 70 / core)) < 0.01);
  assert.equal(anchorWallAt(w, 400, CORE_PER, [0, 0.8]).faceX, 720 - Math.round(core), 'not past its back: not buried');
  assert.equal(anchorWallAt(w, 5, CORE_PER, [0, 0.8]).faceX, Math.round(core * 0.2), 'buried at most 80%');
  // Resized: its side and bury kept for its new width.
  const taller = reanchorWall({ ...w, topH: 900 }, w, CORE_PER, [0, 0.8]);
  assert.ok(Math.abs(wallBury(taller, CORE_PER * 800) - 0.25) < 0.01);
  // A free-standing trunk from an older climb goes to the edge when touched.
  const free = { faceX: 400, faceDir: 1 as const, bottomH: 100, topH: 500 };
  assert.equal(reanchorWall(free, free, CORE_PER, [0, 0.8]).faceX, Math.round(core));
});

test('a side anchor grows from the world\'s edge, or from a trunk\'s face', () => {
  const art = { bbox: [0, 0, 120, 40], surfaceX: [20, 120] };
  assert.deepEqual(anchorSpan('left', 100, art, 720), { left: 20, right: 120 });
  assert.deepEqual(anchorSpan('left', 100, art, 720, 150), { left: 170, right: 270 });
  assert.deepEqual(anchorSpan('right', 100, art, 720, 600), { left: 480, right: 580 });
});

// The owner's report (2026-11-02): a gap at the anchored end, and a branch that visibly
// reached but didn't hold. The solid stretch runs from the edge or trunk face out to the
// leaves' edge, on either side, for every width.
test('a side anchor is solid from the edge or trunk face to the leaves\' edge', () => {
  const art = savedWorld().platforms.sideAnchor!;
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} vs ${b}`);
  for (const w of [101, 140, 187, 233]) {
    const out = ((art.solidX[1] - art.bbox[0]) * w) / (art.surfaceX[1] - art.surfaceX[0]);
    const left = anchorSolid({ ...anchorSpan('left', w, art, 720), anchor: 'left' }, art);
    near(left.left, 0);
    near(left.right, out);
    const right = anchorSolid({ ...anchorSpan('right', w, art, 720), anchor: 'right' }, art);
    near(right.right, 720);
    near(right.left, 720 - out);
    near(anchorSolid({ ...anchorSpan('left', w, art, 720, 120), anchor: 'left' }, art).left, 120);
    near(anchorSolid({ ...anchorSpan('right', w, art, 720, 600), anchor: 'right' }, art).right, 600);
    assert.ok(growsFromWorldEdge({ ...anchorSpan('left', w, art, 720), anchor: 'left' }, art, 720));
    assert.ok(growsFromWorldEdge({ ...anchorSpan('right', w, art, 720), anchor: 'right' }, art, 720));
    assert.ok(!growsFromWorldEdge({ ...anchorSpan('left', w, art, 720, 120), anchor: 'left' }, art, 720));
    assert.ok(!growsFromWorldEdge({ ...anchorSpan('right', w, art, 720, 600), anchor: 'right' }, art, 720));
  }
});

test('generated trunks take the world\'s height range when it sets one', () => {
  const world = savedWorld();
  const rules = { ...PLACEMENT.rules, gates: { ...PLACEMENT.rules.gates, wall: { ...PLACEMENT.rules.gates.wall, height: [420, 440] as [number, number] } } };
  const { climb, generator } = randomClimb(world.id, world.tiers, 3, rules, REACH);
  assert.ok(generator.gates.filter((g) => g.kind === 'wall').length >= 5);
  for (const w of climb.walls) {
    assert.ok(w.topH - w.bottomH >= 420 && w.topH - w.bottomH <= 440, `${w.topH - w.bottomH} px`);
    const bury = wallBury(w, CORE_PER * (w.topH - w.bottomH));
    assert.ok(bury >= -0.01 && bury <= 0.51, 'on its side');
  }
});

test('world.json platform.wallbounce.generatedHeight: [least, most], at least 150', () => {
  const file = 'game/content/worlds/the-sprout-trail/world.json';
  const raw = () => JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));
  assert.deepEqual(validateWorld(raw(), file).platforms.wallbounce.generatedHeight, [320, 560]);
  for (const bad of [[600, 300], [100, 300], [300], 'tall']) {
    const w = raw();
    w.platform.wallbounce.generatedHeight = bad;
    assert.throws(() => validateWorld(w, file), /generatedHeight/);
  }
});

// Owner, 2026-10-28: "ensure each stage generates a wall bounce", and no gate-like pair
// of trunks facing each other with a floor between them.
test('every stage gets a wall-bounce gate, the endless one at least every 150 floors; no two trunks face each other', () => {
  const world = savedWorld();
  for (const seed of [1, 5, 2026, 9, 31]) {
    const { climb, generator } = randomClimb(world.id, world.tiers, seed, PLACEMENT.rules, REACH);
    for (const t of climb.plan) {
      const n = generator.gates.filter((g) => g.kind === 'wall' && g.floor >= t.from && g.floor <= t.to).length;
      assert.ok(n >= 1, `seed ${seed}: stage ${t.tier} (#${t.from}–#${t.to}) has ${n} wall gates`);
    }
    const all = [...climb.platforms];
    for (let k = 0; k < 12; k++) all.push(...endlessChunk(generator, all.slice(-20), 50, all.length + 1));
    const peak = [999, ...generator.gates.filter((g) => g.kind === 'wall' && g.floor > 999).map((g) => g.floor), all.length];
    for (let k = 1; k < peak.length; k++) assert.ok(peak[k] - peak[k - 1] <= 150 + 30, `seed ${seed}: Peak wall gates #${peak[k - 1]} → #${peak[k]}`);
    const ws = climb.walls;
    ws.forEach((a, i) => ws.slice(i + 1).forEach((b) => assert.ok(a.faceDir === b.faceDir || a.bottomH >= b.topH + 150 || b.bottomH >= a.topH + 150, `seed ${seed}: trunks facing each other at ${a.bottomH}–${a.topH} and ${b.bottomH}–${b.topH}`)));
  }
});

test('a wallbounce set anywhere (owner, 2026-10-31): free of the sides, kept inside the world, its face toward the wider side', () => {
  const corePer = 0.5; // a 400 px tall trunk is 200 px of solid body
  const w = { faceX: 120, faceDir: 1 as const, bottomH: 1000, topH: 1400 };
  assert.equal(wallCentre(w, 200), 20, 'its body runs back from the face');
  // Centred where asked; left of the middle, the face points right (into the wider side).
  const left = freeWallAt(w, 250, corePer);
  assert.deepEqual(left, { ...w, anywhere: true, faceDir: 1, faceX: 350 });
  assert.equal(wallCentre(left, 200), 250);
  // Right of the middle, the face points left.
  const right = freeWallAt(w, 500, corePer);
  assert.deepEqual([right.faceDir, right.faceX, wallCentre(right, 200)], [-1, 400, 500]);
  // Never past the edges: a body 200 wide centres at least 100 in.
  assert.equal(wallCentre(freeWallAt(w, 5, corePer), 200), 100);
  assert.equal(wallCentre(freeWallAt(w, 715, corePer), 200), 620);
});
