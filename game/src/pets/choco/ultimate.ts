import { WIND_FX } from '../../config/effectsConfig';
import type { PetUltimateDef } from '../ultimate';
import { WindFx } from './windFx';

// Choco's ultimate, the wind (owner, 2026-10-25; fast play's dash, Choco's own now): for
// 5 s he is a gust of wind, and every tap carries him straight onto a platform 1–4 floors
// up (a combo landing, impact and rewards included). Its look: windFx.ts.
export const windDash: PetUltimateDef = {
  id: 'wind',
  create(host) {
    const fx = new WindFx(host.scene);
    let active = false;
    return {
      start() {
        active = true;
        host.setFastFollow(true);
        host.pet.setWindForm(WIND_FX.pet);
      },
      tap() {
        const target = host.skipTarget();
        if (!target) return;
        const b = host.pet.body;
        const from = { x: b.center.x, y: b.center.y };
        host.dashOnto(target);
        fx.dash(host.scene.time.now, from, { x: b.center.x, y: b.center.y });
      },
      end() {
        active = false;
        host.setFastFollow(false);
        host.pet.setWindForm(null);
      },
      update(now) {
        const b = host.pet.body;
        fx.update(now, b.center.x, b.center.y, active);
      },
    };
  },
};
