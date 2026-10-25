import type Phaser from 'phaser';
import type { PetSkill } from '../../../shared/src/content/schema';
import type { EffectPlayer } from '../effects/EffectPlayer';

// Signature skills (owner, 2026-10-23; one module per pet since 2026-10-25, so each
// pet's own code stays in its folder: pets/<id>/skills.ts). A skill is its physics (what
// it does to the pet's body, through the narrow SkillPet view) and its look (the effect
// played where it fired). The rules around it (once per air time, mana, the button) are
// shared and stay in Pet and ClimbScene.

// What a skill may do to the pet.
export interface SkillPet {
  readonly body: Phaser.Physics.Arcade.Body;
  // Turn to face a direction.
  face(dir: 1 | -1): void;
  // Hold off air steering this long (a sideways push carries for a moment).
  lockSteering(ms: number): void;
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
  // The burst itself, airborne (the caller checks it may fire). `move`: the held direction.
  fire(pet: SkillPet, move: -1 | 0 | 1): void;
  effect(at: SkillEffectAt): void;
}
