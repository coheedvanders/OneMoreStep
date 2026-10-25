import { NITRO_POUNCE } from '../../config/abilityConfig';
import { EFFECT_DEPTH } from '../../config/effectsConfig';
import type { SignatureSkill } from '../skills';

// Boba's Nitro Pounce (GAME_DESIGN §3): a burst up and toward the held direction (or the
// way Boba is moving). The push carries briefly before steering resumes. Its look: the
// running plume (an existing effect).
export const nitroPounce: SignatureSkill = {
  id: 'nitroPounce',
  fire(pet, move) {
    const body = pet.body;
    const vx = body.velocity.x;
    const dir = move !== 0 ? move : Math.abs(vx) > 20 ? (Math.sign(vx) as 1 | -1) : 0;
    const side = dir === 0 ? vx : dir * Math.max(Math.sign(vx) === dir ? Math.abs(vx) : 0, NITRO_POUNCE.sideSpeed);
    body.setVelocity(side, -NITRO_POUNCE.upSpeed);
    if (dir !== 0) {
      pet.face(dir);
      pet.lockSteering(NITRO_POUNCE.lockMs);
    }
  },
  effect({ fx, x, feetY, facing }) {
    if (fx.has('running')) fx.playOnce('running', x, feetY, { depth: EFFECT_DEPTH.dust, flipX: facing < 0 });
  },
};
