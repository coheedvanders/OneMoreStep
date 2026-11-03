import { adsEnabled } from '../ads/ads';
import { ADS } from '../config/adConfig';
import { OPENING } from '../config/openingConfig';
import { RUN } from '../config/runConfig';
import { MENU_SETTINGS, setSetting, setting, type SettingId } from '../state/settingsStore';
import { el, OnlinePanel } from './OnlinePanel';
import { StoryReader } from './StoryReader';

// The menu on world selection (owner, 2026-11-03; GAME_DESIGN §10.6): Tips and About, then the
// switches, the same ones the pause menu uses. Tips links to the Adventure Dex, shown like the
// atlas's story. Look and wording TEMPORARY (OPENING.worldSelect.menu, RUN.copy.tipList).

const CSS = `
.online-panel .menu-page { display: flex; flex-direction: column; gap: 10px; padding: 8px 4px; }
.online-panel .menu-page hr { width: 100%; border: 0; border-top: 3px solid #e3d3b6; margin: 6px 0; }
.online-panel .menu-switch { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 44px; font-weight: 700; color: #3f2a1a; }
.online-panel .menu-switch button { min-width: 92px; }
.online-panel .menu-switch button.off { background: #9a9a8c; }
.online-panel .menu-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.online-panel .menu-link { background: none; color: #3f7a5a; padding: 10px 4px; text-decoration: underline; font-weight: 700; }
.online-panel .menu-back { background: #e3d3b6; color: #3f2a1a; }
.online-panel .menu-tip { padding: 10px 2px; border-bottom: 2px solid #f0e4cc; color: #3f2a1a; line-height: 1.35; }
.online-panel .menu-text { color: #3f2a1a; line-height: 1.45; margin: 0; }
.online-panel .menu-heading { color: #3f7a5a; font-size: 22px; font-weight: 800; margin: 4px 0 0; }
.online-panel .menu-subheading { color: #3f2a1a; font-weight: 800; margin: 8px 0 0; }
.online-panel .menu-page .menu-memorial { text-align: left; line-height: 1.35; padding: 4px 0 12px; }
`;

export class GameMenuPanel {
  private readonly panel: OnlinePanel;
  private readonly onSound: (on: boolean) => void;

  constructor(handlers: { onSound: (on: boolean) => void; onClosed: () => void }) {
    this.onSound = handlers.onSound;
    if (!document.getElementById('game-menu-style')) {
      const style = el('style');
      style.id = 'game-menu-style';
      style.textContent = CSS;
      document.head.append(style);
    }
    this.panel = new OnlinePanel(OPENING.worldSelect.menu.title, '', handlers.onClosed);
    // World selection's banner stays up below the panel (GAME_DESIGN §13b).
    if (adsEnabled) this.panel.leaveRoomBelow(ADS.bannerRoomPx);
    this.showMenu();
  }

  close(): void {
    this.panel.close();
  }

  private page(...children: HTMLElement[]): void {
    const page = el('div', 'menu-page');
    page.append(...children);
    this.panel.body.replaceChildren(page);
    this.panel.body.scrollTop = 0;
  }

  private button(text: string, onPress: () => void, className = ''): HTMLButtonElement {
    const button = el('button', className, text);
    button.addEventListener('click', onPress);
    return button;
  }

  private showMenu(): void {
    const copy = OPENING.worldSelect.menu;
    this.page(this.button(copy.tips, () => this.showTips()), this.button(copy.about, () => this.showAbout()), el('hr'), ...MENU_SETTINGS.map((id) => this.switchRow(id)));
  }

  private switchRow(id: SettingId): HTMLElement {
    const copy = RUN.copy.menu;
    const row = el('div', 'menu-switch');
    const hands = id === 'leftHanded';
    const toggle = el('button');
    const draw = () => {
      const on = setting(id);
      toggle.textContent = hands ? (on ? copy.hands.left : copy.hands.right) : on ? copy.on : copy.off;
      // Controls reads LEFT or RIGHT, both fine, so it keeps the "on" colour.
      toggle.className = on || hands ? '' : 'off';
    };
    toggle.addEventListener('click', () => {
      setSetting(id, !setting(id));
      if (id === 'sound') this.onSound(setting('sound'));
      draw();
    });
    draw();
    row.append(el('span', '', copy.switches[id]), toggle);
    return row;
  }

  private showTips(): void {
    const copy = OPENING.worldSelect.menu;
    const top = el('div', 'menu-top');
    const dex = this.button(copy.dex, () => new StoryReader(copy.dexUrl, copy.dexTitle, () => undefined), 'menu-link');
    top.append(this.button(copy.back, () => this.showMenu(), 'menu-back'), dex);
    this.page(top, ...RUN.copy.tipList.map((tip) => el('div', 'menu-tip', tip)));
  }

  private showAbout(): void {
    const copy = OPENING.worldSelect.menu;
    const top = el('div', 'menu-top');
    top.append(this.button(copy.back, () => this.showMenu(), 'menu-back'));
    const about = copy.aboutPage;
    const { memorial } = about;
    const link = this.button(memorial.text, () => new StoryReader(memorial.url, memorial.title, () => undefined), 'menu-link menu-memorial');
    this.page(top, el('h2', 'menu-heading', about.title), ...about.text.map((text) => el('p', 'menu-text', text)), el('h3', 'menu-subheading', about.dedicationTitle), el('p', 'menu-text', about.dedication), link);
  }
}
