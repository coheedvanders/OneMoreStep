import { WIND } from '../../config/abilityConfig';
import { WIND_FX } from '../../config/effectsConfig';
import type { PetUltimateDef } from '../ultimate';
import { WindFx } from './windFx';

// Choco's ultimate, the wind (owner, 2026-10-25; fast play's dash, Choco's own now): for
// 5 s he is a gust of wind, and every tap carries him straight onto a platform 1–4 floors
// up (a combo landing, impact and rewards included), at most one dash every
// WIND.minIntervalMs (owner, 2026-10-27: balanced with Boba's rocket). Its look: windFx.ts.
export const windDash: PetUltimateDef = {
  id: 'wind',
  create(host) {
    const fx = new WindFx(host.scene);
    let active = false;
    // When the next dash may come, and a tap waiting for it.
    let nextAt = 0;
    let queued = false;
    const dash = (now: number) => {
      queued = false;
      const target = host.skipTarget();
      if (!target) return;
      nextAt = now + WIND.minIntervalMs;
      const b = host.pet.body;
      const from = { x: b.center.x, y: b.center.y };
      host.dashOnto(target);
      fx.dash(now, from, { x: b.center.x, y: b.center.y });
    };
    return {
      start() {
        active = true;
        nextAt = 0;
        queued = false;
        host.setFastFollow(true);
        host.pet.setWindForm(WIND_FX.pet);
      },
      tap() {
        const now = host.scene.time.now;
        if (now >= nextAt) dash(now);
        else queued = true;
      },
      end() {
        active = false;
        queued = false;
        host.setFastFollow(false);
        host.pet.setWindForm(null);
      },
      update(now) {
        if (active && queued && now >= nextAt) dash(now);
        const b = host.pet.body;
        fx.update(now, b.center.x, b.center.y, active);
      },
    };
  },
};
