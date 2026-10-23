// Visual sub-stages (owner, 2026-10-24; high-floor progression, phase A): inside the
// world's big tiers, the look changes about every 100 floors. Each stage tints the
// platforms and the backgrounds (world.json `stages`); neighbouring stages blend over
// the last `blendFloors` floors before the next one starts, so a change is gradual.
// Past the last listed stage, the stages from `repeatFrom` on repeat, so the endless
// Peak keeps changing. Presentation only: tints never touch physics or collision.
// Pure, no Phaser, so it can be unit-tested (tests/stages.test.ts).

export interface WorldStage {
  from: number; // first floor of the stage
  platform: string; // tint for the platform art, #rrggbb
  background: string; // tint for the background art, #rrggbb
}

export interface WorldStages {
  blendFloors: number;
  repeatFrom: number; // the stages starting at or after this floor repeat after the last
  list: WorldStage[];
}

export interface StageTints {
  platform: number; // 0xrrggbb
  background: number;
}

const WHITE: StageTints = { platform: 0xffffff, background: 0xffffff };

// The floor `n` mapped into the listed stages: unchanged up to one stage-length past
// the last stage, then looped through the repeating stages.
export function stageFloor(n: number, stages: WorldStages): number {
  const list = stages.list;
  if (list.length < 2) return n;
  const last = list[list.length - 1];
  const step = last.from - list[list.length - 2].from;
  const loopStart = list.find((s) => s.from >= stages.repeatFrom)?.from ?? last.from;
  const period = last.from + step - loopStart;
  if (n < last.from + step || period <= 0) return n;
  return loopStart + ((n - loopStart) % period);
}

// Index of the stage floor `n` (already mapped) is in.
export function stageIndex(n: number, stages: WorldStages): number {
  const list = stages.list;
  let i = 0;
  while (i + 1 < list.length && n >= list[i + 1].from) i++;
  return i;
}

// The tints at floor `n`, blended toward the next stage over its last blendFloors floors.
export function stageTints(n: number, stages: WorldStages | undefined): StageTints {
  if (!stages || stages.list.length === 0) return WHITE;
  const list = stages.list;
  const m = stageFloor(n, stages);
  const i = stageIndex(m, stages);
  const here = list[i];
  // The stage after this one (the first repeating one after the last).
  const next = i + 1 < list.length ? list[i + 1] : list.find((s) => s.from >= stages.repeatFrom);
  const nextFrom = i + 1 < list.length ? list[i + 1].from : here.from + (list.length > 1 ? here.from - list[list.length - 2].from : Infinity);
  const blend = next && stages.blendFloors > 0 ? clamp01((m - (nextFrom - stages.blendFloors)) / stages.blendFloors) : 0;
  return {
    platform: mix(hex(here.platform), next ? hex(next.platform) : hex(here.platform), blend),
    background: mix(hex(here.background), next ? hex(next.background) : hex(here.background), blend),
  };
}

export function hex(color: string): number {
  return parseInt(color.replace('#', ''), 16);
}

// Blend two 0xrrggbb colours channel by channel; t from 0 (a) to 1 (b).
export function mix(a: number, b: number, t: number): number {
  const ch = (shift: number) => Math.round(((a >> shift) & 0xff) * (1 - t) + ((b >> shift) & 0xff) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

// Multiply two 0xrrggbb tints channel by channel (a tint on top of a stage's tint).
export function multiply(a: number, b: number): number {
  const ch = (shift: number) => Math.round((((a >> shift) & 0xff) * ((b >> shift) & 0xff)) / 255);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
