import { adsEnabled } from '../ads/ads';
import { ADS } from '../config/adConfig';
import { ONLINE } from '../config/apiConfig';
import { OPENING } from '../config/openingConfig';
import updateNotes from '../../content/update-notes.md?raw';
import { parseUpdateNotes } from '../content/updateNotes';
import { canSendIssue, issueFailureText, issueLength } from '../online/issueForm';
import { onlineEnabled, sendIssue } from '../online/online';
import { RUN } from '../config/runConfig';
import { RATING } from '../config/ratingConfig';
import { ratingEnabled, shareGame } from '../rating/rating';
import { GAME } from '../content/content';
import { loadBestPlatform } from '../state/bestPlatformStore';
import { getSelectedWorld } from '../state/worldSelectionStore';
import { resetTipsSeen } from '../state/tipsStore';
import { MENU_SETTINGS, setSetting, setting, type SettingId } from '../state/settingsStore';
import { el, failureText, OnlinePanel } from './OnlinePanel';
import { StoryReader } from './StoryReader';

// The menu on world selection (owner, 2026-11-03; GAME_DESIGN §10.6): Tips, Show tips again
// (the tutorial tips show again; owner, 2026-11-12), About, Update Notes
// (game/content/update-notes.md), Issues / Suggestions (a private message to the owner, with a
// build that has an API), Rate (the Play Store page) and Share (the share sheet with the
// best floor), both only in the app (owner, 2026-11-12), and
// the privacy policy, then the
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
.online-panel a.menu-link-button { display: block; box-sizing: border-box; min-height: 44px; padding: 10px 16px; background: #3f7a5a; color: #fff; border-radius: 16px; text-align: center; text-decoration: none; }
.online-panel .menu-issue { box-sizing: border-box; width: 100%; min-height: 170px; resize: vertical; font: inherit; font-weight: 600; color: inherit; background: #fff; border: 3px solid #e3d3b6; border-radius: 12px; padding: 8px 10px; user-select: text; -webkit-user-select: text; touch-action: auto; }
.online-panel .menu-issue-line { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.online-panel .menu-issue-status { min-height: 21px; margin: 0; font-weight: 700; color: #3f7a5a; }
.online-panel .menu-note { border-bottom: 2px solid #f0e4cc; color: #3f2a1a; }
.online-panel .menu-note summary { padding: 12px 2px; color: #3f7a5a; font-weight: 800; cursor: pointer; }
.online-panel .menu-note ul { margin: 0 0 12px; padding-left: 22px; }
.online-panel .menu-note li { line-height: 1.4; margin-bottom: 6px; }
.online-panel .menu-note p { margin: 0 2px 10px; line-height: 1.4; }
`;

export class GameMenuPanel {
  private readonly panel: OnlinePanel;
  private readonly onSound: (on: boolean) => void;
  // The typed message stays while the menu is open, and across a send that fails.
  private issueDraft = '';
  private sendingIssue = false;
  // Redraws the form if it's still on screen when a send answers.
  private issueAnswered: ((text: string, bad: boolean) => void) | null = null;

  constructor(handlers: { onSound: (on: boolean) => void; onTyping: (typing: boolean) => void; onClosed: () => void }) {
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
    // A text field up means the keyboard is, with the banner right above it.
    const isField = (event: Event) => event.target instanceof HTMLTextAreaElement;
    // The banner's room goes too, and the box and SEND stay in what's left above the keyboard.
    const keepFieldInView = () => {
      const field = this.panel.body.querySelector('textarea');
      if (field) this.panel.body.scrollTop += field.getBoundingClientRect().top - this.panel.body.getBoundingClientRect().top - 8;
    };
    this.panel.body.addEventListener('focusin', (event) => {
      if (!isField(event)) return;
      handlers.onTyping(true);
      if (adsEnabled) this.panel.leaveRoomBelow(0);
      window.addEventListener('resize', keepFieldInView);
      keepFieldInView();
    });
    this.panel.body.addEventListener('focusout', (event) => {
      if (!isField(event)) return;
      handlers.onTyping(false);
      if (adsEnabled) this.panel.leaveRoomBelow(ADS.bannerRoomPx);
      window.removeEventListener('resize', keepFieldInView);
    });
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
    this.page(this.button(copy.tips, () => this.showTips()), this.tipsAgainButton(), this.button(copy.about, () => this.showAbout()), this.button(copy.updateNotes, () => this.showUpdateNotes()), ...(onlineEnabled() ? [this.button(copy.issues, () => this.showIssues())] : []), ...(ratingEnabled ? [this.outsideLink(copy.rate, RATING.storeUrl, 'menu-link-button'), this.button(copy.share, () => shareGame(loadBestPlatform(getSelectedWorld(), GAME.startWorld)))] : []), this.privacyLink('menu-link-button'), el('hr'), ...MENU_SETTINGS.map((id) => this.switchRow(id)));
  }

  // Clears the seen tutorial tips; the button then says so and rests until the menu reopens.
  private tipsAgainButton(): HTMLButtonElement {
    const copy = OPENING.worldSelect.menu;
    const button = this.button(copy.showTipsAgain, () => {
      resetTipsSeen();
      button.textContent = copy.tipsWillShow;
      button.disabled = true;
    });
    return button;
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

  // Opens outside the game, like the terms.
  private privacyLink(className: string): HTMLElement {
    return this.outsideLink(OPENING.worldSelect.menu.privacy, ONLINE.privacyUrl, className);
  }

  private outsideLink(text: string, url: string, className: string): HTMLElement {
    const link = el('a', className, text);
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener';
    return link;
  }

  private showIssues(): void {
    const menu = OPENING.worldSelect.menu;
    const copy = ONLINE.copy.issues;
    const max = ONLINE.issueMaxChars;
    const top = el('div', 'menu-top');
    const leave = () => {
      this.issueAnswered = null;
      this.showMenu();
    };
    top.append(this.button(menu.back, leave, 'menu-back'), this.privacyLink('menu-link'));
    const input = el('textarea', 'menu-issue');
    input.placeholder = copy.placeholder;
    input.value = this.issueDraft;
    const count = el('span', 'small');
    const status = el('p', 'menu-issue-status');
    const send = el('button', '', copy.send);
    const say = (text: string, bad = false) => {
      status.textContent = text;
      status.classList.toggle('bad', bad);
    };
    const refresh = () => {
      const length = issueLength(input.value);
      count.textContent = `${length}/${max}`;
      count.classList.toggle('bad', length > max);
      send.disabled = !canSendIssue(input.value, this.sendingIssue, max);
    };
    input.addEventListener('input', () => {
      this.issueDraft = input.value;
      say('');
      refresh();
    });
    this.issueAnswered = (text, bad) => {
      input.value = this.issueDraft;
      say(text, bad);
      refresh();
    };
    send.addEventListener('click', () => {
      if (!canSendIssue(input.value, this.sendingIssue, max)) return;
      this.sendingIssue = true;
      say(copy.sending);
      refresh();
      const sentText = input.value;
      void sendIssue(sentText.trim()).then((result) => {
        this.sendingIssue = false;
        if (result.ok && this.issueDraft === sentText) this.issueDraft = '';
        const message = result.ok ? copy.thanks : issueFailureText(result.failure, copy) ?? failureText(result.failure);
        this.issueAnswered?.(message, !result.ok);
      });
    });
    const line = el('div', 'menu-issue-line');
    line.append(count, send);
    if (this.sendingIssue) say(copy.sending);
    refresh();
    this.page(top, el('h2', 'menu-heading', menu.issues), el('p', 'menu-text', copy.intro), el('p', 'menu-text', copy.note), input, line, status, el('p', 'menu-text', copy.help));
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
