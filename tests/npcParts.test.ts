import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { npcPose } from '../game/src/systems/npcRig.ts';
import { NPC_PARTS, validateNpcParts } from '../shared/src/content/schema.ts';

const NPCS = ['baggus', 'coral', 'espi', 'joji'];

test('every NPC has valid parts, inside its image', () => {
  for (const id of NPCS) {
    const file = `game/content/npcs/${id}/parts.json`;
    const parts = validateNpcParts(JSON.parse(readFileSync(file, 'utf8')), file);
    const png = readFileSync(`art-3d/${parts.image}`);
    assert.ok(existsSync(`art-3d/${parts.image}`));
    const [w, h] = [png.readUInt32BE(16), png.readUInt32BE(20)];
    for (const name of NPC_PARTS) {
      const p = parts.parts[name];
      assert.ok(p.x + p.w <= w && p.y + p.h <= h, `${id} ${name} fits`);
    }
  }
});

test('a silent NPC breathes with its mouth shut and arms down', () => {
  for (let t = 0; t < 20; t += 0.1) {
    const p = npcPose(t, null);
    assert.equal(p.head, 'head_rest');
    assert.equal(p.body, 'body_rest');
    assert.ok(Math.abs(p.sy - 1) <= 0.012 + 1e-9);
    assert.ok(Math.abs(p.angle) < 6);
  }
});

test('a talking NPC uses every mouth and gesture', () => {
  const seen = new Set<string>();
  for (let t = 0; t < 4; t += 0.05) {
    const p = npcPose(t, t);
    seen.add(p.head).add(p.body);
    assert.ok(NPC_PARTS.includes(p.head) && NPC_PARTS.includes(p.body));
  }
  assert.equal(seen.size, NPC_PARTS.length);
});
