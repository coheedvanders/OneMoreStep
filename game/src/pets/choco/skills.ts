import { PAWQUAKE } from '../../config/abilityConfig';
import { EFFECT_DEPTH } from '../../config/effectsConfig';
import { playPawBurst } from '../../effects/pawBurst';
import type { SignatureSkill } from '../skills';

// Choco's Pawquake (GAME_DESIGN §3): a stomp that propels him straight up, whatever his
// fall speed, without ever slowing a faster rise (e.g. just after a mushroom launch); his
// horizontal speed is left as it is. Its look: the drawn paw-print shockwave.
export const pawquake: SignatureSkill = {
  id: 'pawquake',
  fire(pet) {
    pet.body.setVelocityY(Math.min(pet.body.velocity.y, -PAWQUAKE.upSpeed));
  },
  effect({ scene, x, feetY }) {
    playPawBurst(scene, x, feetY, PAWQUAKE.burst, EFFECT_DEPTH.collide);
  },
};
