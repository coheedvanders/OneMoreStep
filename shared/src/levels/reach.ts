import { isTimeLimited } from './hazards.ts';
import { isPlatform, surfacePositions, WORLD_WIDTH, type Climb, type ClimbPlatform, type ClimbWall, type GateKind } from './climb.ts';

// Jump model and climb checker: can the pet get from each platform to the next with
// the real movement values, and could a hop land somewhere unintended? Used by the
// World Generator (to flag problems, and so auto ranges only keep reachable layouts)
// and by unit tests. Pure: the game passes its physics values in (reachParamsFromConfig).

export interface ReachParams {
  jumpVelocity: number; // px/s
  gravity: number; // px/s²
  runSpeed: number; // px/s
  bodyWidth: number; // px
  bodyHeight: number; // px (a hop's head can hit solid things above it)
  launchVelocity: number; // mushroom launch, px/s
  // Mushroom geometry: cap width as a fraction of the host's surface width, the
  // solid body as a fraction of the cap, and the solid height as a fraction of the
  // host's surface width.
  capOfHost: number;
  bodyOfCap: number;
  mushroomHeightPerHostWidth: number;
  // Trunk geometry, in proportion to a trunk's height: its solid width, and how far
  // its standable top sits below its drawn top.
  trunkCorePerHeight: number;
  trunkTopInsetPerHeight: number;
  // Measured / theoretical peak (frame stepping loses a little): 199 / 208 for a
  // jump, 389 / 433 for a launch.
  jumpEfficiency: number;
  launchEfficiency: number;
  // Safety factors applied to what is "reachable", so generated jumps are
  // comfortable rather than pixel-perfect.
  riseSafety: number;
  reachSafety: number;
}

export interface Surface {
  left: number;
  right: number;
  h: number;
}

export type IssueSeverity = 'error' | 'warning';

export interface ClimbIssue {
  // Platform number the issue is about (the hop's target, or the platform that
  // may be landed on by mistake).
  platform: number;
  severity: IssueSeverity;
  message: string;
}

// Highest the feet rise above the take-off surface.
export function jumpRise(p: ReachParams): number {
  return ((p.jumpVelocity * p.jumpVelocity) / (2 * p.gravity)) * p.jumpEfficiency;
}

export function launchRise(p: ReachParams): number {
  return ((p.launchVelocity * p.launchVelocity) / (2 * p.gravity)) * p.launchEfficiency;
}

// The mushroom's cap width: its own (resized in the World Builder), else its host's share.
export function mushroomWidth(p: ReachParams, host: Surface, mushroom?: { width?: number }): number {
  return mushroom?.width && mushroom.width > 0 ? mushroom.width : (host.right - host.left) * p.capOfHost;
}

export function mushroomHeight(p: ReachParams, host: Surface, mushroom?: { width?: number }): number {
  return (mushroomWidth(p, host, mushroom) * p.mushroomHeightPerHostWidth) / p.capOfHost;
}

// The mushroom's solid top.
export function mushroomCap(p: ReachParams, host: Surface, mushroom: { at: number; width?: number }): Surface & { top: number } {
  const width = host.right - host.left;
  const center = host.left + mushroom.at * width;
  const half = (mushroomWidth(p, host, mushroom) * p.bodyOfCap) / 2;
  const top = host.h + mushroomHeight(p, host, mushroom);
  return { left: center - half, right: center + half, h: top, top };
}

// Time in the air until the feet come back down to `dh` above take-off, for a
// take-off at speed v whose peak is `rise`. NaN if dh is above the peak.
function airTime(v: number, rise: number, dh: number, g: number): number {
  if (dh > rise) return Number.NaN;
  // Scale so the modelled peak matches the measured one.
  const scaled = dh * ((v * v) / (2 * g) / rise);
  return (v + Math.sqrt(Math.max(0, v * v - 2 * g * scaled))) / g;
}

// Range of body-centre x the pet can stand at to land "comfortably" on a surface.
function landingRange(s: Surface, bodyWidth: number): [number, number] {
  const inset = bodyWidth / 4;
  if (s.right - s.left <= inset * 2) return [(s.left + s.right) / 2, (s.left + s.right) / 2];
  return [s.left + inset, s.right - inset];
}

function gapBetween(a: [number, number], b: [number, number]): number {
  if (b[0] > a[1]) return b[0] - a[1];
  if (a[0] > b[1]) return a[0] - b[1];
  return 0;
}

export interface HopResult {
  ok: boolean;
  how?: 'jump' | 'launch';
  reason?: string;
}

// Can the pet get from `from` to `to`? Movers are tried at the start, middle and end
// of their paths; a platform with a mushroom also allows a launch from the cap.
export function canHop(from: ClimbPlatform | Surface, to: ClimbPlatform | Surface, p: ReachParams): HopResult {
  const froms = isPlatform(from) ? surfacePositions(from) : [from];
  const tos = isPlatform(to) ? surfacePositions(to) : [to];
  const mushroom = isPlatform(from) ? from.mushroom : undefined;
  // "too far" if any attempt failed only on distance, else "too high".
  let reason: 'too high' | 'too far' = 'too high';
  for (const a of froms) {
    for (const b of tos) {
      const land = landingRange(b, p.bodyWidth);
      // Jump from anywhere on the surface (the body may hang half off the edge).
      const jump = tryTakeOff(a.h, [a.left, a.right], p.jumpVelocity, jumpRise(p), 0, b, land, p);
      if (jump === 'ok') return { ok: true, how: 'jump' };
      if (jump === 'too far') reason = 'too far';
      if (mushroom) {
        const cap = mushroomCap(p, a, mushroom);
        // A launch goes straight up; it takes a moment to reach full air speed.
        const launch = tryTakeOff(cap.top, [cap.left, cap.right], p.launchVelocity, launchRise(p), 0.15, b, land, p);
        if (launch === 'ok') return { ok: true, how: 'launch' };
        if (launch === 'too far') reason = 'too far';
      }
    }
  }
  return { ok: false, reason };
}

function tryTakeOff(
  takeOffH: number,
  takeOffX: [number, number],
  v: number,
  rise: number,
  accelDelay: number,
  to: Surface,
  land: [number, number],
  p: ReachParams,
): 'ok' | 'too high' | 'too far' {
  const dh = to.h - takeOffH;
  if (dh > rise * p.riseSafety) return 'too high';
  const t = airTime(v, rise, dh, p.gravity);
  const reach = p.runSpeed * Math.max(0, t - accelDelay) * p.reachSafety;
  return gapBetween(takeOffX, land) <= reach ? 'ok' : 'too far';
}

// The starting ground the first platform is reached from.
export const BASE_SURFACE: Surface = { left: 0, right: WORLD_WIDTH, h: 0 };

// Check a whole climb: every platform reachable from the one before it, and no hop
// whose arc passes a platform it could land on instead (one-way platforms catch the
// pet from below; GAME_DESIGN.md §6). Wall sections can't be modelled; an
// unreachable hop next to a trunk is a warning to test by playing, not an error.
// A trunk in the way of a reachable hop is a warning too: trunks are solid, so the
// pet's head or side hits it (found in the 2k mechanics test, 2026-10-22).
// A gate (a platform with `gate`, generated on purpose out of a normal jump's reach) is
// checked with the help it allows, from `gates` (a momentum jump, the skill, a double
// jump with the skill); a wall gate needs the wall bounce, a warning to test by playing.
export function checkClimb(climb: Pick<Climb, 'platforms' | 'walls'>, p: ReachParams, gates: Partial<Record<GateKind, ReachParams>> = {}): ClimbIssue[] {
  const issues: ClimbIssue[] = [];
  const { platforms } = climb;
  const rise = jumpRise(p);
  for (let i = 0; i < platforms.length; i++) {
    const to = platforms[i];
    const from: ClimbPlatform | Surface = i === 0 ? BASE_SURFACE : platforms[i - 1];
    if (to.gate === 'wall') {
      issues.push({ platform: i + 1, severity: 'warning', message: `#${i} → #${i + 1} is a wall-bounce gate: test it by playing` });
      continue;
    }
    if (to.gate) {
      const help = gates[to.gate];
      const gateHop = help ? canHop(from, to, help) : undefined;
      if (!gateHop?.ok) issues.push({ platform: i + 1, severity: 'error', message: `#${i} → #${i + 1} (${to.gate} gate) is ${gateHop?.reason ?? 'not checkable'} even with its help` });
      continue;
    }
    const hop = canHop(from, to, p);
    if (!hop.ok) {
      if (nearWall(climb, from, to)) {
        issues.push({ platform: i + 1, severity: 'warning', message: `#${i} → #${i + 1} needs the wall bounce: test it by playing` });
      } else {
        issues.push({ platform: i + 1, severity: 'error', message: `#${i} → #${i + 1} is ${hop.reason} to reach` });
      }
      continue;
    }
    // A behaviour only on a plain static standard platform (levels/hazards.ts).
    if (to.behavior && !(to.kind === 'standard' && !to.mover && !to.mushroom && !to.store)) {
      issues.push({ platform: i + 1, severity: 'error', message: `#${i + 1} is ${to.behavior} but not a plain standard platform` });
    }
    // The pet must be able to wait on the platform before a fading one for it to come back.
    if (to.behavior === 'fading' && isPlatform(from) && isTimeLimited(from)) {
      issues.push({ platform: i + 1, severity: 'error', message: `#${i} can't be waited on for the fading #${i + 1} to come back` });
    }
    // From a leaf, or a falling or fading platform, the pet can't wait long, so a mover
    // after one must be reachable wherever it is along its path.
    if (isPlatform(from) && isTimeLimited(from) && to.kind === 'mover') {
      const always = surfacePositions(to).every((s) => canHop(from, s, p).ok);
      if (!always) {
        issues.push({ platform: i + 1, severity: 'error', message: `#${i} (${from.behavior ?? 'leaf'}) → #${i + 1} (mover): the pet may have to wait on it for the mover` });
      }
    }
    for (const k of trunkConflicts(climb, i, hop.how ?? 'jump', p, rise)) {
      issues.push({
        platform: i + 1,
        severity: 'warning',
        message: `trunk ${k + 1} is in the way of the hop #${i} → #${i + 1}; the pet may hit it`,
      });
    }
    for (const j of arcConflicts(platforms, i, hop.how ?? 'jump', p, rise)) {
      issues.push({
        platform: j + 1,
        severity: 'warning',
        message: `#${j + 1} sits in the arc of the hop #${i} → #${i + 1}; the pet may land on it`,
      });
    }
  }
  return issues;
}

// Indexes of platforms sitting in the space the hop into platforms[i] passes
// through, below its peak: one-way platforms there would catch the pet early.
export function arcConflicts(
  platforms: readonly ClimbPlatform[],
  i: number,
  how: 'jump' | 'launch',
  p: ReachParams,
  rise = jumpRise(p),
): number[] {
  const arc = hopArc(platforms, i, how, p, rise);
  const hits: number[] = [];
  for (let j = Math.max(0, i - 8); j < Math.min(platforms.length, i + 8); j++) {
    if (j === i || j === i - 1) continue;
    const other = platforms[j];
    // Mushrooms are jump-through too (2026-10-22), so a mushroom's top in the arc can
    // also catch the pet, and launch it.
    const catches = surfacePositions(other).some((c) => {
      if (inArc(arc, c)) return true;
      if (!other.mushroom) return false;
      const cap = mushroomCap(p, c, other.mushroom);
      return inArc(arc, { left: cap.left, right: cap.right, h: cap.top });
    });
    if (catches) hits.push(j);
  }
  return hits;
}

// A trunk's solid body: between its two faces, from its bottom up to its standable top.
export function trunkBox(w: ClimbWall, p: ReachParams): Surface & { bottomH: number } {
  const height = w.topH - w.bottomH;
  const core = p.trunkCorePerHeight * height;
  const back = w.faceX - w.faceDir * core;
  return { left: Math.min(w.faceX, back), right: Math.max(w.faceX, back), h: w.topH - p.trunkTopInsetPerHeight * height, bottomH: w.bottomH };
}

// Indexes of trunks whose solid body overlaps the space the hop into platforms[i]
// sweeps: across from the take-off's centre to the target's (plus half a body), and
// from just above the take-off surface up to where the head is at the peak.
export function trunkConflicts(
  climb: Pick<Climb, 'platforms' | 'walls'>,
  i: number,
  how: 'jump' | 'launch',
  p: ReachParams,
  rise = jumpRise(p),
): number[] {
  const arc = hopArc(climb.platforms, i, how, p, rise);
  // The swept columns without the overshoot margin: drifting past the target's centre
  // into a trunk only brushes it once the pet is over the platform.
  const [c0, c1] = arc.span;
  const hits: number[] = [];
  climb.walls.forEach((w, k) => {
    const t = trunkBox(w, p);
    const overlapsX = t.right > c0 && t.left < c1;
    const overlapsY = t.h > arc.lowH - 4 && t.bottomH < arc.peakH + p.bodyHeight;
    if (overlapsX && overlapsY) hits.push(k);
  });
  return hits;
}

export interface HopArc {
  // x range the pet's body passes through: from the take-off platform's centre
  // (or the mushroom cap's column) to the target's centre, plus half a body and the
  // overshoot margin.
  corridor: [number, number];
  // The same columns without the overshoot margin.
  span: [number, number];
  // Platforms whose tops lie strictly between these heights, inside the corridor,
  // can catch the pet (above the take-off, below the peak).
  lowH: number;
  peakH: number;
}

// Margins found in play: a player releasing the direction over the target still
// drifts about 40 px past its centre while braking, and a top within a few px of the
// measured peak can still be reached (the peak varies by a few px with frame timing;
// a top exactly 4 px above it was landed on in a test-play).
export const ARC_MARGIN = { overshoot: 40, abovePeak: 12 } as const;

// Extend a corridor past the target's centre (on the side away from the take-off).
function withOvershoot(fromX: number, toX: number, half: number): [number, number] {
  return toX < fromX ? [toX - half - ARC_MARGIN.overshoot, fromX + half] : [fromX - half, toX + half + ARC_MARGIN.overshoot];
}

export function hopArc(platforms: readonly ClimbPlatform[], i: number, how: 'jump' | 'launch', p: ReachParams, rise = jumpRise(p)): HopArc {
  const fromPlatform = i === 0 ? undefined : platforms[i - 1];
  const a = fromPlatform ? surfacePositions(fromPlatform)[0] : BASE_SURFACE;
  const b = surfacePositions(platforms[i])[0];
  const half = p.bodyWidth / 2;
  const toCenter = (b.left + b.right) / 2;
  if (how === 'launch' && fromPlatform?.mushroom) {
    const cap = mushroomCap(p, a, fromPlatform.mushroom);
    const capCenter = (cap.left + cap.right) / 2;
    return {
      corridor: withOvershoot(capCenter, toCenter, half),
      span: [Math.min(capCenter, toCenter) - half, Math.max(capCenter, toCenter) + half],
      lowH: a.h + 8,
      peakH: cap.top + launchRise(p),
    };
  }
  const fromCenter = i === 0 ? toCenter : (a.left + a.right) / 2;
  return {
    corridor: withOvershoot(fromCenter, toCenter, half),
    span: [Math.min(fromCenter, toCenter) - half, Math.max(fromCenter, toCenter) + half],
    lowH: a.h + 8,
    peakH: a.h + rise,
  };
}

export function inArc(arc: HopArc, c: Surface): boolean {
  return c.right > arc.corridor[0] && c.left < arc.corridor[1] && c.h > arc.lowH && c.h < arc.peakH + ARC_MARGIN.abovePeak;
}

function nearWall(climb: Pick<Climb, 'walls'>, from: ClimbPlatform | Surface, to: ClimbPlatform | Surface): boolean {
  const lo = Math.min(from.h, to.h) - 50;
  const hi = Math.max(from.h, to.h) + 50;
  return climb.walls.some((w) => w.topH > lo && w.bottomH < hi);
}
