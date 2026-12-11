import { adsEnabled } from '../ads/ads';
import { ADS } from '../config/adConfig';
import { ONLINE } from '../config/apiConfig';
import { OPENING } from '../config/openingConfig';
import updateNotes from '../../content/update-notes.md?raw';
import { parseUpdateNotes } from '../content/updateNotes';
import { canSendIssue, issueFailureText, issueLength } from '../online/issueForm';
import { onlineEnabled, sendIssue } from '../online/online';
import { allows, privacyOptionsShown } from '../state/limitedPlay';
import { RUN } from '../config/runConfig';
import { RATING } from '../config/ratingConfig';
import { ratingEnabled, shareEnabled, shareGame } from '../rating/rating';
import { HOME } from '../config/homeConfig';
import { TREATS } from '../config/treatConfig';
import { shareRewardDue } from '../state/shareStore';
import { GAME } from '../content/content';
import { loadBestPlatform } from '../state/bestPlatformStore';
import { getSelectedWorld } from '../state/worldSelectionStore';
import { resetTipsSeen } from '../state/tipsStore';
import { resetTours, setGuideSeen } from '../state/homeStore';
import { MENU_SETTINGS, setSetting, setting, type SettingId } from '../state/settingsStore';
import { el, failureText, OnlinePanel } from './OnlinePanel';
import { StoryReader } from './StoryReader';

// The home screen's menu (owner, 2026-11-03; GAME_DESIGN §10.6), as large picture tiles since
// 2026-12-11: Share, My profile, Leaderboard, How to play (the tips, "Show tips again" and the
// Adventure Dex), Settings (the switches the pause menu uses too) and More (Rate, Ideas and
// issues, About, What's new, Privacy). Share, My profile, Rate, Ideas and issues and Privacy
// carry an hourglass and open only after being held, so a young child doesn't open them by
// accident. Share needs the app (or the dev server), Rate the app, and My profile, Leaderboard
// and Ideas and issues a build with an API. Icons drawn in SVG. Look and wording TEMPORARY
// (OPENING.worldSelect.menu, HOME, RUN.copy.tipList).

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
.online-panel .menu-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; padding: 4px; }
.online-panel button.menu-tile { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; height: 128px; padding: 8px; background: #fff; color: #3f2a1a; border: 4px solid #e3d3b6; border-radius: 22px; font-size: 17px; overflow: hidden; touch-action: pan-y; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
.online-panel .menu-tile svg { position: relative; width: 52px; height: 52px; }
.online-panel .menu-tile span { position: relative; }
.online-panel .menu-tile .menu-fill { position: absolute; left: 0; bottom: 0; width: 100%; height: 0; background: #bfe6c9; }
.online-panel .menu-tile.holding .menu-fill { height: 100%; transition: height linear; }
.online-panel .menu-tile .menu-lock { position: absolute; top: 6px; right: 8px; width: 20px; height: 20px; }
.online-panel .menu-tile .menu-tag { position: absolute; top: 6px; left: 6px; padding: 0 8px; background: #e8684a; color: #fff; border-radius: 12px; font-size: 14px; }
.online-panel .menu-hint { min-height: 24px; margin: 6px 0 0; text-align: center; color: #7a6a55; }
`;

// 48 × 48 drawings in the menu's colours.
const ICONS = {
  share: '<g stroke="#3f7a5a" stroke-width="4" fill="#3f7a5a"><path d="M13 24L35 12M13 24l22 12"/><circle cx="13" cy="24" r="6"/><circle cx="35" cy="12" r="6"/><circle cx="35" cy="36" r="6"/></g>',
  profile: '<g fill="#3f7a5a"><circle cx="24" cy="15" r="9"/><path d="M7 43c0-11 8-16 17-16s17 5 17 16z"/></g>',
  boards: '<g fill="#e0a92e"><path d="M13 6h22v12a11 11 0 0 1-22 0z"/><rect x="21" y="28" width="6" height="9"/><rect x="13" y="37" width="22" height="6" rx="2"/></g><path d="M13 10H6v3a8 8 0 0 0 8 8M35 10h7v3a8 8 0 0 1-8 8" fill="none" stroke="#e0a92e" stroke-width="4"/>',
  tips: '<path d="M24 4a14 14 0 0 0-8 25c2 2 2 4 2 6h12c0-2 0-4 2-6a14 14 0 0 0-8-25z" fill="#f6c945"/><rect x="18" y="37" width="12" height="7" rx="3" fill="#3f7a5a"/>',
  settings: '<g fill="none" stroke="#3f7a5a"><circle cx="24" cy="24" r="11" stroke-width="8"/><path d="M24 3v9M24 36v9M3 24h9M36 24h9M9 9l6 6M33 33l6 6M39 9l-6 6M15 33l-6 6" stroke-width="6"/></g>',
  more: '<g fill="#3f7a5a"><circle cx="9" cy="24" r="6"/><circle cx="24" cy="24" r="6"/><circle cx="39" cy="24" r="6"/></g>',
  rate: '<path d="M24 4l6 13 14 2-10 10 3 15-13-7-13 7 3-15L4 19l14-2z" fill="#e0a92e"/>',
  issues: '<rect x="5" y="11" width="38" height="27" rx="4" fill="#3f7a5a"/><path d="M7 14l17 13 17-13" fill="none" stroke="#fff" stroke-width="4"/>',
  about: '<circle cx="24" cy="24" r="20" fill="#3f7a5a"/><path d="M24 22v13M24 13v3" stroke="#fff" stroke-width="6" stroke-linecap="round"/>',
  news: '<rect x="9" y="5" width="30" height="38" rx="4" fill="#3f7a5a"/><path d="M16 15h16M16 24h16M16 33h10" stroke="#fff" stroke-width="4"/>',
  adChoices: '<g fill="none" stroke="#3f7a5a" stroke-width="5" stroke-linecap="round"><path d="M8 14h32M8 24h32M8 34h32"/></g><g fill="#e0a92e" stroke="#fff" stroke-width="3"><circle cx="16" cy="14" r="5"/><circle cx="32" cy="24" r="5"/><circle cx="20" cy="34" r="5"/></g>',
  privacy: '<path d="M24 4l17 6v12c0 11-8 19-17 22C15 41 7 33 7 22V10z" fill="#3f7a5a"/><path d="M16 24l6 6 11-12" fill="none" stroke="#fff" stroke-width="5"/>',
  lock: '<g fill="#e0a92e"><rect x="9" y="4" width="30" height="7" rx="3"/><rect x="9" y="37" width="30" height="7" rx="3"/><path d="M12 11h24L24 24zM12 37h24L24 24z"/></g>',
} as const;

interface Tile {
  icon: keyof typeof ICONS;
  label: string;
  open: () => void;
  locked?: boolean;
  // Opened as the finger lifts after the hold: a browser only lets a link open from a release.
  onRelease?: boolean;
  tag?: string;
}

function svg(icon: keyof typeof ICONS, className = ''): SVGElement {
  const node = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  node.setAttribute('viewBox', '0 0 48 48');
  if (className) node.setAttribute('class', className);
  node.innerHTML = ICONS[icon];
  return node;
}

export class GameMenuPanel {
  private readonly panel: OnlinePanel;
  private readonly onSound: (on: boolean) => void;
  // The typed message stays while the menu is open, and across a send that fails.
  private issueDraft = '';
  private sendingIssue = false;
  // Redraws the form if it's still on screen when a send answers.
  private issueAnswered: ((text: string, bad: boolean) => void) | null = null;

  private readonly onProfile: () => void;
  private readonly onBoards: () => void;
  private readonly onAdChoices: () => void;

  constructor(handlers: { onSound: (on: boolean) => void; onTyping: (typing: boolean) => void; onClosed: () => void; onProfile: () => void; onBoards: () => void; onAdChoices: () => void }) {
    this.onSound = handlers.onSound;
    this.onProfile = handlers.onProfile;
    this.onBoards = handlers.onBoards;
    this.onAdChoices = handlers.onAdChoices;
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
    const online = onlineEnabled();
    // Another panel replaces the menu: closed first, so only one is up.
    const instead = (open: () => void) => () => {
      this.close();
      open();
    };
    this.grid(
      ...(shareEnabled && allows('treatReward') ? [{ icon: 'share', label: copy.share, locked: true, tag: shareRewardDue(new Date()) ? `+${TREATS.shareReward}` : '', open: () => void this.share() } as const] : []),
      ...(online ? [{ icon: 'profile', label: copy.profile, locked: true, open: instead(this.onProfile) } as const, { icon: 'boards', label: copy.boards, open: instead(this.onBoards) } as const] : []),
      { icon: 'tips', label: copy.tips, open: () => this.showTips() },
      { icon: 'settings', label: copy.settings, open: () => this.showSettings() },
      { icon: 'more', label: copy.more, open: () => this.showMore() },
    );
  }

  private closeThen(open: () => void): void {
    this.close();
    open();
  }

  private showMore(): void {
    const copy = OPENING.worldSelect.menu;
    this.grid(
      ...(ratingEnabled ? [{ icon: 'rate', label: copy.rate, locked: true, onRelease: true, open: () => this.openOutside(RATING.storeUrl) } as const] : []),
      ...(onlineEnabled() ? [{ icon: 'issues', label: copy.issues, locked: true, open: () => this.showIssues() } as const] : []),
      { icon: 'about', label: copy.about, open: () => this.showAbout() },
      { icon: 'news', label: copy.updateNotes, open: () => this.showUpdateNotes() },
      { icon: 'privacy', label: copy.privacy, locked: true, onRelease: true, open: () => this.openOutside(ONLINE.privacyUrl) },
      // Only where Google says consent applies; the same form takes the player to the full or the limited game.
      ...(privacyOptionsShown() ? [{ icon: 'adChoices', label: copy.adChoices, open: () => this.closeThen(this.onAdChoices) } as const] : []),
    );
    this.panel.body.firstElementChild?.prepend(this.backRow(() => this.showMenu()));
  }

  private showSettings(): void {
    this.page(this.backRow(() => this.showMenu()), el('h2', 'menu-heading', OPENING.worldSelect.menu.settings), ...MENU_SETTINGS.map((id) => this.switchRow(id)));
  }

  private backRow(onBack: () => void, ...beside: HTMLElement[]): HTMLElement {
    const top = el('div', 'menu-top');
    top.append(this.button(OPENING.worldSelect.menu.back, onBack, 'menu-back'), ...beside);
    return top;
  }

  private grid(...tiles: Tile[]): void {
    const page = el('div', 'menu-page');
    const grid = el('div', 'menu-grid');
    const hint = el('p', 'menu-hint');
    grid.append(...tiles.map((tile) => this.tile(tile, () => (hint.textContent = HOME.holdHint))));
    page.append(grid, hint);
    this.panel.body.replaceChildren(page);
    this.panel.body.scrollTop = 0;
  }

  // A locked tile fills while it is held; lifting early only says how.
  private tile({ icon, label, open, locked, onRelease, tag }: Tile, onShort: () => void): HTMLButtonElement {
    const button = el('button', 'menu-tile');
    const fill = el('span', 'menu-fill');
    button.append(fill, svg(icon), el('span', '', label));
    if (tag) button.append(el('span', 'menu-tag', tag));
    if (!locked) {
      button.addEventListener('click', open);
      return button;
    }
    button.append(svg('lock', 'menu-lock'));
    let timer: number | null = null;
    let held = false;
    const stop = () => {
      if (timer !== null) window.clearTimeout(timer);
      timer = null;
      held = false;
      button.classList.remove('holding');
    };
    button.addEventListener('pointerdown', () => {
      stop();
      fill.style.transitionDuration = `${HOME.holdMs}ms`;
      button.classList.add('holding');
      timer = window.setTimeout(() => {
        timer = null;
        if (!button.isConnected) return;
        if (onRelease) held = true;
        else {
          stop();
          open();
        }
      }, HOME.holdMs);
    });
    button.addEventListener('pointerup', () => {
      const opening = held;
      const early = timer !== null;
      stop();
      if (opening) open();
      else if (early) onShort();
    });
    for (const type of ['pointerleave', 'pointercancel']) button.addEventListener(type, stop);
    button.addEventListener('contextmenu', (event) => event.preventDefault());
    return button;
  }

  private async share(): Promise<void> {
    await shareGame(loadBestPlatform(getSelectedWorld(), GAME.startWorld));
    // The reward's tag goes once it is taken.
    if (!this.panel.isClosed && this.panel.body.querySelector('.menu-tag')) this.showMenu();
  }

  // Opens outside the game, like the terms.
  private openOutside(url: string): void {
    window.open(url, '_blank', 'noopener');
  }

  // Clears the seen tutorial tips; the button then says so and rests until the menu reopens.
  private tipsAgainButton(): HTMLButtonElement {
    const copy = OPENING.worldSelect.menu;
    const button = this.button(copy.showTipsAgain, () => {
      resetTipsSeen();
      setGuideSeen(false);
      resetTours();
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
    top.append(this.button(copy.back, () => this.showMenu(), 'menu-back'));
    // The Dex is a web page: not in the limited play mode (owner, 2026-12-12).
    if (allows('webPages')) top.append(this.button(copy.dex, () => new StoryReader(copy.dexUrl, copy.dexTitle, () => undefined), 'menu-link'));
    this.page(top, this.tipsAgainButton(), ...RUN.copy.tipList.map((tip) => el('div', 'menu-tip', tip)));
  }

  private showAbout(): void {
    const copy = OPENING.worldSelect.menu;
    const top = el('div', 'menu-top');
    top.append(this.button(copy.back, () => this.showMore(), 'menu-back'));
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
      this.showMore();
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
    top.append(this.button(copy.back, () => this.showMore(), 'menu-back'));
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
