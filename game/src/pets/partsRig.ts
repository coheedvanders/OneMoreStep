import type { PartPoint, PetParts } from '../../../shared/src/content/schema';

// The movement of a pet drawn from parts (owner, 2027-01-02): for each animation state,
// where every part of the art goes. Visual only, and engine-free so tests can run it;
// petParts.ts draws it. The measurements come from the pet's parts.json.
// TEMPORARY: the amounts and timings are tuning values, not approved one by one.

export interface Placed {
  at: PartPoint; // where the part's joint is now, reference px
  joint: PartPoint; // the joint in the standing art
  angle: number; // degrees, clockwise on screen
  sy?: number; // stretched along itself, from its joint
}
export type Rig = Record<string, Placed>;

const TAU = Math.PI * 2;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => clamp(v) * clamp(v) * (3 - 2 * clamp(v));
const bump = (v: number) => (v > 0 && v < 1 ? Math.sin(Math.PI * v) : 0);

function turn(p: PartPoint, around: PartPoint, to: PartPoint, degrees: number): PartPoint {
  const a = (degrees * Math.PI) / 180;
  const dx = p.x - around.x;
  const dy = p.y - around.y;
  return { x: to.x + dx * Math.cos(a) - dy * Math.sin(a), y: to.y + dx * Math.sin(a) + dy * Math.cos(a) };
}

// ---------------------------------------------------------------- side view (the run)
const LEGS = ['fn', 'ff', 'hn', 'hf'] as const; // front/hind, near/far
type Leg = (typeof LEGS)[number];

// One side-view pose. Angles are degrees clockwise, moves are reference px.
export interface Pose {
  tilt: number; // body, around its middle
  spin: number; // the whole dog, around its middle
  lift: number; // up
  head: number;
  ear: number; // positive swings the ear back and up
  tail: number;
  wall: number; // 0..1: how much the front paws are held against the wall
  grounded: number; // 0..1: how much the paws are settled on the ground
  happy: number; // 0..1: mouth open, tongue out (from half way)
  reach: number; // how much longer the front legs are, to prop the chest when sitting
  stretch: number; // the whole dog: above 0 taller and narrower, below 0 squashed
  legs: Record<Leg, { a: number; x: number; y: number }>; // y is up
}

function pose(p: Partial<Omit<Pose, 'legs'>>, front = { a: 0, x: 0, y: 0 }, hind = { a: 0, x: 0, y: 0 }): Pose {
  return {
    tilt: 0, spin: 0, lift: 0, head: 0, ear: 0, tail: 0, wall: 0, grounded: 0, happy: 0, reach: 1, stretch: 0, ...p,
    legs: { fn: { ...front }, ff: { ...front, a: front.a * 0.75 }, hn: { ...hind }, hf: { ...hind, a: hind.a * 0.75 } },
  };
}

// A bunny's run: both hind paws push off together, both front paws reach for the landing.
function hop(t: number): Pose {
  const w = TAU * t;
  const air = Math.sin(w / 2) ** 2;
  const swing = Math.cos(w);
  const p = pose(
    {
      tilt: -11 * Math.sin(w),
      head: 7 * Math.sin(w - 0.5),
      ear: 14 + 26 * Math.sin(w - 1.4),
      tail: 14 * Math.sin(2 * w),
      lift: 150 * air,
      stretch: 0.09 * air - 0.05 * (1 - air),
      grounded: 1,
    },
    { a: -34 * swing, x: 38 * swing, y: 55 * air },
    { a: 30 * swing, x: -26 * swing, y: 40 * air },
  );
  p.legs.ff = { ...p.legs.fn };
  p.legs.hf = { ...p.legs.hn };
  return p;
}

// The run, at any moment t (0..1).
function run(t: number): Pose {
  const w = TAU * t;
  const hop = Math.sin(w) ** 2;
  const later = 2 * w;
  const p = pose({
    tilt: 1.1 * Math.sin(later + 0.6),
    head: -2.5 * Math.sin(later - 1.9),
    ear: 12 + 10 * Math.sin(later - 2.5),
    tail: -9 * Math.sin(later - 1.3),
    lift: 92 * hop,
    grounded: 1,
  });
  for (const leg of LEGS) {
    const front = leg[0] === 'f';
    const phase = w + (front === (leg[1] === 'n') ? 0 : Math.PI);
    const reach = front ? 1 : 0.6; // short hind legs tear if swung wide
    const swing = Math.sin(phase);
    p.legs[leg] = {
      a: -0.85 * reach * 40 * swing + (front ? -8 : 8) * hop,
      x: 34 * reach * swing,
      y: 60 * Math.max(0, Math.cos(phase)) + 30 * hop,
    };
  }
  return p;
}

// The sit: TEMPORARY, set by eye.
const SIT = { after: 5, time: 0.35, tilt: -24, sink: 35, head: 20, tail: 22, reach: 1.24, frontX: 0, frontY: 62, hindA: -62, hindX: 60, hindY: 82 };

// The squash as the paws meet the ground, `s` seconds after landing; added to stretch.
export const landing = (s: number) => -0.22 * bump(s / 0.2) + 0.08 * bump((s - 0.18) / 0.18);

// Standing: breathing and wagging, with an excited rear-end bounce now and then.
function stand(s: number): Pose {
  const breath = Math.sin((TAU * s) / 1.6);
  const beat = (s % 3.2) - 2.2;
  const k = bump(beat / 0.5);
  return pose(
    {
      tilt: 0.5 * breath + 9 * k,
      head: 1.4 * Math.sin((TAU * s) / 1.6 - 0.7) - 5 * k,
      ear: 1.8 * breath + 22 * bump((beat - 0.08) / 0.55),
      tail: Math.sin(TAU * s * 2.6) * (6 + 14 * bump((beat + 0.5) / 1.5)),
      grounded: 1,
    },
    { a: -(0.5 * breath + 9 * k), x: 0, y: 0 },
    { a: 14 * k, x: 10 * k, y: 75 * k },
  );
}

// Sitting, `s` seconds after it began to: tongue out, tail sweeping the ground, a head
// tilt every few seconds.
function sit(s: number, changes?: Record<string, number>): Pose {
  const to = { ...SIT, ...changes };
  const u = smooth(s / to.time);
  const pant = Math.sin(TAU * s * 2.8) * u;
  const ask = smooth(((s % 4) - 2.4) / 0.25) - smooth(((s % 4) - 3.4) / 0.25);
  return pose(
    {
      tilt: to.tilt * u + 0.5 * pant,
      lift: -to.sink * u,
      head: to.head * u + 1.6 * pant + 7 * ask,
      ear: 2.5 * pant + 5 * ask,
      tail: to.tail * u + Math.sin(TAU * s * 2.4) * 13,
      grounded: 1 - u,
      happy: u,
      reach: 1 + (to.reach - 1) * u,
    },
    { a: -to.tilt * u, x: to.frontX * u, y: -to.frontY * u },
    { a: to.hindA * u, x: to.hindX * u, y: to.hindY * u },
  );
}

// `s` is seconds since this animation started.
const STATES: Record<string, (s: number) => Pose> = {
  walk: (s) => run((s / (16 / 36)) % 1),

  // Standing; sidePose sits it down when it is left alone for a while.
  idle: (s) => stand(s),

  // Take-off: a long stretched leap, hind legs kicking out behind, ears whipping back.
  rise: (s) => {
    const u = smooth(s / 0.12);
    const flap = Math.sin(TAU * s * 7);
    return pose(
      {
        stretch: 0.2 * bump(s / 0.3) + 0.05 * u,
        tilt: -32 + 12 * smooth(s / 0.4),
        head: 8 - 14 * u,
        ear: 10 + 42 * u + 12 * flap,
        tail: 6 + 26 * Math.sin(TAU * s * 8),
        happy: 1,
      },
      { a: -18 - 58 * u, x: 10 + 30 * u, y: 55 * u },
      { a: 66 * u - 30 * smooth((s - 0.22) / 0.2), x: -30 * u, y: 20 * u },
    );
  },

  // Weightless: a little roll and bob, paws paddling, ears floating wide.
  apex: (s) => {
    const paddle = Math.sin(TAU * s * 5);
    const p = pose(
      {
        stretch: 0.035 * Math.sin(TAU * s * 2.5),
        tilt: -8 + 7 * Math.sin(TAU * s * 2),
        lift: 45 * bump(s / 0.4),
        head: -6 + 9 * Math.sin(TAU * s * 2 - 1),
        ear: 46 + 15 * Math.sin(TAU * s * 5 - 1),
        tail: 30 * Math.sin(TAU * s * 7),
        happy: 1,
      },
      { a: -52 + 22 * paddle, x: 20, y: 40 + 18 * paddle },
      { a: 38 - 22 * paddle, x: -15, y: 38 - 18 * paddle },
    );
    p.legs.ff = { a: -52 - 22 * paddle, x: 20, y: 40 - 18 * paddle };
    p.legs.hf = { a: 38 + 22 * paddle, x: -15, y: 38 + 18 * paddle };
    return p;
  },

  // Diving for the ground: paws spread to meet it, ears and tail streaming up.
  fall: (s) => {
    const u = smooth(s / 0.18);
    const flutter = Math.sin(TAU * s * 9);
    return pose(
      {
        stretch: 0.09 * u,
        tilt: 16 * u - 6,
        head: -12 * u,
        ear: 58 + 17 * flutter,
        tail: -34 + 16 * Math.sin(TAU * s * 11),
        happy: 1,
      },
      { a: -52 * u + 4 * flutter, x: 44 * u, y: 10 },
      { a: 44 * u - 4 * flutter, x: -30 * u, y: 40 },
    );
  },

  // Nose up, all four paws to the wall.
  grab: (s) => {
    const u = smooth(s / 0.14);
    return pose(
      { spin: -78 * u, wall: u, head: 38 * u, ear: 66 * u, tail: 22 * u, tilt: -4 * u },
      { a: -34, x: 30, y: 10 },
      { a: -26, x: 20, y: 10 },
    );
  },

  wallJump: (s) => {
    const u = smooth(s / 0.17);
    return pose(
      { spin: -26 * (1 - u), tilt: -10, ear: 40, tail: -12 },
      { a: -44, x: 25, y: 15 },
      { a: 52 - 24 * u, x: -30, y: 10 },
    );
  },

  // Crouch, leap, land, then stand with a happy wag.
  celebrate: (s) => {
    const crouch = bump(s / 0.22);
    const leap = bump((s - 0.18) / 0.5);
    const after = smooth((s - 0.68) / 0.3);
    return pose(
      {
        tilt: 5 * crouch - 20 * leap,
        lift: 330 * leap,
        head: 9 * crouch - 6 * leap - 6 * after,
        ear: 85 * leap + 14 * bump((s - 0.62) / 0.4),
        tail: Math.sin(TAU * s * 3) * (6 + 14 * after),
        grounded: 1,
      },
      { a: -26 * crouch - 52 * leap, x: 0, y: 45 * leap },
      { a: 26 * crouch + 44 * leap, x: -20 * leap, y: 20 * leap },
    );
  },
};

// The pose of animation `state`, `s` seconds after it started, for a pet built like `side`.
export function sidePose(state: string, s: number, side?: Pick<PetParts['side'], 'gait' | 'sit'>): Pose {
  if (state === 'walk' && side?.gait === 'hop') return hop((s / 0.44) % 1);
  if (state === 'idle' && s >= SIT.after) return mix(stand(s), sit(s - SIT.after, side?.sit), smooth((s - SIT.after) / SIT.time));
  return (STATES[state] ?? STATES.idle)(s);
}

// Part way (u, 0..1) from one pose to another, so animations flow into each other.
export function mix(a: Pose, b: Pose, u: number): Pose {
  const m = (x: number, y: number) => x + (y - x) * u;
  let from = a.spin; // turn the short way
  while (from - b.spin > 180) from -= 360;
  while (b.spin - from > 180) from += 360;
  const out = pose({});
  for (const k of ['tilt', 'lift', 'head', 'ear', 'tail', 'wall', 'grounded', 'happy', 'reach', 'stretch'] as const) out[k] = m(a[k], b[k]);
  out.spin = m(from, b.spin);
  for (const leg of LEGS) {
    out.legs[leg] = { a: m(a.legs[leg].a, b.legs[leg].a), x: m(a.legs[leg].x, b.legs[leg].x), y: m(a.legs[leg].y, b.legs[leg].y) };
  }
  return out;
}


// Where every part goes for a pose. `bodyHalf` is half the physics body's width in
// reference pixels: on a wall the front paws are held against that edge.
export function sideRig(p: Pose, side: PetParts['side'], bodyHalf: number): Rig {
  const { joints: JOINT, soles: SOLES, pivot: SIDE, farLeg: FAR, standingHeight: STAND } = side;
  const onBody = (joint: PartPoint, angle: number, move: PartPoint = { x: 0, y: 0 }): Placed => {
    const at = turn(joint, JOINT.body, JOINT.body, p.tilt);
    return { at: { x: at.x + move.x, y: at.y + move.y }, joint, angle: p.tilt + angle };
  };
  const head = onBody(JOINT.head, p.head);
  const soles: PartPoint[] = [];
  const leg = (name: Leg): Placed => {
    const end = name[0] === 'f' ? 'front' : 'hind';
    const offset = name[1] === 'f' ? FAR : { x: 0, y: 0 };
    const joint = { x: JOINT[end].x + offset.x, y: JOINT[end].y + offset.y };
    const { a, x, y } = p.legs[name];
    const placed = onBody(joint, a, { x, y: -y });
    if (end === 'front') placed.sy = p.reach;
    for (const sole of SOLES[end]) soles.push(turn({ x: sole.x + offset.x, y: sole.y + offset.y }, joint, placed.at, placed.angle));
    return placed;
  };
  const rig: Rig = {
    leg_front_far: leg('ff'),
    leg_hind_far: leg('hf'),
    tail: onBody(JOINT.tail, p.tail),
    body: onBody(JOINT.body, 0),
    leg_front: leg('fn'),
    leg_hind: leg('hn'),
    [p.happy > 0.5 ? 'head_happy' : 'head']: head,
    ear: { at: turn(JOINT.ear, head.joint, head.at, head.angle), joint: JOINT.ear, angle: head.angle + p.ear * (side.earSwing ?? 1) },
  };
  if (JOINT.earFar) rig.ear_far = { at: turn(JOINT.earFar, head.joint, head.at, head.angle), joint: JOINT.earFar, angle: head.angle + p.ear * 0.75 * (side.earSwing ?? 1) };
  // On the ground the paws never sink; in the air the body stays where the art would be.
  const lowest = Math.max(...soles.map((s) => s.y));
  const dy = p.grounded * (SIDE.y - lowest) - p.lift;
  const middle = { x: SIDE.x, y: SIDE.y - STAND / 2 };
  const moved = (at: PartPoint) => ({ x: at.x, y: at.y + dy });
  const spun = (at: PartPoint) => {
    const now = turn(moved(at), middle, middle, p.spin);
    return { x: now.x, y: now.y };
  };
  let dx = 0;
  if (p.wall > 0) {
    const edge = Math.max(...soles.map((s) => spun(s).x));
    dx = p.wall * (SIDE.x + bodyHalf - edge);
  }
  for (const part of Object.values(rig)) {
    const at = spun(part!.at);
    part!.at = { x: at.x + dx, y: at.y };
    part!.angle += p.spin;
  }
  return rig;
}

// ---------------------------------------------------------------- front view (the menus)
// A 6 s loop: breathe and blink, a curious head tilt, crouch and two hops, then a happy
// wiggle with smiling eyes. `sx`/`sy` squash and stretch the whole dog from its feet.
const LOOP = 6;
// A swing that dies away after a jolt at time 0: the ears settling.
const settle = (t: number) => (t > 0 ? Math.exp(-4.5 * t) * Math.sin(15 * t) : 0);

export function frontRig(s: number, front: NonNullable<PetParts['front']>): { rig: Rig; sx: number; sy: number } {
  const FJOINT = { ...front.joints, far: front.joints.earFar };
  const earSwing = front.earSwing ?? 1;
  const own = front.headMove ?? 1; // how far the head moves apart from the body
  const t = s % LOOP;
  const breath = Math.sin((TAU * s) / 1.5);
  // Curious: tip the head one way, hold, then come back.
  const ask = smooth((t - 1.2) / 0.28) - smooth((t - 2.35) / 0.3);
  const crouch = bump((t - 2.75) / 0.42);
  const hop = bump((t - 3.12) / 0.5);
  const hop2 = bump((t - 3.78) / 0.36);
  const land = bump((t - 3.6) / 0.2) + 0.6 * bump((t - 4.13) / 0.2);
  const happy = smooth((t - 4.3) / 0.25) - smooth((t - 5.6) / 0.35);
  const wiggle = Math.sin(TAU * t * 2.6) * happy;
  const lift = 170 * hop + 75 * hop2;
  const squash = 0.075 * crouch + 0.09 * land;
  const stretch = 0.06 * bump((t - 3.12) / 0.24) + 0.035 * bump((t - 3.78) / 0.18);
  const sy = 1 + 0.012 * breath - squash + stretch;
  const sx = 1 - 0.006 * breath + 0.65 * squash - 0.6 * stretch;

  const onBody = (joint: PartPoint, angle: number, dx = 0, dy = 0): Placed => ({ at: { x: joint.x + dx, y: joint.y - lift + dy }, joint, angle });
  const head = onBody(
    FJOINT.head,
    own * (13 * ask + 5 * settle(t - 1.45) * 0.6 - 4 * hop + 5 * wiggle + 1.2 * Math.sin((TAU * s) / 1.5 - 0.7)),
    own * (8 * ask + 10 * wiggle),
    own * (-7 * breath + 26 * crouch + 20 * land - 10 * happy * Math.abs(Math.sin(TAU * t * 2.6))),
  );
  const onHead = (joint: PartPoint, angle: number): Placed => ({ at: turn(joint, head.joint, head.at, head.angle), joint, angle: head.angle + angle });
  // Ears lag behind the head: they swing on after every change, and fly on the hops.
  const swing = 14 * settle(t - 1.4) - 11 * settle(t - 2.4) + 13 * settle(t - 3.62) + 8 * settle(t - 4.15);
  const fly = 46 * bump((t - 3.2) / 0.58) + 24 * bump((t - 3.84) / 0.42);
  // Eyes: quick blinks, and smiling shut through the wiggle.
  const blink = [0.85, 2.0, 2.18].some((at) => t >= at && t < at + 0.11) || (t >= 4.45 && t < 5.4);
  const wag = Math.sin(TAU * s * (happy > 0.5 ? 5 : 2.2)) * (9 + 7 * ask + 14 * happy);

  return {
    rig: {
      front_tail: onBody(FJOINT.tail, wag - 10 * hop),
      front_body: { at: { x: FJOINT.body.x, y: FJOINT.body.y - lift }, joint: FJOINT.body, angle: own * (-5 * hop - 2.5 * hop2 + 1.6 * wiggle) },
      front_ear_far: onHead(FJOINT.far, earSwing * (-2 * breath - 0.6 * swing - 0.75 * fly - 7 * ask - 6 * wiggle)),
      [blink ? 'front_head_blink' : 'front_head']: head,
      front_ear: onHead(FJOINT.ear, earSwing * (2 * breath + swing + fly - 9 * ask + 7 * Math.sin(TAU * t * 2.6 - 1.1) * happy)),
    },
    sx,
    sy,
  };
}
