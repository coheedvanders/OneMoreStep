// Three made-up public challenges for a LOCAL backend (owner, 2026-12-11: "add some dummy
// challenge trail"): generated like a maker's own, created by a stand-in player, cleared, then
// approved. Local only: it refuses any other address. Needs the local Admin API's address and
// key (ADMIN_URL, ADMIN_KEY, ADMIN_MAC) besides GUEST_URL and OPERATION_URL.
//   node tools/seed-challenges.ts
// COUNT=54 makes that many made-up short climbs instead, to try a long list (owner,
// 2026-12-11), three per stand-in player, which is the limit.
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PLACEMENT } from '../shared/src/config/placementConfig.ts';
import { validateWorld } from '../shared/src/content/schema.ts';
import { assistedReach, momentumReach, riseFor, type PlacementReach } from '../shared/src/levels/placement.ts';
import type { ReachParams } from '../shared/src/levels/reach.ts';
import { makeCustomClimb, uploadProblems, type MakeDeps } from '../game/src/custom/makeClimb.ts';

const { GUEST_URL, OPERATION_URL: OP, ADMIN_URL, ADMIN_KEY, ADMIN_MAC } = process.env;
for (const url of [GUEST_URL, OP, ADMIN_URL]) if (!url?.startsWith('http://localhost')) throw new Error(`Local backends only, not ${url}`);

const WORLD = 'the-sprout-trail';
const FILE = `game/content/worlds/${WORLD}/world.json`;
const TIERS = validateWorld(JSON.parse(readFileSync(new URL(`../${FILE}`, import.meta.url), 'utf8')), FILE).tiers;
// The jump model the unit tests use (tests/customClimbs.test.ts).
const P: ReachParams = {
  jumpVelocity: 1040, gravity: 2600, runSpeed: 400, bodyWidth: 72, bodyHeight: 116, launchVelocity: 1500, capOfHost: 0.5, bodyOfCap: 0.8,
  mushroomHeightPerHostWidth: 0.5 * 0.9229, trunkCorePerHeight: 431 / 1215, trunkTopInsetPerHeight: 16 / 1215, jumpEfficiency: 199 / 208,
  launchEfficiency: 389 / 433, riseSafety: 0.85, reachSafety: 0.8,
};
const REACH: PlacementReach = { normal: P, momentum: momentumReach(P, 0.5, 600), skill: assistedReach(P, { doubleJumps: 0, skillRise: riseFor(900, P) }), doubleJump: assistedReach(P, { doubleJumps: 1, skillRise: riseFor(900, P) }) };
const DEPS: MakeDeps = { rules: PLACEMENT.rules, reach: REACH, treats: { route: 0.15, bonus: 0.04, aboveSurface: 48, bonusFeetRise: 1.4, hitRadius: 24 }, reachParams: P };

// Floors and treats per stage: a short sweet one, a middle one, a long one.
const TRAILS = [
  { name: 'Treat Parade', floors: [40, 20, 0, 0], treats: [30, 15, 0, 0], seed: 4121 },
  { name: 'Mushroom Mayhem', floors: [20, 40, 40, 0], treats: [6, 12, 12, 0], seed: 90210 },
  { name: 'Sky High Dare!', floors: [10, 30, 60, 80], treats: [2, 8, 20, 30], seed: 777 },
];

const FIRST = ['Bouncy', 'Happy', 'Sunny', 'Mossy', 'Fluffy', 'Zippy', 'Giggly', 'Sparkly', 'Jumpy', 'Cosy'];
const LAST = ['Cloud', 'Leaf', 'Paw', 'Acorn', 'Sprout', 'Biscuit', 'Treetop', 'Puddle', 'Berry', 'Hop'];
const COUNT = Number(process.env.COUNT ?? 0);
const tag = Math.floor(Math.random() * 90) + 10;
const WANTED = COUNT
  ? Array.from({ length: COUNT }, (_, i) => ({
      name: `${FIRST[i % 10]} ${LAST[(i + Math.floor(i / 10)) % 10]} ${tag}`,
      floors: [50 + (i % 5) * 10, (i % 3) * 20, 0, 0],
      treats: [5, (i % 3) * 5, 0, 0],
      seed: 1000 + i * 37,
    }))
  : TRAILS;

async function call(method: string, url: string, device?: string, body?: unknown, admin = false): Promise<any> {
  const response = await fetch(url, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(device ? { 'X-Device-Id': device } : {}),
      ...(admin ? { 'X-Admin-Key': ADMIN_KEY!, 'X-Admin-Mac': ADMIN_MAC!, 'X-Admin-Actor': 'seed' } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${url} -> ${response.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text).result : null;
}

async function eventually<T>(fn: () => Promise<T | null>): Promise<T> {
  for (let i = 0; i < 60; i++) {
    // A run not yet taken off the queue answers 404.
    const value = await fn().catch((error: Error) => (error.message.includes('NOT_FOUND') ? null : Promise.reject(error)));
    if (value) return value;
    await new Promise((done) => setTimeout(done, 2000));
  }
  throw new Error('Timed out waiting for the queue');
}

// One stand-in player makes up to three climbs.
async function player(trails: typeof TRAILS, n: number): Promise<void> {
  const device = `seed-${Date.now().toString(36)}-${n}`;
  const first = await call('POST', `${GUEST_URL}/v1/users/guest`, `${device}-a`, { deviceId: `${device}-a`, deviceType: 'Web', username: `Climber_${Array.from({ length: 6 }, () => 'abcdefghjkmnpqrstuvwxyz'[Math.floor(Math.random() * 23)]).join('')}` });
  const user = await call('POST', `${GUEST_URL}/v1/users/guest`, undefined, { deviceId: device, deviceType: 'Web', username: `TrailPup_${Array.from({ length: 5 }, () => 'abcdefghjkmnpqrstuvwxyz'[Math.floor(Math.random() * 23)]).join('')}`, acceptedTermsVersion: first.currentTermsVersion });

  async function clear(worldId: string, ms: number): Promise<void> {
    const runId = randomUUID();
    await call('POST', `${OP}/v1/runs/completed`, device, { runId, userId: user.userId, worldId, worldType: 'Atlas', durationMilliseconds: ms, dateTimeCompleted: new Date().toISOString() });
    await eventually(async () => {
      const run = await call('GET', `${OP}/v1/runs/${runId}`, device);
      if (run.status === 'Rejected') throw new Error(`run rejected: ${run.rejectionReason}`);
      return run.status === 'Completed' ? run : null;
    });
  }

  // Creating needs the world's atlas cleared and the treats for it.
  await clear(WORLD, 600_000);
  await call('POST', `${OP}/v1/users/${user.userId}/wallet/import`, device, { balance: 5000 });

  for (const trail of trails) {
    const climb = makeCustomClimb({ id: 'seed', world: WORLD, name: trail.name, visibility: 'public', floors: trail.floors, treats: trail.treats, seed: trail.seed, regenerated: [], updatedAt: 1 }, TIERS, DEPS);
    const problems = uploadProblems(climb, WORLD);
    if (problems.length) throw new Error(`${trail.name}: ${problems.join(', ')}`);
    const made = await call('POST', `${OP}/v1/users/${user.userId}/climbs`, device, { name: trail.name, baseWorldId: WORLD, visibility: 'public', climb });
    await clear(`${made.climbId}-v1`, 90_000);
    await eventually(async () => {
      const now = await call('GET', `${OP}/v1/climbs/${made.climbId}?userId=${user.userId}`, device);
      return now.reviewVersion === 1 ? now : null;
    });
    await call('POST', `${ADMIN_URL}/v1/climbs/${made.climbId}/approve`, undefined, undefined, true);
    console.log(`listed: ${trail.name} (${climb.platforms.length} floors, ${climb.walls.length} walls)`);
  }
}

for (let n = 0; n * 3 < WANTED.length; n++) await player(WANTED.slice(n * 3, n * 3 + 3), n);
console.log(`done: ${WANTED.length}`);
