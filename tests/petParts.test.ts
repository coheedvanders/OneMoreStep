import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { FRONT_PARTS, SIDE_PARTS, validatePetParts, type PetParts } from '../shared/src/content/schema.ts';
import { frontRig, landing, mix, sidePose, sideRig, type Rig } from '../game/src/pets/partsRig.ts';

// The pets drawn from parts: their parts.json fits its packed image, and every pose is drawable.

const root = new URL('../', import.meta.url);
const withParts = readdirSync(new URL('game/content/pets/', root)).filter((id) => existsSync(new URL(`game/content/pets/${id}/parts.json`, root)));
const load = (id: string): PetParts => validatePetParts(JSON.parse(readFileSync(new URL(`game/content/pets/${id}/parts.json`, root), 'utf8')), `content/pets/${id}/parts.json`);
const STATES = ['idle', 'walk', 'rise', 'apex', 'fall', 'grab', 'wallJump', 'celebrate'];

const drawable = (rig: Rig, names: readonly string[], label: string) => {
  for (const name of names) {
    const part = rig[name];
    assert.ok(part && [part.at.x, part.at.y, part.angle, part.joint.x, part.joint.y].every(Number.isFinite), `${label}: ${name}`);
  }
};

test('Choco is drawn from parts', () => {
  assert.ok(withParts.includes('choco'));
});

test('parts boxes fit inside the packed image', () => {
  for (const id of withParts) {
    const parts = load(id);
    const png = readFileSync(new URL(`art-3d/${parts.image}`, root));
    const [w, h] = [png.readUInt32BE(16), png.readUInt32BE(20)];
    for (const [name, p] of Object.entries(parts.parts)) assert.ok(p.x >= 0 && p.y >= 0 && p.x + p.w <= w && p.y + p.h <= h, `${id} ${name}`);
  }
});

test('every animation places every part', () => {
  for (const id of withParts) {
    const parts = load(id);
    for (const state of STATES) for (let s = 0; s < 8; s += 0.05) {
      const rig = sideRig(sidePose(state, s), parts.side, 300);
      const unused = rig.head ? 'head_happy' : 'head';
      drawable(rig, SIDE_PARTS.filter((n) => n !== unused), `${id} ${state} ${s}`);
    }
    if (!parts.front) continue;
    const eyesOpen = FRONT_PARTS.filter((n) => n !== 'front_head_blink');
    for (let s = 0; s < 6; s += 0.05) {
      const { rig, sx, sy } = frontRig(s, parts.front);
      assert.ok(sx > 0.8 && sx < 1.2 && sy > 0.8 && sy < 1.2);
      drawable(rig, rig.front_head ? eyesOpen : eyesOpen.map((n) => (n === 'front_head' ? 'front_head_blink' : n)), `${id} select ${s}`);
    }
  }
});

test('the momentum flip uses the painted frames', () => {
  assert.deepEqual(load('choco').framed, ['trick']);
});

test('the idle stands, then sits down with its tongue out after five seconds', () => {
  const { side } = load('choco');
  assert.ok(sideRig(sidePose('idle', 4.9), side, 300).head);
  const sat = sideRig(sidePose('idle', 6), side, 300);
  assert.ok(sat.head_happy && sat.body.angle < -15);
});

test('the jump stretches and the landing squashes, within bounds', () => {
  for (const state of ['rise', 'apex', 'fall']) for (let s = 0; s < 2; s += 0.02) assert.ok(Math.abs(sidePose(state, s).stretch) < 0.3, `${state} ${s}`);
  assert.ok(sidePose('rise', 0.15).stretch > 0.15);
  assert.ok(landing(0.1) < -0.15);
  assert.ok(Math.abs(landing(1)) < 1e-9);
});

test('walking paws stay on or above the ground', () => {
  const { side } = load('choco');
  const ground = side.joints.front.y;
  for (let s = 0; s < 1; s += 0.01) {
    const rig = sideRig(sidePose('walk', s), side, 300);
    assert.ok(rig.leg_front.at.y <= ground + 1, `walk ${s}`);
  }
});

test('blending reaches the new pose and turns the short way', () => {
  const end = mix(sidePose('grab', 1), sidePose('idle', 0), 1);
  assert.equal(end.spin, sidePose('idle', 0).spin);
  const turned = { ...sidePose('idle', 0), spin: 350 };
  assert.ok(Math.abs(mix(turned, sidePose('idle', 0), 0.5).spin + 5) < 1);
});
