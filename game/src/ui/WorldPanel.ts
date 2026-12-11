import { HOME } from '../config/homeConfig';
import { OPENING } from '../config/openingConfig';
import { assetUrl } from '../content/content';
import type { WorldAccess } from '../../../shared/src/content/worldOrder';
import { el, OnlinePanel } from './OnlinePanel';

// Every world as a large picture card (owner, 2026-12-11; GAME_DESIGN §10.3), opened from the
// world's name on the home screen. A locked world says what opens it; "Coming soon" comes last.

const CSS = `
.online-panel .world-card { display: flex; flex-direction: column; align-items: center; justify-content: flex-end; width: 100%; min-height: 150px; margin-bottom: 12px; padding: 10px; border: 5px solid #fff; border-radius: 22px; background: #8b948e center / cover; color: #fff6e6; font-size: 22px; text-shadow: 0 0 4px #10261b, 0 2px 3px #10261b; }
.online-panel .world-card.on { border-color: #ffd35c; box-shadow: 0 0 0 4px #ffd35c; }
.online-panel .world-card.shut { filter: grayscale(1); justify-content: center; }
.online-panel .world-card small { font-size: 15px; }
`;

export class WorldPanel {
  private readonly panel: OnlinePanel;

  constructor(worlds: WorldAccess[], selected: string, best: Record<string, number>, onPick: (id: string) => void, onClosed: () => void) {
    if (!document.getElementById('world-panel-style')) {
      const style = el('style', '', CSS);
      style.id = 'world-panel-style';
      document.head.append(style);
    }
    const copy = OPENING.worldSelect;
    this.panel = new OnlinePanel(HOME.copy.worlds, '', onClosed);
    const cards = worlds.map(({ world, unlocked, needs }) => {
      const card = el('button', `world-card${world.id === selected ? ' on' : ''}${unlocked ? '' : ' shut'}`);
      card.style.backgroundImage = `url("${assetUrl(world.tiers[0].background)}")`;
      const floor = best[world.id];
      const note = !unlocked ? copy.locked.replace('{platform}', String(needs!.platform)).replace('{world}', needs!.after.name) : floor ? `${copy.bestFloor}  ${floor}` : copy.noBest;
      card.append(el('span', '', world.name), el('small', '', note));
      card.addEventListener('click', () => {
        if (!unlocked) return;
        onPick(world.id);
        this.panel.close();
      });
      return card;
    });
    const soon = el('button', 'world-card shut');
    soon.append(el('span', '', copy.comingSoon), el('small', '', copy.comingSoonNote));
    this.panel.body.replaceChildren(...cards, soon);
  }

  close(): void {
    this.panel.close();
  }
}
