// Custom climb drafts on this device (owner, 2026-11-13: up to 3): a world, a name, public or
// private, the stage table (floors and treats per stage) and the seed of its current layout.
// The layout itself is made again from these (custom/makeClimb.ts), so a draft stays small.
// Saved like the other stores: one namespaced key, a versioned JSON value, validated on read;
// missing, invalid or blocked storage means no drafts and never crashes. No game imports, so it
// can be unit-tested (tests/customClimbs.test.ts).

import type { Climb } from '../../../shared/src/levels/climb.ts';

export const CLIMB_DRAFTS_KEY = 'one-more-step:climb-drafts';
const VERSION = 1;
export const MAX_DRAFTS = 3;
// Per stage: the API takes 500 floors in all; treats can't outnumber floors by much.
const MAX_STAGE_FLOORS = 500;
const MAX_STAGE_TREATS = 500;

export type ClimbVisibility = 'public' | 'private';

export interface ClimbDraft {
  id: string;
  world: string;
  name: string;
  visibility: ClimbVisibility;
  floors: number[];
  treats: number[];
  seed: number;
  // Stretches regenerated with their own seeds, in order (REGENERATE FLOORS), so the same draft
  // always makes the same layout.
  regenerated: { from: number; to: number; seed: number }[];
  updatedAt: number;
  // Which of the maker's guided steps the player has done that the layout can't show.
  // `cleared`: the layout (custom/editClimb.ts layoutKey) reached the top in TRY IT; creating
  // needs it to match the layout as it is now.
  done?: { size?: boolean; who?: boolean; cleared?: string };
  // The layout as changed by hand in the builder; without it the layout is made from the seed.
  edited?: Climb;
  // Its card's colours in the lists (#rrggbb; missing or '' is the usual look).
  cardColor?: string;
  overlayColor?: string;
  textColor?: string;
  borderColor?: string;
}

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStorage(): KeyValueStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

const isCount = (n: unknown, max: number): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= max;

function isDraft(value: unknown): value is ClimbDraft {
  if (typeof value !== 'object' || value === null) return false;
  const d = value as Record<string, unknown>;
  return (
    typeof d.id === 'string' && d.id.length > 0 &&
    typeof d.world === 'string' && d.world.length > 0 &&
    typeof d.name === 'string' && d.name.length <= 40 &&
    (d.visibility === 'public' || d.visibility === 'private') &&
    Array.isArray(d.floors) && d.floors.every((n) => isCount(n, MAX_STAGE_FLOORS)) &&
    Array.isArray(d.treats) && d.treats.every((n) => isCount(n, MAX_STAGE_TREATS)) &&
    d.floors.length === d.treats.length &&
    typeof d.seed === 'number' && Number.isInteger(d.seed) &&
    Array.isArray(d.regenerated) && d.regenerated.every((r) => typeof r === 'object' && r !== null && isCount((r as { from: unknown }).from, MAX_STAGE_FLOORS) && isCount((r as { to: unknown }).to, MAX_STAGE_FLOORS) && Number.isInteger((r as { seed: unknown }).seed)) &&
    typeof d.updatedAt === 'number' && Number.isFinite(d.updatedAt)
  );
}

export function parseDrafts(raw: string | null): ClimbDraft[] | null {
  if (raw === null) return null;
  try {
    const value = JSON.parse(raw) as { v?: unknown; drafts?: unknown } | null;
    if (value?.v !== VERSION || !Array.isArray(value.drafts)) return null;
    return value.drafts.filter(isDraft).slice(0, MAX_DRAFTS);
  } catch {
    return null;
  }
}

export class ClimbDrafts {
  // Used only while storage doesn't work.
  private session: ClimbDraft[] = [];
  private readonly storage: KeyValueStorage | null;

  constructor(storage: KeyValueStorage | null = defaultStorage()) {
    this.storage = storage;
  }

  // Newest first.
  list(): ClimbDraft[] {
    let drafts = this.session;
    try {
      if (this.storage) drafts = parseDrafts(this.storage.getItem(CLIMB_DRAFTS_KEY)) ?? this.session;
    } catch {
      // Blocked: the session's copy.
    }
    return [...drafts].sort((a, b) => b.updatedAt - a.updatedAt);
  }

  get(id: string): ClimbDraft | null {
    return this.list().find((d) => d.id === id) ?? null;
  }

  canAdd(): boolean {
    return this.list().length < MAX_DRAFTS;
  }

  // Saves a draft, replacing one with its id. False for a new draft when there are already 3.
  save(draft: ClimbDraft): boolean {
    if (!isDraft(draft)) return false;
    const others = this.list().filter((d) => d.id !== draft.id);
    if (others.length >= MAX_DRAFTS) return false;
    this.write([draft, ...others]);
    return true;
  }

  // A test-play from the bottom reached the top of this layout.
  markCleared(id: string, layout: string): void {
    const draft = this.get(id);
    if (draft) this.save({ ...draft, done: { ...draft.done, cleared: layout } });
  }

  remove(id: string): void {
    this.write(this.list().filter((d) => d.id !== id));
  }

  private write(drafts: ClimbDraft[]): void {
    this.session = drafts;
    try {
      this.storage?.setItem(CLIMB_DRAFTS_KEY, JSON.stringify({ v: VERSION, drafts }));
    } catch {
      // The session's copy still holds them.
    }
  }
}
