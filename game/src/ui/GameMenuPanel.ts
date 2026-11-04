import { adsEnabled } from '../ads/ads';
import { ADS } from '../config/adConfig';
import { OPENING } from '../config/openingConfig';
import updateNotes from '../../content/update-notes.md?raw';
import { parseUpdateNotes } from '../content/updateNotes';
import { RUN } from '../config/runConfig';
import { MENU_SETTINGS, setSetting, setting, type SettingId } from '../state/settingsStore';
import { el, OnlinePanel } from './OnlinePanel';
import { StoryReader } from './StoryReader';

// The menu on world selection (owner, 2026-11-03; GAME_DESIGN §10.6): Tips, About, Update Notes
// (game/content/update-notes.md) and Issues / Suggestions (only a button so far), then the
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
.online-panel .menu-note { border-bottom: 2px solid #f0e4cc; color: #3f2a1a; }
.online-panel .menu-note summary { padding: 12px 2px; color: #3f7a5a; font-weight: 800; cursor: pointer; }
.online-panel .menu-note ul { margin: 0 0 12px; padding-left: 22px; }
.online-panel .menu-note li { line-height: 1.4; margin-bottom: 6px; }
.online-panel .menu-note p { margin: 0 2px 10px; line-height: 1.4; }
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
    this.page(this.button(copy.tips, () => this.showTips()), this.button(copy.about, () => this.showAbout()), this.button(copy.updateNotes, () => this.showUpdateNotes()), el('button', '', copy.issues), el('hr'), ...MENU_SETTINGS.map((id) => this.switchRow(id)));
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
    this.page(top, el('h2', 'menu-heading', about.title), ...about.text.map((text) => el('p', 'menu-text', text)), el('h3', 'menu-subheading', about.dedicationTitle), el('p', 'menu-text', about.dedication));
  }

  // Every note, newest first: the newest open, the older ones a tap away.
  private showUpdateNotes(): void {
    const copy = OPENING.worldSelect.menu;
    const top = el('div', 'menu-top');
    top.append(this.button(copy.back, () => this.showMenu(), 'menu-back'));
    const notes = parseUpdateNotes(updateNotes).map((note, i) => {
      const box = el('details', 'menu-note');
      box.open = i === 0;
      box.append(el('summary', '', note.title));
      let list: HTMLElement | null = null;
      for (const line of note.lines) {
        if (!line.bullet) {
          list = null;
          box.append(el('p', '', line.text));
          continue;
        }
        if (!list) box.append((list = el('ul')));
        list.append(el('li', '', line.text));
      }
      return box;
    });
    this.page(top, el('h2', 'menu-heading', copy.updateNotes), ...notes);
  }
}
