import { centerOf, isPlatform, WORLD_WIDTH, type ClimbPlatform, type ClimbType, type ClimbWall, type GateKind } from './climb.ts';
import { difficultyAt, easeBand, risingChance, type DifficultyRules } from './difficulty.ts';
import { behaviorChance, canTakeBehavior, isTimeLimited, type HazardChances } from './hazards.ts';
import { pusherFor, type PusherRules } from './pushers.ts';
import { gapAllowed, platformStart, typeStart, type StageLookup } from './stageAllow.ts';
import type { StageGap } from '../content/schema.ts';
import type { StagePlatform } from '../content/schema.ts';
import { ARC_MARGIN, arcConflicts, BASE_SURFACE, canHop, hopArc, inArc, jumpRise, trunkBox, trunkConflicts, type ReachParams, type Surface } from './reach.ts';
import { anchoredFace, type WallSide } from './wallAnchor.ts';
import { pickTrigger, sidesFor, type ClimbDanger } from './dangers.ts';
import { canTarget } from './storm.ts';
import { DANGERS } from '../config/dangerConfig.ts';

export type { GateKind } from './climb.ts';

// Platform placement for every generated climb (owner, 2026-10-23): the World
// Generator's auto ranges and manual drafts (generator.ts), the endless Peak, and the
// random run (dev room). The rules were made in the random run, a random climb that
// stays playable after how Icy Tower and Doodle Jump build theirs (owner's request;
// fan wikis and clone write-ups, as neither developer published its algorithm):
// - A comfortable backbone: most hops are easy normal jumps, floors close enough that
//   a momentum jump skips one or two, so combos have room (Icy Tower's stacked floors,
//   Doodle Jump's always-reachable path). Widths, positions and steps are random.
//   A normal jump never skips a floor (owner: tight floors made the floor count
//   unfair): no platform sits where a recent normal hop's arc could catch it, so only
//   momentum (or launches and help) climbs several floors at once.
// - Readable spacing (owner's notes from a played run, 2026-10-23): floors zig-zag
//   across the screen instead of sticking to a wall; a floor straight above the last
//   one (they overlap sideways) is at least `stackedMinRise` higher, so the pet isn't
//   squeezed under it; the floor after a store never sits above the store (its stall
//   would hide it); and the next floor is spaced from a mover's highest point and
//   clear of the space a sideways mover sweeps.
// - Wall-bounce gates (owner, 2026-10-23: trunks are extra fun, so the random run makes
//   them, replacing the hand-placed-only rule here). Since 2026-10-28 (owner) a trunk is
//   always on a side, its face into the playable area, a random height and a random part
//   of it buried in the edge, with a launch platform before it and a receiver after it,
//   at the owner's measured gaps (`gates.wall`): the trunk's bottom 85–245 px above the
//   launch platform and its face 217–352 px across from it; the receiver 290–405 px above
//   the trunk's bottom and 211–311 px out from its face. The jump onto the trunk is a mix:
//   a normal jump, or one that needs the stage's help (the skill, a double jump, the
//   combinations), by the jump model; the bounce itself is sized by the owner's
//   measurements and tested by playing. Later floors are kept out of a trunk's way.
// - Now and then a challenge hop ("gate") that needs help: a momentum jump, the pet's
//   skill, or (rarely) a double jump. The platform before a gate is a wide plain
//   runway to line up and build speed; gates never come back to back, none early,
//   and a double-jump gate only once the player could have earned a double jump.
//   Every gate is reachable with exactly the help it allows, and not without it.
// - Floor gaps (owner, 2026-10-28), measured from a floor to the floor after next (#n to
//   #n+2, the vertical gap the World Builder's Shift + click shows): the backbone's normal
//   gaps rise `gaps.normal` (so a normal jump can't skip a floor); a double-jump gap's and
//   a skill gap's target rises `gaps.doubleJump` / `gaps.skill` above the floor before its
//   runway, out of a normal jump's reach from the runway and within that help's. Each
//   stage turns them on or off (world.json `gaps`); momentum and wall-bounce gates stay.
//   After a gate the backbone first gets back into the normal band.
// - Smart platform floors (owner, 2026-10-30; it replaced the Icy Tower ramp of every 100
//   floors): a difficulty 0–1 by floor and climb type (levels/difficulty.ts) widens the
//   normal gap, narrows platforms and raises the chances of leaves, falling and fading
//   platforms, storms and bees; every 50th floor is a wide breather.
// - Types unlock with height, each with its own weight (Doodle Jump's score-gated
//   platform types). No two mushrooms in a row, and no mover right after a leaf or a
//   mover (the pet would wait for it, and a leaf collapses about 1 s after landing).
// Pure, no Phaser, so it can be unit-tested (tests/placement.test.ts).

// `anchor`: a side anchor, a branch from the world's edge (owner, 2026-10-28: generated);
// `anchorMushroom`: one carrying a bounce.
export type PlacementKind = 'standard' | 'leaf' | 'moverX' | 'moverY' | 'mushroom' | 'moverMushroom' | 'anchor' | 'anchorMushroom';
// The floor a stage-listable type first comes at by the usual rules: for movers and
// mushrooms the earliest of their kinds' unlocks, gates for wallbounce, the hazards'
// and pushers' first floors (levels/stageAllow.ts; the World Builder shows lists from it).
export function typeUsualStart(rules: PlacementRules, type: StagePlatform | 'pusher-blocker'): number {
  const unlock = (...kinds: PlacementKind[]) => Math.min(...rules.unlocks.filter((u) => kinds.includes(u.kind)).map((u) => u.from));
  switch (type) {
    case 'moving':
      return unlock('moverX', 'moverY', 'moverMushroom');
    case 'bouncy':
      return unlock('mushroom', 'moverMushroom', 'anchorMushroom');
    case 'side-anchor':
      return unlock('anchor', 'anchorMushroom');
    case 'temporary':
      return unlock('leaf');
    case 'wallbounce':
      return rules.gates.fromFloor;
    case 'falling':
    case 'fading':
      return rules.hazards[type].from;
    case 'pusher-blocker':
      return rules.pushers.from;
  }
}

// What a stage's list must name for each kind to be placed there (levels/stageAllow.ts).
const KIND_NEEDS: Record<PlacementKind, readonly StagePlatform[]> = {
  standard: [],
  leaf: ['temporary'],
  moverX: ['moving'],
  moverY: ['moving'],
  mushroom: ['bouncy'],
  moverMushroom: ['moving', 'bouncy'],
  anchor: ['side-anchor'],
  anchorMushroom: ['side-anchor', 'bouncy'],
};
// How the pet gets onto a generated trunk from its launch platform (owner, 2026-10-28: a
// mix): a normal jump, or a jump that needs one of the stage's help gaps.
export type WallApproach = 'normal' | HelpGap;

// Small, fast, seedable PRNG (mulberry32). Returns floats in [0, 1).
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Store platforms: wide enough for the stall to stand taller than the pet.
export const STORE_WIDTH: [number, number] = [220, 240];

// Reachable from prev, its hop's arc is clear, and it sits in no recent hop's arc.
// `all` is every platform before the candidate (its last one is `prev`).
export function acceptable(all: readonly ClimbPlatform[], prev: ClimbPlatform | Surface, candidate: ClimbPlatform, p: ReachParams): boolean {
  const hop = canHop(prev, candidate, p);
  if (!hop.ok) return false;
  const index = all.length;
  const trial = [...all, candidate];
  if (arcConflicts(trial, index, hop.how ?? 'jump', p).length) return false;
  return !inRecentArc(all, candidate, p);
}

// Whether `candidate` (placed after `all`) sits where one of the last few hops could
// land on it instead of its own target.
export function inRecentArc(all: readonly ClimbPlatform[], candidate: ClimbPlatform, p: ReachParams): boolean {
  const index = all.length;
  const trial = [...all, candidate];
  for (let i = Math.max(0, index - 6); i < index; i++) {
    const how = canHop(i === 0 ? BASE_SURFACE : trial[i - 1], trial[i], p).how ?? 'jump';
    if (arcConflicts(trial, i, how, p).includes(index)) return true;
  }
  return false;
}

// Extra height that lifts `candidate` above the catching band of the last few hops
// whose arcs it overlaps (0 if none).
export function clearanceLift(all: readonly ClimbPlatform[], candidate: ClimbPlatform, p: ReachParams): number {
  let lift = 0;
  for (let i = Math.max(0, all.length - 6); i < all.length; i++) {
    const how = canHop(i === 0 ? BASE_SURFACE : all[i - 1], all[i], p).how ?? 'jump';
    const arc = hopArc(all, i, how, p);
    if (inArc(arc, candidate)) lift = Math.max(lift, Math.ceil(arc.peakH + ARC_MARGIN.abovePeak - candidate.h));
  }
  return lift;
}

export interface PlacementRules {
  backbone: {
    rise: [number, number]; // px between consecutive tops (from a mover's highest point)
    side: [number, number]; // px between consecutive centres, least and most
    width: [number, number]; // walkable width, px
    keepDirection: number; // chance the zig-zag keeps going the same way
    stackedMinRise: number; // px above the last floor when the two overlap sideways
    minWidth: number; // no platform narrower, px
  };
  // Smart platform floors (owner, 2026-10-30): how the backbone and the chances get
  // harder with the floor.
  difficulty: DifficultyRules;
  // A side anchor's bare end to its walkable surface, as a share of the surface's width
  // (the world's side-anchor art; game/src/levels/reachConfig.ts placementRules). Left
  // out (a world without the art): no side anchors are generated.
  sideAnchorGap?: number;
  // The rise from a floor to the floor after next, px, by gap kind (owner, 2026-10-28).
  gaps: Record<'normal' | 'doubleJump' | 'skill' | 'normalDoubleJump' | 'normalSkill' | 'normalDoubleJumpSkill', [number, number]>;
  breather: { everyFloors: number; width: number };
  stores: { everyFloors: number };
  // A kind appears from floor `from` with relative weight `weight`, rising to `full` (if
  // set) at full difficulty.
  unlocks: { kind: PlacementKind; from: number; weight: number; full?: number }[];
  moverRange: [number, number];
  gates: {
    fromFloor: number; // no gates before this floor
    chance: number; // per eligible hop
    minHopsBetween: number; // hops after a gate before the next can start
    weights: { momentum: number; skill: number; wall: number };
    // Wall-bounce gates (owner, 2026-10-28): a trunk on a side, `height` px tall (the
    // world's range when it sets one), `bury` of its solid width in the edge; its bottom
    // `launch.rise` above the launch platform's top and its face `launch.gap` across from
    // the launch platform's near end; the receiver's top `receiver.rise` above the trunk's
    // bottom and its near end `receiver.gap` out from the face. All px.
    wall: {
      // A stage owes a wall-bounce gate past this share of its floors if none came yet;
      // the endless stage, when none came in this many floors.
      owedFrom: number;
      endlessEvery: number;
      // With a stage's count: where in its slice of the stage each trunk may come (shares).
      slotJitter: [number, number];
      // Sides: at most this many in a row on one side, and one side at most this many
      // ahead of the other within a stage.
      maxSameSide: number;
      maxSideLead: number;
      height: [number, number];
      bury: [number, number];
      launch: { rise: [number, number]; gap: [number, number] };
      receiver: { rise: [number, number]; gap: [number, number] };
    };
    doubleJump: { chance: number; minHops: number }; // chance per gate; hops since the start / the last one
    runwayWidth: number;
  };
  // How often eligible platforms fall or fade, by floor (levels/hazards.ts).
  hazards: HazardChances;
  pushers: PusherRules;
}

// The reach for each kind of hop: a normal jump, a momentum jump, the pet's skill on a
// normal jump, and a double jump plus the skill.
export interface PlacementReach {
  normal: ReachParams;
  momentum: ReachParams;
  skill: ReachParams;
  doubleJump: ReachParams;
}

// Extra rise, in px, that help adds on top of a normal jump.
export interface ReachHelp {
  doubleJumps: number; // each adds a fresh normal jump at the peak
  skillRise: number; // the pet's skill (0: none)
}

// The occasional gaps that need help (owner, 2026-10-28): each one's band in `rules.gaps`,
// the gate it makes (a double-jump one keeps the double-jump gates' spacing), and its help:
// a double jump alone, the weakest pet's skill, or a double jump with the skill.
export type HelpGap = Exclude<StageGap, 'normal'>;
export const HELP_GAPS: Record<HelpGap, { band: keyof PlacementRules['gaps']; gate: 'doubleJump' | 'skill'; help: 'doubleJumpOnly' | 'skill' | 'doubleJump' }> = {
  'double-jump': { band: 'doubleJump', gate: 'doubleJump', help: 'doubleJumpOnly' },
  'normal-double-jump': { band: 'normalDoubleJump', gate: 'doubleJump', help: 'doubleJumpOnly' },
  'normal-double-jump-skill': { band: 'normalDoubleJumpSkill', gate: 'doubleJump', help: 'doubleJump' },
  skill: { band: 'skill', gate: 'skill', help: 'skill' },
  'normal-skill': { band: 'normalSkill', gate: 'skill', help: 'skill' },
};

const EDGE = 12; // keep platforms this far inside the world's sides
const AFTER_MUSHROOM_SIDE: [number, number] = [130, 190]; // from the mushroom's cap
const ATTEMPTS = 120;

// Reach params for a jump that rises as high as a normal jump plus the help: the same
// model with a stronger take-off, so the air time (and the sideways reach) grows too.
export function assistedReach(p: ReachParams, help: ReachHelp): ReachParams {
  const rise = jumpRise(p) * (1 + Math.max(0, help.doubleJumps)) + Math.max(0, help.skillRise);
  return { ...p, jumpVelocity: Math.sqrt((2 * p.gravity * rise) / p.jumpEfficiency) };
}

// A full-momentum jump: `boost` more height, at running speed.
export function momentumReach(p: ReachParams, boost: number, runSpeed: number): ReachParams {
  return { ...p, jumpVelocity: p.jumpVelocity * Math.sqrt(1 + boost), runSpeed };
}

// How high a skill's take-off speed lifts the pet, by the same model as a jump.
export function riseFor(upSpeed: number, p: ReachParams): number {
  return ((upSpeed * upSpeed) / (2 * p.gravity)) * p.jumpEfficiency;
}

export class PlatformGenerator {
  private readonly rules: PlacementRules;
  private readonly reach: PlacementReach;
  // A double jump without the skill (a double-jump gap's help).
  private readonly doubleJumpOnly: ReachParams;
  private readonly rng: () => number;
  private lastGateAt = -Infinity; // floor of the last gate target
  private lastWallGateAt = -Infinity; // floor of the last wall-bounce gate's receiver
  // Every wall-bounce gate's receiver floor so far (the climb's before this range too), for
  // a stage's count (StageAt.walls).
  private readonly wallFloors: number[] = [];
  // Where each of a stage's counted trunks is due (its slice's random floor), by
  // "stage start:index"; and every trunk this generator placed, with its side (wallSide).
  private readonly wallDue = new Map<string, number>();
  private readonly wallLog: { floor: number; side: WallSide }[] = [];
  private lastDoubleJumpGateAt = 0;
  private pendingGate: GateKind | null = null; // decided on the runway, placed next
  private pendingGap: HelpGap | null = null; // which help gap a double-jump or skill gate is
  private dir: 1 | -1 = 1; // the zig-zag's direction
  // Trunks placed for wall-bounce gates (the climb's walls).
  readonly walls: ClimbWall[] = [];
  // Wall pushers (from #1000), and the floor of the last one.
  // The dangers placed by platforms (owner, 2026-10-28; levels/dangers.ts): wall pushers
  // (from #1000), storm clouds (from #800) and chaser bees (where a stage lists them), and
  // the floor of the last of each.
  readonly dangers: ClimbDanger[] = [];
  private lastPusherAt = -Infinity;
  private readonly lastDangerAt: Record<'punisher' | 'chaser', number> = { punisher: -Infinity, chaser: -Infinity };
  // Floors of each gate placed, for the stats and tests.
  readonly gates: { floor: number; kind: GateKind; approach?: WallApproach; gap?: HelpGap }[] = [];
  // A wall-bounce gate planned on its launch platform, placed on the next floor: the
  // trunk's side, height and solid width, and how the pet gets onto it.
  private pendingWall: { side: WallSide; height: number; core: number; approach: WallApproach } | null = null;

  private readonly gatesOn: boolean;
  // A store platform on every multiple of this floor (the climb's tier share).
  private readonly storeEvery: number;
  // Trunks already in the climb (hand-placed, or from an earlier range), kept clear of.
  private readonly known: readonly ClimbWall[];
  // Last floor a gate target may be on (generate's `lastFloor` − 1).
  private gateLimit = Infinity;
  // Each floor's stage and its list (owner, 2026-10-27; levels/stageAllow.ts).
  private readonly stage: StageLookup | undefined;
  // The climb's type, for its difficulty (owner, 2026-10-30): atlas climbs barely feel it.
  private readonly type: ClimbType;

  // `gates: false` makes backbone hops only, no gates or trunks (a manual range's first
  // draft). `walls`: trunks already in the climb, which new floors keep out of. `type`:
  // the climb's (default endless, as for a climb without one, the Peak and the random run).
  constructor(rules: PlacementRules, reach: PlacementReach, rng: () => number, options: { gates?: boolean; walls?: readonly ClimbWall[]; storeEvery?: number; stage?: StageLookup; type?: ClimbType } = {}) {
    this.stage = options.stage;
    this.type = options.type ?? 'endless';
    this.rules = rules;
    this.storeEvery = options.storeEvery ?? rules.stores.everyFloors;
    this.reach = reach;
    this.doubleJumpOnly = assistedReach(reach.normal, { doubleJumps: 1, skillRise: 0 });
    this.rng = rng;
    this.gatesOn = options.gates ?? true;
    this.known = options.walls ?? [];
  }

  // `count` platforms after `existing`, numbered from `firstFloor`; returns the new ones.
  // Gates already among `existing` count for spacing (a new range carries on after the
  // last one). `lastFloor`: the floor that ends a range followed by another, so a gate
  // never lands on it (a wall gate's trunk would poke into the next range).
  generate(existing: readonly ClimbPlatform[], count: number, firstFloor: number, lastFloor = Infinity): ClimbPlatform[] {
    // The wall-bounce gates already in the climb (a stage owes one, or its count: wallOwed),
    // with their trunks' sides (the known trunk just below each receiver) for wallSide.
    const before: { floor: number; side: WallSide }[] = [];
    for (let back = 1; back <= existing.length; back++) {
      const recv = existing[existing.length - back];
      if (recv.gate !== 'wall') continue;
      const floor = firstFloor - back;
      this.lastWallGateAt = Math.max(this.lastWallGateAt, floor);
      if (!this.wallFloors.includes(floor)) this.wallFloors.push(floor);
      const trunk = this.known.filter((w) => w.bottomH < recv.h).reduce<ClimbWall | null>((best, w) => (!best || w.bottomH > best.bottomH ? w : best), null);
      if (trunk && !this.wallLog.some((w) => w.floor === floor)) before.unshift({ floor, side: trunk.faceDir === 1 ? 'left' : 'right' });
    }
    this.wallLog.unshift(...before);
    for (let back = 1; back <= existing.length && back <= 10; back++) {
      const gate = existing[existing.length - back].gate;
      if (!gate) continue;
      this.lastGateAt = Math.max(this.lastGateAt, firstFloor - back);
      if (gate === 'doubleJump') this.lastDoubleJumpGateAt = Math.max(this.lastDoubleJumpGateAt, firstFloor - back);
    }
    this.gateLimit = lastFloor - 1;
    const all = [...existing];
    const made: ClimbPlatform[] = [];
    for (let k = 0; k < count; k++) {
      const floor = firstFloor + k;
      const p = floor % this.storeEvery === 0 ? this.store(all, floor) : this.next(all, floor);
      all.push(p);
      made.push(p);
    }
    return made;
  }

  // A store platform (on every multiple of the store spacing): wide, plain, an
  // easy hop; it also works as a breather. A gate decided on the platform before is dropped.
  store(all: readonly ClimbPlatform[], floor: number): ClimbPlatform {
    this.pendingGate = null;
    const p = this.backbone(all, floor, STORE_WIDTH, () => 'standard') ?? this.fallback(all, STORE_WIDTH[1]);
    p.store = true;
    return p;
  }

  // Every platform so far; the last one is the hop's take-off. Once the next floor is
  // known, the last one may get a wall pusher (its neighbours are then both known).
  private next(all: readonly ClimbPlatform[], floor: number): ClimbPlatform {
    const p = this.nextPlatform(all, floor);
    this.maybeDangers(all, p, floor - 1);
    return p;
  }

  // Dangers by platform `floor` (all's last), once the next floor (`after`) is known: a
  // wall pusher where one fits (levels/pushers.ts), else a storm cloud or chaser bees on a
  // plain platform, each by its chance, from its first floor or where the stage's list
  // brings it, apart from the last of its kind, with a trigger and side at random (owner,
  // 2026-10-28: "include them as well in the generation as randomly placed"). Never on a
  // gate's runway. The dice are only rolled where a kind may come, so lower floors stay
  // as they were. Chances rise with the difficulty; in endless climbs bees come from
  // their `endlessFrom` even where no stage lists them (owner, 2026-10-30).
  private maybeDangers(all: readonly ClimbPlatform[], after: ClimbPlatform, floor: number): void {
    const target = all[all.length - 1];
    if (!this.gatesOn || !target || after.gate) return;
    const stage = this.stage?.(floor);
    const r = this.rules.pushers;
    if (floor >= typeStart(stage, 'pusher-blocker', r.from, 'dangers') && floor - this.lastPusherAt >= r.minHopsBetween) {
      const others = [...all.slice(-10, -1), after];
      const walls = [...this.known, ...this.walls.slice(-6)];
      const fits = pusherFor(target, all[all.length - 2], others, walls, r, this.reach.normal.bodyHeight, floor, 0, 0);
      if (fits && this.rng() < r.chance) {
        this.dangers.push({ kind: 'pusher-blocker', platform: floor, side: fits.side < 0 ? 'left' : 'right', trigger: this.dangerTrigger('pusher-blocker'), generated: true });
        this.lastPusherAt = floor;
        return;
      }
    }
    // A plain platform whose take-off the pet can wait on (the storm's own rule).
    if (!canTarget(all, all.length)) return;
    for (const kind of ['punisher', 'chaser'] as const) {
      const g = DANGERS.generate[kind];
      const listed = typeStart(stage, kind, g.from, 'dangers');
      const from = this.type === 'endless' && g.endlessFrom !== undefined ? Math.min(listed, g.endlessFrom) : listed;
      if (floor < from || floor - this.lastDangerAt[kind] < g.minHopsBetween) continue;
      if (this.rng() >= risingChance(g.chance, this.difficulty(floor), this.difficulty(from))) continue;
      const sides = sidesFor(kind);
      this.dangers.push({ kind, platform: floor, side: sides[Math.floor(this.rng() * sides.length)], trigger: this.dangerTrigger(kind), generated: true });
      this.lastDangerAt[kind] = floor;
      return;
    }
  }

  private dangerTrigger(kind: ClimbDanger['kind']) {
    const [lo, hi] = DANGERS.visibleSeconds;
    return pickTrigger(DANGERS.triggers[kind], this.rng(), this.between(lo, hi));
  }

  private nextPlatform(all: readonly ClimbPlatform[], floor: number): ClimbPlatform {
    const r = this.rules;
    if (this.pendingGate) {
      const kind = this.pendingGate;
      this.pendingGate = null;
      const gap = this.pendingGap;
      this.pendingGap = null;
      const gate = kind === 'wall' ? this.wallGate(all, floor) : this.gate(all, kind, floor, gap ?? undefined);
      if (gate) return gate;
    }
    if (floor % r.breather.everyFloors === 0) {
      const w = Math.min(r.breather.width, WORLD_WIDTH - 2 * EDGE);
      return this.backbone(all, floor, [w, w], () => 'standard') ?? this.fallback(all, w);
    }
    // Decide here whether the next hop is a gate: this platform is then its runway.
    const g = r.gates;
    const nextIsBreather = (floor + 1) % r.breather.everyFloors === 0;
    const gateFits = this.gatesOn && floor + 1 <= this.gateLimit;
    const owed = this.wallOwed(floor + 1) !== null;
    if (gateFits && !nextIsBreather && floor + 1 >= g.fromFloor && floor + 1 - this.lastGateAt > g.minHopsBetween && (owed || this.rng() < g.chance)) {
      const doubles = this.helpGapsOn(floor + 1, 'doubleJump');
      const canDouble = doubles.length > 0 && floor + 1 - this.lastDoubleJumpGateAt >= g.doubleJump.minHops;
      this.pendingGate = owed ? 'wall' : canDouble && this.rng() < g.doubleJump.chance ? 'doubleJump' : this.pickGate(floor + 1);
      // Which of the stage's help gaps it is, at random among those turned on.
      const family = this.pendingGate === 'doubleJump' ? doubles : this.pendingGate === 'skill' ? this.helpGapsOn(floor + 1, 'skill') : [];
      this.pendingGap = family.length > 1 ? family[Math.floor(this.rng() * family.length)] : (family[0] ?? null);
      if (this.pendingGate !== 'wall') return this.backbone(all, floor, [g.runwayWidth, g.runwayWidth], () => 'standard') ?? this.fallback(all, g.runwayWidth);
      // A wall gate needs its launch platform in a set place; if that can't be reached, no gate.
      const last = all[all.length - 1];
      const plan = this.planWall(last ? centerOf(last) : WORLD_WIDTH / 2, floor, this.wallOwed(floor + 1) ?? undefined);
      const runway = plan && this.backbone(all, floor, [plan.width, plan.width], () => 'standard', plan.center);
      if (runway) return runway;
      this.pendingGate = null;
      this.pendingWall = null;
    }
    const prev = all[all.length - 1];
    const p = this.backbone(all, floor, this.widthAt(floor), () => this.pickKind(floor, prev)) ?? this.fallback(all, this.widthAt(floor)[1]);
    this.assignBehavior(p, prev, floor);
    return p;
  }

  // Whether the floor's stage still owes a wall-bounce gate (owner, 2026-10-28: "ensure
  // each stage generates a wall bounce"): none in it yet and past `wall.owedFrom` of its
  // floors; in the endless stage, none in the last `wall.endlessEvery` floors. Only where
  // the stage lets wallbounces come.
  // With a count for the stage (owner, 2026-10-28: "generate a wallbounce more frequently
  // per stage, both sides", set per climb), exactly that many; then none come by chance
  // there. They are no longer evenly spaced and strictly alternating (owner, 2026-10-30:
  // "its like alternate which is very predictable"): the stage is cut into one slice per
  // trunk and each comes at a random floor inside its slice (`wall.slotJitter`), so the
  // gaps between them vary; the side follows the route (wallSide). Returns the side owed
  // (or 'any'), or null when none is owed.
  private wallOwed(floor: number): WallSide | 'any' | null {
    const stage = this.stage?.(floor);
    if (!this.gatesOn || !stage || floor < platformStart(stage, 'wallbounce', 0)) return null;
    const wall = this.rules.gates.wall;
    if (stage.walls !== undefined && stage.to !== Infinity) {
      const done = this.wallFloors.filter((f) => f >= stage.from && f <= stage.to).length;
      if (done >= stage.walls) return null;
      const slice = (stage.to - stage.from + 1) / stage.walls;
      const key = `${stage.from}:${done}`;
      let at = this.wallDue.get(key);
      if (at === undefined) {
        const [lo, hi] = wall.slotJitter;
        at = stage.from + (done + this.between(lo, hi)) * slice;
        this.wallDue.set(key, at);
      }
      return floor >= at ? this.wallSide(stage.from, stage.to) : null;
    }
    if (stage.to === Infinity) return floor - Math.max(this.lastWallGateAt, stage.from) >= wall.endlessEvery ? this.wallSide(stage.from, Infinity) : null;
    return this.lastWallGateAt < stage.from && floor - stage.from >= (stage.to - stage.from) * wall.owedFrom ? this.wallSide(stage.from, stage.to) : null;
  }

  // The side for the next wall-bounce gate (owner, 2026-10-30: less predictable): 'any'
  // lets the route decide (planWall puts the trunk on the side away from the floor before,
  // and the floors zig-zag at random), except that never more than `wall.maxSameSide` in a
  // row are on one side, and within a stage one side is never `wall.maxSideLead` ahead.
  private wallSide(from: number, to: number): WallSide | 'any' {
    const wall = this.rules.gates.wall;
    const recent = this.wallLog.slice(-wall.maxSameSide);
    if (recent.length === wall.maxSameSide && recent.every((w) => w.side === recent[0].side)) return recent[0].side === 'left' ? 'right' : 'left';
    const inStage = this.wallLog.filter((w) => w.floor >= from && w.floor <= to);
    const lead = inStage.filter((w) => w.side === 'left').length - inStage.filter((w) => w.side === 'right').length;
    if (lead >= wall.maxSideLead) return 'right';
    if (-lead >= wall.maxSideLead) return 'left';
    return 'any';
  }

  // Momentum, skill or wall gate, by their weights (no wall gate where its stage has no
  // wallbounce).
  private pickGate(floor: number): GateKind {
    const w = { ...this.rules.gates.weights };
    const stage = this.stage?.(floor);
    // No wall gate where its stage has no wallbounce, nor by chance where the climb sets
    // the stage's count.
    if (floor < platformStart(stage, 'wallbounce', 0) || (stage?.walls !== undefined && stage.to !== Infinity)) w.wall = 0;
    if (!this.helpGapsOn(floor, 'skill').length) w.skill = 0;
    let roll = this.rng() * (w.momentum + w.skill + w.wall);
    if ((roll -= w.momentum) < 0) return 'momentum';
    if ((roll -= w.skill) < 0) return 'skill';
    return 'wall';
  }

  // Whether the floor's stage has this kind of gap (all of them without a list).
  private gapOn(floor: number, gap: StageGap): boolean {
    return gapAllowed(this.stage?.(floor), gap);
  }

  // The help gaps the floor's stage has that make this kind of gate.
  private helpGapsOn(floor: number, gate: 'doubleJump' | 'skill'): HelpGap[] {
    return (Object.keys(HELP_GAPS) as HelpGap[]).filter((gap) => HELP_GAPS[gap].gate === gate && this.gapOn(floor, gap));
  }

  // The heights the next backbone floor may take with the stage's normal gaps (null: the
  // usual rise band): two floors up from the floor before the last, `gaps.normal`; a
  // comfortable normal jump from the last floor; and low enough to let the floor after do
  // the same. Where that can't be (after a gate or a lifting mover) the last two only, so
  // the floor after gets back into the band. The gap grows with the difficulty.
  // `loose`: the last two only (a wall gate's runway, which must also stand in a set place).
  private normalBand(all: readonly ClimbPlatform[], floor: number, loose = false): [number, number] | null {
    if (!all.length || !this.gapOn(floor, 'normal')) return null;
    const prev = all[all.length - 1];
    const before: ClimbPlatform | Surface = all.length >= 2 ? all[all.length - 2] : BASE_SURFACE;
    const [a0, a1] = easeBand(this.rules.gaps.normal, this.rules.difficulty.hard.normalGap, this.difficulty(floor));
    const lo = this.rules.backbone.rise[0];
    const most = jumpRise(this.reach.normal) * this.reach.normal.riseSafety - 4;
    const reachable: [number, number] = [topOf(prev) + lo, topOf(prev) + most];
    const next: [number, number] = [prev.h + a0 - most, prev.h + a1 - lo];
    const inBand = loose ? null : overlap([before.h + a0, before.h + a1], reachable);
    return (inBand && overlap(inBand, next)) ?? overlap(reachable, next);
  }

  // The floor's difficulty in this climb, 0–1 (levels/difficulty.ts).
  difficulty(floor: number): number {
    return difficultyAt(floor, this.type, this.rules.difficulty);
  }

  // The width band, narrowed with the difficulty.
  private widthAt(floor: number): [number, number] {
    const { difficulty, backbone } = this.rules;
    const [lo, hi] = easeBand(backbone.width, difficulty.hard.width, this.difficulty(floor));
    return [Math.max(backbone.minWidth, lo), Math.max(backbone.minWidth, hi)];
  }

  // The rise band, grown with the difficulty but kept inside a comfortable normal jump.
  private riseAt(floor: number): [number, number] {
    const [lo, hi] = easeBand(this.rules.backbone.rise, this.rules.difficulty.hard.rise, this.difficulty(floor));
    const most = jumpRise(this.reach.normal) * this.reach.normal.riseSafety - 4;
    return [Math.min(most, lo), Math.min(most, hi)];
  }

  private pickKind(floor: number, prev?: ClimbPlatform): PlacementKind {
    const afterMushroom = !!prev?.mushroom;
    const afterLeafOrMover = isTimeLimited(prev) || prev?.kind === 'mover';
    // A kind opens at its unlock floor, or where its stage's list says (stageAllow.ts).
    const stage = this.stage?.(floor);
    const startOf = (u: { kind: PlacementKind; from: number }) => {
      const needs = KIND_NEEDS[u.kind];
      return needs.length ? Math.max(...needs.map((need) => platformStart(stage, need, typeUsualStart(this.rules, need), u.from))) : u.from;
    };
    const hasAnchors = this.rules.sideAnchorGap !== undefined;
    const allowed = (k: PlacementKind) =>
      !(afterMushroom && (k === 'mushroom' || k === 'moverMushroom' || k === 'anchorMushroom')) && !(afterLeafOrMover && k.startsWith('mover')) && (hasAnchors || !k.startsWith('anchor'));
    const open = this.rules.unlocks.filter((u) => floor >= startOf(u) && u.weight > 0 && allowed(u.kind));
    // A `full` weight rises with the difficulty from the kind's first floor.
    const weightOf = (u: (typeof open)[number]) => (u.full === undefined ? u.weight : risingChance([u.weight, u.full], this.difficulty(floor), this.difficulty(startOf(u))));
    const total = open.reduce((s, u) => s + weightOf(u), 0);
    let roll = this.rng() * total;
    for (const u of open) {
      roll -= weightOf(u);
      if (roll < 0) return u.kind;
    }
    return 'standard';
  }

  // Falling (from #100) or fading (from #500), by the floor's chances (levels/hazards.ts;
  // rising with the difficulty),
  // on an ordinary backbone floor only (gates, runways, breathers and stores return
  // before this). A fading one never follows a leaf, a falling or a fading one: the pet
  // must be able to wait for it to come back. The dice are only rolled where a chance
  // exists, so climbs below #100 are unchanged.
  private assignBehavior(p: ClimbPlatform, prev: ClimbPlatform | undefined, floor: number): void {
    if (!canTakeBehavior(p)) return;
    const chances = this.rules.hazards;
    // From its floor, or where the stage's list says, rising from its first floor.
    const stage = this.stage?.(floor);
    const chanceOf = (kind: 'falling' | 'fading') => behaviorChance(kind, floor, chances, (f) => this.difficulty(f), platformStart(stage, kind, chances[kind].from));
    const fading = isTimeLimited(prev) ? 0 : chanceOf('fading');
    if (fading > 0 && this.rng() < fading) {
      p.behavior = 'fading';
      return;
    }
    const falling = chanceOf('falling');
    if (falling > 0 && this.rng() < falling) p.behavior = 'falling';
  }

  private between(a: number, b: number): number {
    return a + this.rng() * (b - a);
  }

  // An easy hop: a rise in the backbone band, a short sideways step, normal-jump
  // reachable, and lifted clear of any recent normal hop's arc (so a normal jump can't
  // catch it and skip a floor).
  // `at`: put the floor near this centre instead of zig-zagging (a wall gate's runway).
  private backbone(all: readonly ClimbPlatform[], floor: number, width: [number, number], kind: () => PlacementKind, at?: number): ClimbPlatform | undefined {
    const prev: ClimbPlatform | Surface = all.length ? all[all.length - 1] : BASE_SURFACE;
    const { side, stackedMinRise, keepDirection } = this.rules.backbone;
    const normal = this.reach.normal;
    const rise = this.riseAt(floor);
    const prevTop = topOf(prev);
    const prevSpan = spanOf(prev);
    const prevCenter = isPlatform(prev) ? centerOf(prev) : WORLD_WIDTH * 0.15;
    const aboveStore = isPlatform(prev) && !!prev.store;
    // After a mushroom: land a short step from the cap toward the side with more room,
    // and keep heading that way, so the next floors clear the launch's tall arc (the
    // World Generator's old rule; without it the floor after could find no room).
    const cap = isPlatform(prev) && prev.mushroom ? prev.left + prev.mushroom.at * (prev.right - prev.left) : undefined;
    const strict = this.normalBand(all, floor);
    const loose = at === undefined ? strict : this.normalBand(all, floor, true);
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      // A wall gate's runway may leave the band for its later tries (it must stand where
      // the trunk needs it).
      const band = attempt < ATTEMPTS / 2 ? strict : loose;
      const w = Math.round(this.between(width[0], width[1]));
      // Zig-zag: step `dir`-wards; a step that would cross a wall heads back instead.
      let dir = this.dir;
      const stepX = this.between(side[0], side[1]);
      let c = prevCenter + dir * stepX;
      if (c - w / 2 < EDGE || c + w / 2 > WORLD_WIDTH - EDGE) {
        dir = dir === 1 ? -1 : 1;
        c = prevCenter + dir * stepX;
      }
      if (cap !== undefined && at === undefined) {
        dir = cap < WORLD_WIDTH / 2 ? 1 : -1;
        c = cap + dir * this.between(AFTER_MUSHROOM_SIDE[0], AFTER_MUSHROOM_SIDE[1]);
      }
      if (at !== undefined) c = at + this.between(-12, 12);
      c = this.clampCenter(c, w);
      // Keep the least sideways step (relaxed for the last tries, so a floor is found).
      if (at === undefined && cap === undefined && Math.abs(c - prevCenter) < side[0] && attempt < ATTEMPTS * 0.75) continue;
      const p = this.make(kind(), c, w, band ? this.between(band[0], band[1]) : prevTop + this.between(rise[0], rise[1]));
      const span = spanOf(p);
      const overlaps = span[0] < prevSpan[1] && span[1] > prevSpan[0];
      if (overlaps && aboveStore) continue; // the stall would hide it
      if (overlaps) p.h = Math.max(p.h, Math.round(prevTop + stackedMinRise));
      p.h += clearanceLift(all, p, normal);
      // Lifted out of the normal gaps' band: try another (relaxed for the last tries).
      if (band && p.h > band[1] + 0.5 && attempt < ATTEMPTS * 0.75) continue;
      if (acceptable(all, prev, p, normal) && this.clearOfTrunks(all, p)) {
        this.dir = cap !== undefined || this.rng() < keepDirection ? dir : dir === 1 ? -1 : 1;
        return p;
      }
    }
    return undefined;
  }

  // A challenge hop: reachable with the gate's help, not without it. A plain standard
  // platform, so the hard part is the jump.
  private gate(all: readonly ClimbPlatform[], kind: Exclude<GateKind, 'wall'>, floor: number, gap?: HelpGap): ClimbPlatform | undefined {
    const prev: ClimbPlatform | Surface = all.length ? all[all.length - 1] : BASE_SURFACE;
    // A help gap (owner, 2026-10-28; HELP_GAPS): its target its band above the floor before
    // the runway, out of a normal jump's reach from the runway, within its help's. A
    // momentum gate: out of a normal jump's reach, within a full-momentum jump's.
    const which = kind === 'momentum' ? null : HELP_GAPS[gap ?? (kind === 'doubleJump' ? 'double-jump' : 'skill')];
    const help = !which ? this.reach.momentum : which.help === 'doubleJumpOnly' ? this.doubleJumpOnly : this.reach[which.help];
    const without = [this.reach.normal];
    const before: ClimbPlatform | Surface = all.length >= 2 ? all[all.length - 2] : BASE_SURFACE;
    const band = which ? this.rules.gaps[which.band] : null;
    const maxRise = jumpRise(help) * help.riseSafety;
    const minRise = this.riseAt(floor)[0];
    const width = this.widthAt(floor);
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      const w = Math.round(this.between(width[0], width[1]));
      const c = this.clampCenter(this.between(w / 2 + EDGE, WORLD_WIDTH - w / 2 - EDGE), w);
      const p = this.make('standard', c, w, band ? before.h + this.between(band[0], band[1]) : prev.h + this.between(minRise, maxRise));
      if (p.h <= prev.h) continue;
      if (canHop(prev, p, help).ok && !without.some((r) => canHop(prev, p, r).ok) && !inRecentArc(all, p, this.reach.normal) && this.clearOfTrunks(all, p)) {
        this.lastGateAt = floor;
        if (kind === 'doubleJump') this.lastDoubleJumpGateAt = floor;
        this.gates.push({ floor, kind, ...(which ? { gap: gap ?? (kind === 'doubleJump' ? 'double-jump' : 'skill') } : {}) });
        p.gate = kind;
        return p;
      }
    }
    return undefined;
  }

  // Plan a wall-bounce gate before its launch platform is placed (owner, 2026-10-28): a
  // trunk on a side (preferring the side away from `from`, the floor before), a random
  // height and bury, and the launch platform's centre and width so its near end is
  // `launch.gap` from the face. How the pet gets onto the trunk is picked here too: a
  // normal jump or one of the stage's help gaps (`floor`: the launch platform's floor).
  // Returns where the launch platform should go, or null.
  // `side`: the side owed (wallSide), or 'any' for the route's side.
  private planWall(from: number, floor: number, side?: WallSide | 'any'): { center: number; width: number } | null {
    const cfg = this.rules.gates.wall;
    const corePer = this.reach.normal.trunkCorePerHeight;
    const height = Math.round(this.between(cfg.height[0], cfg.height[1]));
    const core = corePer * height;
    const width = Math.round(this.between(this.widthAt(floor)[0], this.widthAt(floor)[1]));
    const forced = side && side !== 'any';
    const preferred: WallSide = forced ? side : from < WORLD_WIDTH / 2 ? 'right' : 'left';
    // A side owed is kept (the gate waits for a floor where it fits); otherwise either.
    for (const side of (forced ? [preferred] : [preferred, preferred === 'left' ? 'right' : 'left']) as WallSide[]) {
      const face = anchoredFace(side, core, this.between(cfg.bury[0], cfg.bury[1]));
      const visible = side === 'left' ? face.faceX : WORLD_WIDTH - face.faceX;
      // The most the gap can be with the launch platform still inside the world.
      const most = Math.min(cfg.launch.gap[1], WORLD_WIDTH - EDGE - width - visible);
      if (most < cfg.launch.gap[0]) continue;
      const gap = this.between(cfg.launch.gap[0], most);
      const near = side === 'left' ? face.faceX + gap : face.faceX - gap;
      const approaches: WallApproach[] = ['normal', ...this.helpGapsOn(floor + 1, 'doubleJump'), ...this.helpGapsOn(floor + 1, 'skill')];
      this.pendingWall = { side, height, core, approach: approaches[Math.floor(this.rng() * approaches.length)] };
      return { center: side === 'left' ? near + width / 2 : near - width / 2, width };
    }
    return null;
  }

  // The jump an approach allows (HELP_GAPS's helps).
  private approachReach(approach: WallApproach): ReachParams {
    if (approach === 'normal') return this.reach.normal;
    const help = HELP_GAPS[approach].help;
    return help === 'doubleJumpOnly' ? this.doubleJumpOnly : this.reach[help];
  }

  // The wall-bounce gate planned on the launch platform, fitted to where it landed: the
  // trunk's face `launch.gap` from its near end (the bury giving way, within its range),
  // its bottom `launch.rise` above it, reachable by the planned approach (and, for a help
  // approach, not by a normal jump; if that can't be, by a normal jump); then the receiver.
  private wallGate(all: readonly ClimbPlatform[], floor: number): ClimbPlatform | undefined {
    const plan = this.pendingWall;
    this.pendingWall = null;
    const launch = all[all.length - 1];
    if (!plan || !launch || launch.mover) return undefined;
    const cfg = this.rules.gates.wall;
    const s = plan.side === 'left' ? 1 : -1;
    const near = plan.side === 'left' ? launch.left : launch.right;
    // Where the face may stand: its gap from the launch platform, and its bury.
    const byGap = plan.side === 'left' ? [near - cfg.launch.gap[1], near - cfg.launch.gap[0]] : [near + cfg.launch.gap[0], near + cfg.launch.gap[1]];
    const deep = anchoredFace(plan.side, plan.core, cfg.bury[1]).faceX;
    const shallow = anchoredFace(plan.side, plan.core, cfg.bury[0]).faceX;
    const lo = Math.max(byGap[0], Math.min(deep, shallow));
    const hi = Math.min(byGap[1], Math.max(deep, shallow));
    if (lo > hi) return undefined;
    const normal = this.reach.normal;
    for (const approach of plan.approach === 'normal' ? ['normal' as const] : [plan.approach, 'normal' as const]) {
      const help = this.approachReach(approach);
      for (let attempt = 0; attempt < 30; attempt++) {
        const faceX = Math.round(this.between(lo, hi));
        const bottomH = Math.round(launch.h + this.between(cfg.launch.rise[0], cfg.launch.rise[1]));
        const wall: ClimbWall = { faceX, faceDir: s as 1 | -1, bottomH, topH: bottomH + plan.height };
        if (!reachesTrunk(launch, wall, help) || (approach !== 'normal' && reachesTrunk(launch, wall, normal))) continue;
        const target = this.receiver(all, wall);
        if (!target || !this.trunkFits(all, wall)) continue;
        this.walls.push(wall);
        this.lastGateAt = floor;
        this.lastWallGateAt = floor;
        this.wallFloors.push(floor);
        this.wallLog.push({ floor, side: plan.side });
        this.gates.push({ floor, kind: 'wall', approach });
        target.gate = 'wall';
        return target;
      }
    }
    return undefined;
  }

  // The receiver: its top `receiver.rise` above the trunk's bottom, its near end
  // `receiver.gap` out from the face (narrowed to fit the world), out of a normal or
  // momentum jump's reach from the launch platform, clear of recent hops and trunks.
  private receiver(all: readonly ClimbPlatform[], wall: ClimbWall): ClimbPlatform | undefined {
    const cfg = this.rules.gates.wall.receiver;
    const launch = all[all.length - 1];
    const width = this.widthAt(0);
    for (let attempt = 0; attempt < 12; attempt++) {
      const gap = this.between(cfg.gap[0], cfg.gap[1]);
      const near = wall.faceX + wall.faceDir * gap;
      const room = wall.faceDir > 0 ? WORLD_WIDTH - EDGE - near : near - EDGE;
      const w = Math.round(Math.min(room, this.between(width[0], width[1])));
      if (w < this.rules.backbone.minWidth) continue;
      const center = near + (wall.faceDir * w) / 2;
      const target = this.make('standard', center, w, wall.bottomH + this.between(cfg.rise[0], cfg.rise[1]));
      if (canHop(launch, target, this.reach.normal).ok || canHop(launch, target, this.reach.momentum).ok) continue;
      if (inRecentArc(all, target, this.reach.normal) || !this.clearOfTrunks(all, target)) continue;
      return target;
    }
    return undefined;
  }

  // A new trunk overlaps no recent floor and stands in none of the last few hops.
  private trunkFits(all: readonly ClimbPlatform[], wall: ClimbWall): boolean {
    const p = this.reach.normal;
    const box = trunkBox(wall, p);
    // Not on top of another trunk (a hand-placed one, or an earlier gate's), and never
    // facing one across the playable area at the same height (owner, 2026-10-28: no
    // gate-like pair, a floor between two trunks).
    for (const other of [...this.known, ...this.walls.slice(-6)]) {
      const o = trunkBox(other, p);
      if (o.right > box.left - 60 && o.left < box.right + 60 && o.h > box.bottomH - 150 && o.bottomH < box.h + 150) return false;
      if (other.faceDir !== wall.faceDir && other.bottomH < wall.topH + 150 && other.topH > wall.bottomH - 150) return false;
    }
    for (let j = Math.max(0, all.length - 8); j < all.length; j++) {
      const pl = all[j];
      if (pl.right > box.left - 10 && pl.left < box.right + 10 && pl.h > box.bottomH - 120 && pl.h < box.h + 20) return false;
    }
    for (let i = Math.max(0, all.length - 3); i < all.length; i++) {
      const how = canHop(i === 0 ? BASE_SURFACE : all[i - 1], all[i], p).how ?? 'jump';
      if (trunkConflicts({ platforms: [...all], walls: [wall] }, i, how, p).length) return false;
    }
    return true;
  }

  // A new floor isn't inside a recent trunk, and its hop doesn't run into one.
  private clearOfTrunks(all: readonly ClimbPlatform[], candidate: ClimbPlatform): boolean {
    const walls = [...this.known, ...this.walls.slice(-6)].filter((w) => w.topH > candidate.h - 700 && w.bottomH < candidate.h + 700);
    if (!walls.length) return true;
    const p = this.reach.normal;
    // Not inside a trunk, and not under one closer than a jump plus the body's height
    // (a jump from there would hit its underside).
    const below = jumpRise(p) + p.bodyHeight;
    for (const w of walls) {
      const box = trunkBox(w, p);
      if (candidate.right > box.left - 10 && candidate.left < box.right + 10 && candidate.h > box.bottomH - below && candidate.h < box.h + 20) return false;
    }
    const trial = [...all, candidate];
    const how = canHop(all.length ? all[all.length - 1] : BASE_SURFACE, candidate, p).how ?? 'jump';
    return trunkConflicts({ platforms: trial, walls }, trial.length - 1, how, p).length === 0;
  }

  private clampCenter(c: number, w: number): number {
    return Math.min(WORLD_WIDTH - EDGE - w / 2, Math.max(EDGE + w / 2, c));
  }

  private make(kind: PlacementKind, center: number, width: number, h: number): ClimbPlatform {
    // A side anchor (owner, 2026-10-28): on the edge nearer `center`, its bare end flush
    // with it, as the editor and the game place one.
    if ((kind === 'anchor' || kind === 'anchorMushroom') && this.rules.sideAnchorGap !== undefined) {
      const side = center < WORLD_WIDTH / 2 ? 'left' : 'right';
      const gap = width * this.rules.sideAnchorGap;
      const left = Math.round(side === 'left' ? gap : WORLD_WIDTH - gap - width);
      const p: ClimbPlatform = { kind: 'standard', left, right: left + width, h: Math.round(h), anchor: side };
      if (kind === 'anchorMushroom') p.mushroom = { at: Math.round(this.between(0.35, 0.75) * 100) / 100 };
      return p;
    }
    const left = Math.round(center - width / 2);
    const p: ClimbPlatform = { kind: kind === 'leaf' ? 'leaf' : kind.startsWith('mover') ? 'mover' : 'standard', left, right: left + width, h: Math.round(h) };
    if (kind === 'moverX' || kind === 'moverMushroom') {
      // Sideways, toward the side with more room, kept inside the world.
      const room = { left: left - EDGE, right: WORLD_WIDTH - EDGE - p.right };
      const dir = room.left > room.right ? -1 : 1;
      const range = Math.min(this.between(this.rules.moverRange[0], this.rules.moverRange[1]), dir < 0 ? room.left : room.right);
      if (range < 40) p.kind = 'standard';
      else p.mover = { axis: 'x', range: Math.round(dir * range) };
    } else if (kind === 'moverY') {
      p.mover = { axis: 'y', range: Math.round(this.between(this.rules.moverRange[0], this.rules.moverRange[1])) };
    }
    if (kind === 'mushroom' || kind === 'moverMushroom') p.mushroom = { at: Math.round(this.between(0.25, 0.75) * 100) / 100 };
    return p;
  }

  // Nothing random fitted: search for a plain floor a normal jump makes, clear of the
  // recent arcs and trunks, lowest rise first, near a zig-zag step first. Only if none
  // fits, a hop straight above (the checker would flag it if it's out of reach: a
  // mushroom launch's tall arc can lift it, found in testing).
  private fallback(all: readonly ClimbPlatform[], width: number): ClimbPlatform {
    const prev: ClimbPlatform | Surface = all.length ? all[all.length - 1] : BASE_SURFACE;
    const normal = this.reach.normal;
    const prevTop = topOf(prev);
    const prevSpan = spanOf(prev);
    const prevCenter = isPlatform(prev) ? centerOf(prev) : WORLD_WIDTH / 2;
    const aim = prevCenter + this.dir * 190;
    const centers: number[] = [];
    for (let c = EDGE + width / 2; c <= WORLD_WIDTH - EDGE - width / 2; c += 20) centers.push(c);
    centers.sort((a, b) => Math.abs(a - aim) - Math.abs(b - aim));
    const most = jumpRise(normal) * normal.riseSafety;
    // The normal gaps' band first (the store and breather floors land here too).
    const rises: number[] = [];
    const band = all.length ? this.normalBand(all, all.length + 1) : null;
    if (band) for (let h = band[0]; h <= band[1]; h += 5) rises.push(Math.round(h - prevTop));
    for (let rise = this.rules.backbone.rise[0]; rise <= most; rise += 10) rises.push(rise);
    for (const rise of rises) {
      for (const c of centers) {
        const p = this.make('standard', c, width, prevTop + rise);
        const overlaps = p.left < prevSpan[1] && p.right > prevSpan[0];
        if (overlaps && (rise < this.rules.backbone.stackedMinRise || (isPlatform(prev) && prev.store))) continue;
        if (acceptable(all, prev, p, normal) && this.clearOfTrunks(all, p)) {
          this.dir = c > prevCenter ? -1 : 1;
          return p;
        }
      }
    }
    // Still nothing: a floor a normal jump makes, even if a recent hop's arc could catch it
    // (a floor skipped by luck beats one out of reach; found in testing after a gate).
    for (let rise = this.rules.backbone.rise[0]; rise <= most; rise += 10) {
      for (const c of centers) {
        const p = this.make('standard', c, width, prevTop + rise);
        const overlaps = p.left < prevSpan[1] && p.right > prevSpan[0];
        if (overlaps && (rise < this.rules.backbone.stackedMinRise || (isPlatform(prev) && prev.store))) continue;
        if (canHop(prev, p, normal).ok && this.clearOfTrunks(all, p)) {
          this.dir = c > prevCenter ? -1 : 1;
          return p;
        }
      }
    }
    const p = this.make('standard', this.clampCenter(prevCenter, width), width, prevTop + this.rules.backbone.stackedMinRise);
    p.h += clearanceLift(all, p, normal);
    return p;
  }
}

// Whether a jump from `from` toward a trunk on its side (owner, 2026-10-28) gets the pet
// onto its face: taking off from the near end (the body half over the edge) and running
// at `runSpeed`, by the time its body reaches the face (the distance spread by
// `reachSafety`) its feet are high enough that its head is 40 px past the trunk's bottom
// (the rise eased by `riseSafety`), and still below its top. The jump model as for hops
// (`jumpEfficiency` scales the arc); a stronger take-off stands for the help.
export function reachesTrunk(from: Surface, wall: ClimbWall, p: ReachParams): boolean {
  const near = wall.faceDir > 0 ? from.left : from.right;
  const across = Math.abs(near - wall.faceX) - p.bodyWidth / 2;
  const t = Math.max(0, across) / p.reachSafety / p.runSpeed;
  const feet = (p.jumpVelocity * t - (p.gravity * t * t) / 2) * p.jumpEfficiency;
  if (t > (2 * p.jumpVelocity) / p.gravity) return false;
  return feet * p.riseSafety + p.bodyHeight >= wall.bottomH - from.h + 40 && feet <= wall.topH - from.h - 20;
}

// The overlap of two height bands, or null.
function overlap(a: readonly [number, number], b: readonly [number, number]): [number, number] | null {
  const lo = Math.max(a[0], b[0]);
  const hi = Math.min(a[1], b[1]);
  return lo <= hi ? [lo, hi] : null;
}

// A platform's highest walkable point along its path (a vertical mover's peak).
function topOf(p: ClimbPlatform | Surface): number {
  return isPlatform(p) && p.mover?.axis === 'y' ? p.h + Math.max(0, p.mover.range) : p.h;
}

// The sideways space a platform takes, including a sideways mover's sweep.
function spanOf(p: ClimbPlatform | Surface): [number, number] {
  const dx = isPlatform(p) && p.mover?.axis === 'x' ? p.mover.range : 0;
  return [p.left + Math.min(0, dx), p.right + Math.max(0, dx)];
}
