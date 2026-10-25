// Unit tests for the visual sub-stages (platform and background tints by floor).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { validateWorld } from '../shared/src/content/schema.ts';
import { hex, mix, stageFloor, stageIndex, stageTints, type WorldStages } from '../shared/src/levels/stages.ts';

const WORLD_FILE = 'game/content/worlds/the-sprout-trail/world.json';
const world = validateWorld(JSON.parse(readFileSync(new URL(`../${WORLD_FILE}`, import.meta.url), 'utf8')), WORLD_FILE);
const STAGES = world.stages!;

const tiny: WorldStages = {
  blendFloors: 20,
  repeatFrom: 300,
  list: [
    { from: 1, platform: '#ffffff', background: '#ffffff' },
    { from: 101, platform: '#000000', background: '#ff0000' },
    { from: 201, platform: '#ffffff', background: '#00ff00' },
    { from: 300, platform: '#0000ff', background: '#0000ff' },
    { from: 400, platform: '#00ff00', background: '#00ff00' },
  ],
};

test('stages: a new one about every 100 floors, inside the world tiers', () => {
  const froms = STAGES.list.map((s) => s.from);
  assert.equal(froms[0], 1);
  for (let i = 1; i < froms.length; i++) assert.ok(froms[i] - froms[i - 1] <= 100, `stage ${i} starts ${froms[i] - froms[i - 1]} floors after the last`);
  // Every tier boundary (101, 301, 601, 1000) starts a stage too.
  for (const from of [101, 301, 601, 1000]) assert.ok(froms.includes(from), `a stage starts at ${from}`);
  assert.equal(stageIndex(1, STAGES), 0);
  assert.equal(stageIndex(100, STAGES), 0);
  assert.equal(stageIndex(101, STAGES), 1);
});

test('stages: tints hold inside a stage and blend over the last blendFloors floors before the next', () => {
  assert.equal(stageTints(50, tiny).platform, 0xffffff, 'well inside the first stage');
  assert.equal(stageTints(80, tiny).platform, 0xffffff, 'the blend starts at 81');
  const half = stageTints(91, tiny).platform;
  assert.ok(half < 0xffffff && half > 0, `halfway it is between (${half.toString(16)})`);
  assert.equal(stageTints(101, tiny).platform, 0x000000, 'fully the next stage at its first floor');
  assert.equal(stageTints(150, tiny).background, 0xff0000);
  // The blend is gradual: neighbouring floors differ a little, never a jump.
  for (let n = 81; n < 101; n++) {
    const a = stageTints(n, tiny).platform & 0xff;
    const b = stageTints(n + 1, tiny).platform & 0xff;
    assert.ok(Math.abs(a - b) <= 255 / 20 + 1, `#${n} → #${n + 1}`);
  }
});

test('stages: past the last stage the repeating ones loop, so the endless part keeps changing', () => {
  // The last stage (400) lasts 100 floors; then 300 and 400 repeat every 200.
  assert.equal(stageFloor(450, tiny), 450);
  assert.equal(stageFloor(500, tiny), 300);
  assert.equal(stageFloor(650, tiny), 450);
  assert.equal(stageTints(520, tiny).platform, 0x0000ff);
  assert.equal(stageTints(620, tiny).platform, 0x00ff00);
  // The real world: the Peak (1000+) keeps cycling through its stages.
  const peak = [1050, 1150, 1250, 1350, 1450].map((n) => stageTints(n, STAGES).platform);
  assert.equal(new Set(peak).size >= 3, true, `the Peak changes: ${peak.map((c) => c.toString(16)).join(' ')}`);
});

test('stages: tints stay light, so the art stays readable; no stages means no tint', () => {
  for (const s of STAGES.list) {
    for (const c of [hex(s.platform), hex(s.background)]) {
      const lowest = Math.min((c >> 16) & 0xff, (c >> 8) & 0xff, c & 0xff);
      // A floor for tints, so the art never turns muddy (the golden stage's blue is the lowest).
      assert.ok(lowest >= 0x96, `${s.from}: ${c.toString(16)} is too dark for a tint`);
    }
  }
  assert.deepEqual(stageTints(500, undefined), { platform: 0xffffff, background: 0xffffff });
  assert.equal(mix(0x000000, 0xffffff, 0.5), 0x808080);
});
