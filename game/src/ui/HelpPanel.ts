import { HELP } from '../config/helpConfig';
import { askForHelp, claimHelp, closeMyHelp, findHelp, getProfile, helpRequests, reportPlayer, type HelpDone } from '../online/online';
import { BlockList } from '../online/blockStore';
import type { HelpRequestModel } from '../../../shared/src/services/OperationService.ts';
import type { ApiFailure } from '../online/apiCall';
import { treatBalance } from '../state/treatStore';
import { helpShareUrl } from '../online/climbLink';
import { RATING } from '../config/ratingConfig';
import { shareClimbText, shareEnabled } from '../rating/rating';
import { helpCard } from '../rating/shareCard';
import type { Score } from '../rating/shareMessage';
import { scoreButton } from './scoreButton';
import { avatar, el, failureText, OnlinePanel } from './OnlinePanel';
import { lockedAssist } from './lockedAssist';

// The home screen's help panels (owner, 2026-12-11): asking for help, taking a request back, the
// list of people to assist, and the short notices about either side.

const copy = HELP.copy;

const words = (failure: ApiFailure): string => {
  const code = 'code' in failure ? failure.code : undefined;
  if (code === 'INSUFFICIENT_TREATS') return copy.short(HELP.cost, treatBalance());
  if (code === 'ATLAS_NOT_CLEARED') return copy.notFound;
  return failure.kind === 'conflict' || failure.kind === 'notFound' ? copy.refused : failureText(failure);
};

// A SHARE button for the player's own request (owner, 2026-12-11).
function shareButton(world: string, worldName: string, code: string | null): HTMLElement[] {
  if (!shareEnabled) return [];
  const share = el('button', '', copy.share);
  share.addEventListener('click', () => void shareClimbText(copy.shareText(worldName, helpShareUrl(HELP.link.linkBase, world, code), code), copy.shareTitle, helpCard(RATING.card.copy, worldName)));
  return [share];
}

// A private request's code, large enough to read out.
const codeText = (code: string | null): HTMLElement[] => (code ? [el('div', 'help-code', code)] : []);

function addStyle(): void {
  if (document.getElementById('help-panel-style')) return;
  const style = el('style', '', '.help-list { display: flex; flex-direction: column; gap: 8px; margin-top: 8px; } .help-row { display: flex; gap: 10px; align-items: center; padding: 8px 12px; background: #f3e6cd; border-radius: 14px; } .help-row .who { flex: 1; min-width: 0; display: flex; flex-direction: column; overflow-wrap: anywhere; } .help-row button { flex: none; max-width: 55%; } .help-code { margin: 8px 0 12px; padding: 10px; text-align: center; font-size: 34px; letter-spacing: 6px; background: #f3e6cd; border: 3px dashed #3f7a5a; border-radius: 14px; user-select: all; } .help-find { display: flex; gap: 8px; margin: 6px 0 4px; } .help-find button { flex: none; } .help-hero { display: flex; flex-direction: column; align-items: center; gap: 6px; text-align: center; } .online-panel .help-hero .avatar { width: 112px; height: 112px; font-size: 44px; border: 5px solid #e9a82b; box-shadow: 0 0 0 5px #fde9ae; margin: 6px 0; } .help-hero .hero-name { font-size: 24px; color: #3f7a5a; overflow-wrap: anywhere; } .help-chat { display: flex; gap: 8px; align-items: flex-end; margin-top: 10px; } .help-chat.mine { justify-content: flex-end; } .online-panel .help-chat .avatar { width: 36px; height: 36px; font-size: 16px; } .help-bubble { max-width: 80%; padding: 10px 14px; background: #f3e6cd; border-radius: 16px 16px 16px 4px; font-weight: 600; overflow-wrap: anywhere; } .help-chat.mine .help-bubble { background: #d9ecd9; border-radius: 16px 16px 4px 16px; } .help-actions { display: flex; flex-direction: column; gap: 10px; margin-top: 14px; } .online-panel .help-actions button { width: 100%; }');
  style.id = 'help-panel-style';
  document.head.append(style);
}

// The buttons of a help panel: one under the other, full width, apart from each other.
function actions(...buttons: HTMLElement[]): HTMLElement {
  addStyle();
  const box = el('div', 'help-actions');
  box.append(...buttons);
  return box;
}

// A title, some words and OK.
export function helpNotice(title: string, text: string, closed: () => void): OnlinePanel {
  const panel = new OnlinePanel(title, '', closed);
  const ok = el('button', '', copy.ok);
  ok.addEventListener('click', () => panel.close());
  panel.body.append(el('p', '', text), actions(ok));
  return panel;
}

// Names and messages from the API only ever go in as text.
function chat(text: string, mine: boolean, picture?: HTMLElement): HTMLElement {
  const line = el('div', mine ? 'help-chat mine' : 'help-chat');
  line.append(...(picture ? [picture] : []), el('div', 'help-bubble', text));
  return line;
}

const hero = (name: string, pictureRef: string | null | undefined): HTMLElement => {
  const box = el('div', 'help-hero');
  box.append(avatar(pictureRef, name), el('div', 'hero-name', name));
  return box;
};

// The seeker's card: who is helping, large, with their own words and a way to report them.
export function helperCard(title: string, words: string, request: HelpRequestModel, closed: () => void): OnlinePanel {
  addStyle();
  const panel = new OnlinePanel(title, '', closed);
  const name = request.helperName ?? copy.someone;
  const ok = el('button', '', copy.ok);
  ok.addEventListener('click', () => panel.close());
  const parts: HTMLElement[] = [hero(name, request.helperPictureRef)];
  const helperId = request.helperId;
  // A blocked player's words are never shown.
  const message = helperId && new BlockList().has(helperId) ? null : request.helperMessage;
  if (message) parts.push(chat(message, false, avatar(request.helperPictureRef, name)));
  const buttons: HTMLElement[] = [ok];
  if (message && helperId) {
    const report = el('button', 'plain', copy.reportMessage);
    report.addEventListener('click', () => {
      report.disabled = true;
      void reportPlayer(helperId, 'ASSIST_MESSAGE').then((result) => {
        report.disabled = result.ok;
        report.textContent = result.ok ? copy.reported : failureText(result.failure);
      });
    });
    buttons.push(report);
  }
  panel.body.append(...parts, el('p', '', words), actions(...buttons));
  return panel;
}

// The helper's card: a short exchange with the player they got to the top.
export function thanksCard(seeker: string, done: HelpDone | null, closed: () => void, score?: Score): OnlinePanel {
  addStyle();
  const panel = new OnlinePanel(copy.helpedTitle, '', closed);
  const ok = el('button', '', copy.ok);
  ok.addEventListener('click', () => panel.close());
  const mine = el('div');
  panel.body.append(
    hero(seeker, done?.seekerPictureRef),
    el('p', 'help-hero', copy.gladLine(seeker)),
    chat(copy.thanksBubble, false, avatar(done?.seekerPictureRef, seeker)),
    mine,
    el('p', '', copy.helpedWords(seeker, done?.reward ?? null)),
    ...(score && shareEnabled ? [scoreButton(score)] : []),
    actions(ok),
  );
  void getProfile().then((result) => {
    if (panel.isClosed || !result.ok || !result.value) return;
    const message = result.value.assistMessage;
    mine.append(message ? chat(`${copy.you}: ${message}`, true) : el('div', 'small', copy.noAssistMessage));
  });
  return panel;
}

// Two buttons: `yes` runs once; its failure is shown and it can be tried again.
function question(panel: OnlinePanel, text: string, yesWords: string, noWords: string, yes: () => Promise<ApiFailure | null>): void {
  const status = el('div', 'small');
  const accept = el('button', '', yesWords);
  const no = el('button', 'plain', noWords);
  no.addEventListener('click', () => panel.close());
  accept.addEventListener('click', async () => {
    accept.disabled = true;
    status.textContent = '…';
    const failure = await yes();
    if (panel.isClosed) return;
    if (!failure) return panel.close();
    accept.disabled = false;
    status.textContent = words(failure);
  });
  panel.body.replaceChildren(el('p', '', text), status, actions(accept, no));
}

export function askHelpPanel(world: string, worldName: string, closed: () => void): OnlinePanel {
  const panel = new OnlinePanel(copy.askTitle, '', closed);
  addStyle();
  const status = el('div', 'small');
  const everyone = el('button', '', copy.askYes);
  const privately = el('button', '', copy.askPrivate);
  const no = el('button', 'plain', copy.notNow);
  no.addEventListener('click', () => panel.close());
  const ask = async (isPrivate: boolean) => {
    everyone.disabled = privately.disabled = true;
    status.textContent = '…';
    const result = await askForHelp(world, isPrivate);
    if (panel.isClosed) return;
    if (!result.ok) {
      everyone.disabled = privately.disabled = false;
      status.textContent = words(result.failure);
      return;
    }
    const code = result.value?.request?.code ?? null;
    const ok = el('button', 'plain', copy.ok);
    ok.addEventListener('click', () => panel.close());
    panel.body.replaceChildren(el('h3', '', code ? copy.privateTitle : copy.askedTitle), el('p', '', code ? copy.privateWords : copy.askedWords), ...codeText(code), actions(...shareButton(world, worldName, code), ok));
  };
  everyone.addEventListener('click', () => void ask(false));
  privately.addEventListener('click', () => void ask(true));
  panel.body.replaceChildren(el('p', '', copy.askWords(HELP.cost, HELP.hours)), el('p', 'small', copy.privateHint), status, actions(everyone, privately, no));
  return panel;
}

export function cancelHelpPanel(world: string, worldName: string, code: string | null, closed: () => void): OnlinePanel {
  const panel = new OnlinePanel(copy.cancelTitle, '', closed);
  addStyle();
  question(panel, copy.cancelWords(HELP.cost), copy.cancelYes, copy.keep, async () => {
    const result = await closeMyHelp(HELP.cost);
    return result.ok ? null : result.failure;
  });
  const share = shareButton(world, worldName, code);
  panel.body.prepend(...codeText(code), ...(share.length ? [actions(...share)] : []));
  return panel;
}

// The people asking on this world, and a box to reach one by code or name (the only way to a
// private request). `climb` starts the run for the one picked up; `key` is searched at once.
export function assistPanel(world: string, worldName: string, climb: (seekerId: string, name: string) => void, closed: () => void, key: string | null = null): OnlinePanel {
  const panel = new OnlinePanel(copy.listTitle, worldName, closed);
  addStyle();
  const pickUp = (seekerId: string, name: string, reward: number) => {
    question(panel, copy.claimWords(name, reward), copy.claimYes, copy.notNow, async () => {
      const result = await claimHelp(seekerId);
      if (!result.ok) return result.failure;
      climb(seekerId, name);
      return null;
    });
  };
  const rowFor = (r: HelpRequestModel, left: number, reward: number) => {
    const row = el('div', 'help-row');
    const who = el('div', 'who');
    const name = r.seekerName ?? copy.someone;
    const minutes = Math.floor((Date.now() - new Date(r.dateTimeCreated ?? Date.now()).getTime()) / 60_000);
    who.append(el('b', '', name), el('span', 'small', `${copy.asked(minutes)}${r.isPrivate ? ` · ${copy.privateTag}` : ''}`));
    const taken = r.status === 'assisting';
    const button = el('button', '', taken ? (r.isMine ? copy.resume : copy.taken(r.helperName ?? copy.someone)) : copy.help);
    button.disabled = taken && !r.isMine;
    button.addEventListener('click', () => (r.isMine ? climb(r.seekerId ?? '', name) : pickUp(r.seekerId ?? '', name, left > 0 ? reward : 0)));
    row.append(who, button);
    return row;
  };

  const input = el('input', '');
  input.placeholder = copy.findPlaceholder;
  input.maxLength = 40;
  input.value = key ?? '';
  const find = el('button', '', copy.find);
  const found = el('div', 'help-list');
  let left = 0;
  let reward = HELP.cost;
  const search = async () => {
    const wanted = input.value.trim();
    if (!wanted) return;
    find.disabled = true;
    found.replaceChildren(el('p', '', '…'));
    const result = await findHelp(world, wanted);
    if (panel.isClosed) return;
    find.disabled = false;
    if (result.ok && result.value) return void found.replaceChildren(rowFor(result.value, left, reward));
    found.replaceChildren(el('p', 'small', !result.ok && result.failure.kind !== 'notFound' ? words(result.failure) : copy.findNone));
  };
  find.addEventListener('click', () => void search());
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') void search();
  });
  const box = el('div', 'help-find');
  box.append(input, find);

  const load = async () => {
    panel.body.replaceChildren(el('p', '', '…'));
    const result = await helpRequests(world);
    if (panel.isClosed) return;
    if (!result.ok) {
      // Not reached the top here yet: shown as a picture, not just said.
      const locked = 'code' in result.failure && result.failure.code === 'ATLAS_NOT_CLEARED';
      return void panel.body.replaceChildren(...(locked ? lockedAssist() : []), el('p', 'small', words(result.failure)));
    }
    const requests = result.value?.requests ?? [];
    left = result.value?.rewardsLeftToday ?? 0;
    reward = result.value?.reward ?? HELP.cost;
    const rows = requests.map((r) => rowFor(r, left, reward));
    const list = el('div', 'help-list');
    list.append(...(rows.length ? rows : [el('p', '', copy.listEmpty)]));
    panel.body.replaceChildren(el('div', 'small', copy.findLabel), box, found, el('div', 'small', copy.left(left)), list);
    if (key) void search();
  };
  void load();
  return panel;
}
