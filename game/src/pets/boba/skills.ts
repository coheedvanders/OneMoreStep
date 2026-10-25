import { EFFECT_DEPTH } from '../../config/effectsConfig';
import type { CarrotArt } from '../../../../shared/src/content/schema';
import type { SignatureSkill } from '../skills';
import { CarrotPerch, loadCarrotArt, prepareCarrotArt } from './carrot';

// Boba's carrot (owner, 2026-10-25; replaces her Nitro Pounce; GAME_DESIGN §3): in midair
// a carrot appears under her feet that she can stand on for 2 s, time to line up the next
// jump. It doesn't touch her motion: rising, she comes back down onto it. Standing on it
// counts for nothing (no floor, combo, charge) and doesn't make the skill ready again;
// that is the run's and Pet's (pets/skills.ts, Perch). Its look: a small puff as it pops.
let art: CarrotArt | null = null;

export const carrot: SignatureSkill = {
  id: 'carrot',
  load(scene, pet) {
    if (pet.skillArt) loadCarrotArt(scene, pet.skillArt);
  },
  prepare(scene, pet) {
    art = pet.skillArt && prepareCarrotArt(scene, pet.skillArt) ? pet.skillArt : null;
  },
  fire(pet) {
    if (!art) return;
    const b = pet.body;
    pet.addPerch(new CarrotPerch(pet.scene, art, pet.collider, b.center.x, b.bottom, pet.facing));
  },
  effect({ fx, x, feetY }) {
    if (!fx.has('landing')) return;
    const puff = fx.playOnce('landing', x, feetY + 4, { depth: EFFECT_DEPTH.dust });
    puff.setScale(puff.scaleX * 0.6);
  },
};
