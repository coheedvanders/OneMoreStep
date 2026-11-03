import type { ClimbPlatform } from './climb.ts';

// Where a world's NPCs stand (owner, 2026-11-03; GAME_DESIGN §8), chosen at random for each run as
// the platforms become known, the endless part included. NPCs have no collision and change
// nothing in the climb. Only a plain standard platform takes one. Pure (tests/npcPlacement.test.ts).

export interface NpcPlacementRules {
  first: readonly [number, number]; // the first NPC's platform is drawn from this range, counted from where the run starts
  minGap: number; // platforms between two NPCs, at least
  maxGap: number; // and the most a gap is drawn at (a platform that can't take one moves it up)
  minWidthPx: number; // the narrowest platform an NPC stands on
}

export interface NpcSpot {
  n: number; // the platform's number (1 is the first)
  id: string;
  along: number; // where along the platform's surface, 0 (left end) to 1 (right end)
}

export function takesNpc(p: ClimbPlatform, minWidthPx: number): boolean {
  return p.kind === 'standard' && !p.mover && !p.mushroom && !p.store && p.right - p.left >= minWidthPx;
}

export class NpcPlanner {
  private readonly ids: readonly string[];
  private readonly rules: NpcPlacementRules;
  private readonly random: () => number;
  private bag: string[] = [];
  private nextAt: number;

  // `startAt`: the platform the run starts from.
  constructor(ids: readonly string[], rules: NpcPlacementRules, random: () => number, startAt = 1) {
    this.ids = ids;
    this.rules = rules;
    this.random = random;
    const [from, to] = rules.first;
    this.nextAt = Math.max(startAt, 1) - 1 + from + Math.floor(random() * (to - from + 1));
  }

  // The new spots among `platforms`, which only ever grows. Call whenever it may have.
  extend(platforms: readonly ClimbPlatform[]): NpcSpot[] {
    const spots: NpcSpot[] = [];
    if (this.ids.length === 0) return spots;
    while (this.nextAt <= platforms.length) {
      const p = platforms[this.nextAt - 1];
      if (!takesNpc(p, this.rules.minWidthPx)) {
        this.nextAt++;
        continue;
      }
      spots.push({ n: this.nextAt, id: this.nextId(), along: this.random() < 0.5 ? 0.25 : 0.75 });
      const { minGap, maxGap } = this.rules;
      this.nextAt += minGap + Math.floor(this.random() * (maxGap - minGap + 1));
    }
    return spots;
  }

  // Everyone in turn, in a new order each time round.
  private nextId(): string {
    if (this.bag.length === 0) this.bag = shuffled(this.ids, this.random);
    return this.bag.pop()!;
  }
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// One line at a time, none again until all have been said.
export class LineBag {
  private readonly lines: readonly string[];
  private readonly random: () => number;
  private left: string[] = [];

  constructor(lines: readonly string[], random: () => number) {
    this.lines = lines;
    this.random = random;
  }

  next(): string | null {
    if (this.lines.length === 0) return null;
    if (this.left.length === 0) this.left = shuffled(this.lines, this.random);
    return this.left.pop()!;
  }
}
