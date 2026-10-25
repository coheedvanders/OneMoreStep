import type Phaser from 'phaser';
import type { PetContent, PetUltimate } from '../../../shared/src/content/schema';
import type { Pet } from '../entities/Pet';
import type { UltimatePhase } from '../state/ultimate';

// Ultimates (owner, 2026-10-25; it was fast play, the same for every pet): each pet's
// own, in its folder (pets/<id>/ultimate.ts). The meter that charges it, its 5 s, the
// exhaustion after and the button are shared (state/ultimate.ts, ClimbScene); a pet's
// ultimate is what a tap does during those 5 s and how it looks.

// A platform a dash or a boost aims at (world coordinates: its walkable span and top).
export interface SkipTarget {
  n: number;
  left: number;
  right: number;
  top: number;
}

// What an ultimate may use from the run.
export interface UltimateHost {
  readonly scene: Phaser.Scene;
  readonly pet: Pet;
  readonly content: PetContent;
  // A platform 1–4 floors above the one the pet stands on or is flying over, picked at
  // random (ULTIMATE.skipWeights; a smaller skip when that one isn't built yet). null:
  // nothing above yet.
  skipTarget(): SkipTarget | null;
  // Carry the pet straight onto it, standing: a combo landing that gained those floors.
  dashOnto(target: SkipTarget): void;
  // The camera catches up quickly while the pet moves fast.
  setFastFollow(on: boolean): void;
}

// One run's ultimate (made when the run starts, destroyed with the scene).
export interface UltimateRun {
  start(): void;
  // A tap of the ultimate button (or JUMP) while it runs.
  tap(): void;
  // Its 5 s are over (the pet is exhausted now).
  end(): void;
  // Each frame while the run plays.
  update(now: number, deltaMs: number, phase: UltimatePhase): void;
}

export interface PetUltimateDef {
  id: PetUltimate;
  // Art it needs, from the pet's pet.json, queued in the scene's preload.
  load?(scene: Phaser.Scene, pet: PetContent): void;
  create(host: UltimateHost): UltimateRun;
}
