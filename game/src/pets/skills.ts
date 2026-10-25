import type Phaser from 'phaser';
import type { PetContent, PetSkill } from '../../../shared/src/content/schema';
import type { EffectPlayer } from '../effects/EffectPlayer';

// Signature skills (owner, 2026-10-23; one module per pet since 2026-10-25, so each
// pet's own code stays in its folder: pets/<id>/skills.ts). A skill is its physics (what
// it does to the pet's body, through the narrow SkillPet view) and its look (the effect
// played where it fired). The rules around it (once per air time, mana, the button) are
// shared and stay in Pet and ClimbScene.

// A temporary surface a skill puts in the world for the pet to stand on (Boba's carrot).
// It is not a floor: standing on one counts for nothing (no floor, combo, charge or trap)
// and doesn't make the skill ready again; the pet keeps it in its own list and the run
// asks `Pet.perched`.
export interface Perch {
  // Whether the pet's body is resting on it now.
  holds(body: Phaser.Physics.Arcade.Body): boolean;
  // Run time passing (it pauses with the run); false once it is gone (and destroyed).
  update(dtMs: number): boolean;
}

// What a skill may do to the pet.
export interface SkillPet {
  readonly scene: Phaser.Scene;
  readonly body: Phaser.Physics.Arcade.Body;
  // The pet's physics object, for colliders with what a skill adds.
  readonly collider: Phaser.GameObjects.Zone;
  readonly facing: 1 | -1;
  // Turn to face a direction.
  face(dir: 1 | -1): void;
  // Hold off air steering this long (a sideways push carries for a moment).
  lockSteering(ms: number): void;
  // Put a surface it can stand on into the world (see Perch).
  addPerch(perch: Perch): void;
}

// Where and how a skill's effect plays.
export interface SkillEffectAt {
  scene: Phaser.Scene;
  fx: EffectPlayer;
  x: number;
  feetY: number;
  facing: 1 | -1;
}

export interface SignatureSkill {
  id: PetSkill;
  // Art the skill needs, from the pet's pet.json: queued in the scene's preload, made
  // ready when the pet is created.
  load?(scene: Phaser.Scene, pet: PetContent): void;
  prepare?(scene: Phaser.Scene, pet: PetContent): void;
  // The skill itself, airborne (the caller checks it may fire). `move`: the held direction.
  fire(pet: SkillPet, move: -1 | 0 | 1): void;
  effect(at: SkillEffectAt): void;
}
