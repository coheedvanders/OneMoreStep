import { ONLINE } from '../config/apiConfig';
import { OPENING } from '../config/openingConfig';
import type { ApiFailure } from '../online/apiCall';
import { profilePictureUrl } from './profilePictures';

// The shell of the online panels (owner, 2026-11-02; GAME_DESIGN.md §10.6): a DOM card over
// the screen, like the story reader, because Phaser has no text input or scrolling
// list. A title, CLOSE (or Esc, or a tap on the shade), optional tabs, and a body
// that scrolls. Names and everything else from the API go in as text, never as markup. Look
// TEMPORARY, in the run menu's colours.

const CSS = `
.online-panel { position: fixed; inset: 0; z-index: 50; display: flex; align-items: center; justify-content: center; box-sizing: border-box; padding: env(safe-area-inset-top, 0px) 0 env(safe-area-inset-bottom, 0px);
  background: rgba(29, 58, 43, 0.72); touch-action: auto; }
.online-panel .card { position: relative; box-sizing: border-box; width: min(600px, calc(100vw - 16px)); height: calc(100vh - 32px); height: calc(100dvh - 32px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px)); max-height: 960px;
  display: flex; flex-direction: column; background: #fff6e6; border: 5px solid #3f7a5a; border-radius: 22px; overflow: hidden;
  font: 700 16px/1.3 ${OPENING.text.fontFamily}; color: #3f2a1a; }
.online-panel .head { display: flex; align-items: center; gap: 10px; padding: 10px 10px 10px 16px; border-bottom: 3px solid #e3d3b6; }
.online-panel .title { flex: 1; min-width: 0; font-size: 22px; color: #3f7a5a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.online-panel .sub { display: block; font-size: 14px; color: #7a6a55; overflow: hidden; text-overflow: ellipsis; }
.online-panel button { font: inherit; background: #3f7a5a; color: #fff; border: 0; border-radius: 16px; padding: 10px 16px; min-height: 44px; cursor: pointer; }
.online-panel button.plain { background: #e3d3b6; color: #3f2a1a; }
.online-panel button.danger { background: #b4472f; }
.online-panel .account { display: flex; flex-direction: column; align-items: center; gap: 8px; margin: 28px 4px 16px; }
.online-panel button:disabled { opacity: 0.5; cursor: default; }
.online-panel .tabs { display: flex; gap: 6px; padding: 8px 10px 0; border-bottom: 3px solid #e3d3b6; }
.online-panel .tabs button { flex: 1 1 auto; padding-left: 8px; padding-right: 8px; white-space: nowrap; background: #e3d3b6; color: #3f2a1a; border-radius: 14px 14px 0 0; }
.online-panel .tabs button.on { background: #3f7a5a; color: #fff; }
.online-panel .body { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; touch-action: pan-y; padding: 12px; }
.online-panel .foot { flex: none; padding: 6px 12px; border-top: 3px solid #e3d3b6; }
.online-panel .foot:empty { display: none; }
.online-panel .foot .row { border-bottom: 0; }
.online-panel .foot .line-only { padding: 8px; text-align: center; color: #7a6a55; }
.online-panel .note { padding: 18px 8px; text-align: center; color: #7a6a55; }
.online-panel .note button { display: block; margin: 12px auto 0; }
.online-panel .avatar { flex: none; width: 44px; height: 44px; border-radius: 50%; object-fit: cover; background: #e3d3b6; color: #3f7a5a; display: flex; align-items: center; justify-content: center; font-size: 20px; }
.online-panel .row { display: flex; align-items: center; gap: 10px; padding: 8px; border-bottom: 2px solid #f0e4cc; }
.online-panel .row.mine { background: #fde9ae; border-radius: 12px; }
.online-panel .rank { flex: none; width: 34px; text-align: right; color: #3f7a5a; }
.online-panel .who { flex: 1; min-width: 0; }
.online-panel .name { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.online-panel .name-line { display: flex; align-items: center; gap: 2px; }
.online-panel .name-line .name { min-width: 0; }
.online-panel button.msg { flex: none; position: relative; width: 44px; min-height: 44px; margin: -12px 0; padding: 0; background: none; border-radius: 12px; }
.online-panel button.msg::before { content: ''; position: absolute; left: 11px; top: 13px; width: 22px; height: 15px; background: #e9a82b; border-radius: 7px; }
.online-panel button.msg::after { content: ''; position: absolute; left: 15px; top: 26px; border: 4px solid transparent; border-top-color: #e9a82b; border-left-color: #e9a82b; }
.online-panel .pop-up { position: fixed; z-index: 1; box-sizing: border-box; padding: 10px 14px; background: #3f2a1a; color: #fff6e6; border-radius: 14px; font: 700 15px/1.3 ${OPENING.text.fontFamily};
  overflow-wrap: anywhere; box-shadow: 0 4px 14px rgba(0, 0, 0, 0.3); pointer-events: none; }
.online-panel .pop-up::after { content: ''; position: absolute; top: 100%; left: var(--tail, 24px); margin-left: -7px; border: 7px solid transparent; border-top-color: #3f2a1a; }
.online-panel .small { font-size: 13px; font-weight: 600; color: #7a6a55; }
.online-panel .score { flex: none; text-align: right; }
.online-panel .bad { color: #b4472f; }
.online-panel .field { display: flex; flex-direction: column; gap: 6px; margin: 16px 4px; }
.online-panel .line { display: flex; gap: 8px; }
.online-panel .recovery-code { font-size: 26px; font-weight: 700; letter-spacing: 3px; text-align: center; padding: 8px; border-radius: 10px; background: #fff7e6; user-select: text; -webkit-user-select: text; }
.online-panel .recovery-code.small { font-size: 14px; font-weight: 400; letter-spacing: 0; }
.online-panel input, .online-panel select { box-sizing: border-box; flex: 1; min-width: 0; min-height: 44px; font: inherit; color: inherit; background: #fff; border: 3px solid #e3d3b6; border-radius: 12px; padding: 6px 10px;
  user-select: text; -webkit-user-select: text; touch-action: auto; }
.online-panel .picture { display: flex; flex-direction: column; align-items: center; gap: 10px; margin-top: 8px; }
.online-panel .picture .avatar { width: 120px; height: 120px; font-size: 48px; }
.online-panel .picture-preview { display: flex; justify-content: center; }
.online-panel .picture-preview .avatar { width: 180px; height: 180px; font-size: 64px; }
.online-panel .picture-grid { display: grid; grid-template-columns: repeat(3, auto); justify-content: center; gap: 8px; }
.online-panel .picture-grid button { min-height: 0; padding: 0; border: 3px solid transparent; border-radius: 50%; background: none; }
.online-panel .picture-grid button.picked { border-color: #3f7a5a; }
.online-panel .picture-grid .avatar { width: 64px; height: 64px; font-size: 24px; }
.online-panel .sheet-shade { position: absolute; inset: 0; z-index: 2; display: flex; align-items: center; justify-content: center; padding: 14px; background: rgba(29, 58, 43, 0.6); }
.online-panel .sheet { box-sizing: border-box; width: 100%; max-height: 100%; overflow-y: auto; display: flex; flex-direction: column; gap: 12px; padding: 16px; background: #fff6e6; border: 4px solid #3f7a5a; border-radius: 18px; touch-action: pan-y; }
.online-panel .sheet h3 { margin: 0; font-size: 19px; color: #3f7a5a; overflow-wrap: anywhere; }
.online-panel .sheet p { margin: 0; font-weight: 600; }
.online-panel .sheet a { color: #3f7a5a; }
.online-panel .sheet .small:empty { display: none; }
.online-panel .stars { display: flex; gap: 6px; justify-content: center; }
.online-panel .stars button { flex: 1; max-width: 64px; padding: 4px 0; background: #e3d3b6; color: #b08a3e; font-size: 30px; line-height: 1; }
.online-panel .stars button.picked { background: #e9a82b; color: #fff; }
.online-panel .reaction-grid { display: grid; grid-template-columns: 1fr 1fr; grid-auto-rows: max-content; align-content: start; gap: 6px; flex: 0 1 auto; min-height: 96px; overflow-y: auto; touch-action: pan-y; padding: 2px; }
.online-panel .rate-actions { display: flex; flex: none; gap: 8px; }
.online-panel .rate-actions button { flex: 1; }
.online-panel .reaction-grid button { min-height: 0; padding: 8px 10px; background: #e3d3b6; color: #3f2a1a; text-align: left; font-size: 14px; border: 3px solid transparent; }
.online-panel .reaction-grid button.picked { border-color: #3f7a5a; background: #fff; }
.online-panel .reaction-grid .who, .online-panel .reactions .who { display: block; font-size: 12px; color: #7a6a55; }
.online-panel .reactions { display: flex; flex-direction: column; gap: 4px; }
.online-panel .reactions .reaction { display: flex; gap: 8px; justify-content: space-between; align-items: center; padding: 6px 10px; background: #f3e6cd; border-radius: 12px; font-size: 14px; }
.online-panel .reactions .count { flex: none; color: #3f7a5a; }
.online-panel button.more { flex: none; width: 26px; margin-left: -6px; padding: 0; background: none; color: #7a6a55; font-size: 20px; }
.online-panel .status { min-height: 21px; font-size: 14px; color: #7a6a55; text-align: center; }
`;

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

// The player's round picture. Until it's drawn, and when the name is missing, unknown or its
// art won't load, the name's first letter.
export function avatar(ref: string | null | undefined, name: string): HTMLElement {
  const letter = el('div', 'avatar', (name.trim()[0] ?? '?').toUpperCase());
  void profilePictureUrl(ref).then((url) => {
    if (!url) return;
    const image = el('img', 'avatar');
    image.alt = '';
    image.src = url;
    letter.replaceWith(image);
  });
  return letter;
}

export function failureText(failure: ApiFailure): string {
  const copy = ONLINE.copy.failure;
  if (failure.kind === 'rateLimited') return copy.busy;
  if (failure.kind === 'conflict') return copy.conflict;
  if (failure.kind === 'temporary' || failure.kind === 'deletionPending') return copy.offline;
  return copy.server;
}

export class OnlinePanel {
  readonly body: HTMLDivElement;
  readonly head: HTMLDivElement;
  // Under the body, not scrolling; hidden while empty.
  readonly foot: HTMLDivElement;
  private readonly root: HTMLDivElement;
  private readonly card: HTMLDivElement;
  private closed = false;
  private popUpOf: { anchor: HTMLElement; node: HTMLElement } | null = null;
  private dismissSheet: (() => void) | null = null;
  private readonly onClosed: () => void;
  // Keeps this much clear above the card (a banner at the top).
  leaveRoomAbove(px: number): void {
    this.root.style.paddingTop = `calc(${px}px + env(safe-area-inset-top, 0px))`;
    this.card.style.height = `calc(100dvh - 32px - ${px}px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px))`;
  }

  // Keeps this much clear below the card (the banner's room).
  leaveRoomBelow(px: number): void {
    this.root.style.paddingBottom = `calc(${px}px + env(safe-area-inset-bottom, 0px))`;
    this.card.style.height = `calc(100dvh - 32px - ${px}px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px))`;
  }

  private readonly onKey = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    event.stopImmediatePropagation();
    if (this.dismissSheet) this.dismissSheet();
    else this.close();
  };

  constructor(title: string, subtitle: string, onClosed: () => void) {
    this.onClosed = onClosed;
    if (!document.getElementById('online-panel-style')) {
      const style = el('style');
      style.id = 'online-panel-style';
      style.textContent = CSS;
      document.head.append(style);
    }
    this.root = el('div', 'online-panel');
    this.card = el('div', 'card');
    this.head = el('div', 'head');
    const name = el('div', 'title', title);
    if (subtitle) name.append(el('span', 'sub', subtitle));
    const close = el('button', '', ONLINE.copy.close);
    close.addEventListener('click', () => this.close());
    this.head.append(name, close);
    this.body = el('div', 'body');
    this.foot = el('div', 'foot');
    this.card.append(this.head, this.body, this.foot);
    this.root.append(this.card);
    // Phaser listens on the window, so without this a press here would also press what's
    // behind the panel, and a key it has bound (WASD, Space) would never reach a text field.
    for (const type of ['keydown', 'mousedown', 'touchstart']) this.root.addEventListener(type, (event) => event.stopPropagation());
    // On the click, not the press: closing on the press would drop the rest of the click on the game.
    this.root.addEventListener('click', (event) => {
      this.closePopUp();
      if (event.target === this.root) this.close();
    });
    this.body.addEventListener('scroll', () => this.closePopUp());
    document.body.append(this.root);
    window.addEventListener('keydown', this.onKey, true);
  }

  // Tabs under the head; pressing one calls onTab with its index (`first` is marked, and shown
  // by the caller). Returns what presses one from code.
  tabs(labels: string[], onTab: (index: number) => void, first = 0): (index: number) => void {
    const bar = el('div', 'tabs');
    const select = (i: number) => {
      buttons.forEach((b, j) => b.classList.toggle('on', j === i));
      onTab(i);
    };
    const buttons = labels.map((label, i) => {
      const button = el('button', i === first ? 'on' : '', label);
      button.addEventListener('click', () => select(i));
      return button;
    });
    bar.append(...buttons);
    this.card.insertBefore(bar, this.body);
    return select;
  }

  // A little message just above `anchor`, not a modal (GAME_DESIGN.md §10.6): the panel keeps
  // working, and a tap anywhere or a scroll closes it. The same anchor again closes it too.
  popUp(anchor: HTMLElement, text: string): void {
    const again = this.popUpOf?.anchor === anchor;
    this.closePopUp();
    if (again) return;
    const node = el('div', 'pop-up', text);
    const card = this.card.getBoundingClientRect();
    const at = anchor.getBoundingClientRect();
    const gutter = 10;
    node.style.maxWidth = `${Math.min(320, card.width - gutter * 2)}px`;
    this.root.append(node);
    const box = node.getBoundingClientRect();
    const centre = at.left + at.width / 2;
    const left = Math.max(card.left + gutter, Math.min(card.right - gutter - box.width, centre - box.width / 2));
    node.style.left = `${left}px`;
    node.style.top = `${Math.max(card.top + gutter, at.top - box.height - 4)}px`;
    node.style.setProperty('--tail', `${centre - left}px`);
    this.popUpOf = { anchor, node };
  }

  closePopUp(): void {
    this.popUpOf?.node.remove();
    this.popUpOf = null;
  }

  // A card over the panel with a title, for a question: what's under it, a typed name say,
  // stays as it is. A tap beside it or Esc is onDismiss. Returns what closes it without that.
  sheet(title: string, parts: HTMLElement[], onDismiss?: () => void): () => void {
    this.dismissSheet?.();
    const shade = el('div', 'sheet-shade');
    const sheet = el('div', 'sheet');
    sheet.append(el('h3', '', title), ...parts);
    shade.append(sheet);
    const close = () => {
      shade.remove();
      this.dismissSheet = null;
    };
    this.dismissSheet = () => {
      close();
      onDismiss?.();
    };
    shade.addEventListener('click', (event) => {
      if (event.target === shade) this.dismissSheet?.();
    });
    this.card.append(shade);
    return close;
  }

  // A message in the body, with a button to try again if given.
  note(text: string, retry?: () => void): void {
    const note = el('div', 'note', text);
    if (retry) {
      const again = el('button', '', ONLINE.copy.tryAgain);
      again.addEventListener('click', retry);
      note.append(again);
    }
    this.body.replaceChildren(note);
  }

  get isClosed(): boolean {
    return this.closed;
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    window.removeEventListener('keydown', this.onKey, true);
    this.root.remove();
    this.onClosed();
  }
}
