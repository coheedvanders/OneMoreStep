import { adsEnabled } from '../ads/ads';
import { ADS } from '../config/adConfig';
import { CUSTOM_CLIMBS } from '../config/customClimbConfig';
import { ONLINE } from '../config/apiConfig';
import type { CustomClimbModel } from '../../../shared/src/services/OperationService';
import { climbAction, climbCode, climbState } from '../custom/myClimbs';
import { reactionCounts, REACTIONS } from '../custom/reactions';
import { enterClimb, claimClimbShare, freeEntries, getClimb, newClimbPass, rateClimb, setClimbLook, setClimbVisibility, setFavoriteClimb, myUserId, reportClimbName } from '../online/online';
import type { ApiResult } from '../online/apiCall';
import type { FreeEntries } from '../online/online';
import { treatBalance } from '../state/treatStore';
import { failureWords } from './CustomPanel';
import { avatar, el, OnlinePanel } from './OnlinePanel';
import { treatShortButtons, type TreatShortHooks } from './treatShort';
import { climbShareUrl } from '../online/climbLink';
import { RATING } from '../config/ratingConfig';
import { shareClimbText, shareEnabled } from '../rating/rating';
import { climbCard } from '../rating/shareCard';
import type { Score } from '../rating/shareMessage';
import { scoreButton } from './scoreButton';
import { drawQr } from './qr';
import { cardLookPicker } from './cardLook';
import { copyText } from './copyText';
import { panelGuide, type PanelStep } from './panelGuide';
import { HOME } from '../config/homeConfig';

// A custom climb's page (owner, 2026-11-14; docs/CUSTOM_CLIMBS_PLAN.md Phase 4), over the Custom
// Challenge screen: its name, creator, floors and clears; PLAY, ENTER (a public climb: 25 treats
// or the day's free entry) or its pass (a private one); a pin; its leaderboard. The creator's own
// page also has the climb code and pass to share, NEW PASS, and the public/private switch.
// Phase 5 (owner, 2026-11-14): its rating (the average from 5 ratings) and reaction counts, and
// RATE IT for a player who cleared it (not its creator; rating again replaces it). After a clear
// the page opens with the rating sheet. Everything from the API goes in as text. Look and words
// TEMPORARY.

// The page's pictures: the world's art behind the numbers, and the treat.
export interface ClimbPageArt {
  scene: string;
  // The picture on its card in the lists, for choosing the card's colours.
  card: string;
  treat: string | null;
}

const STYLE = `
.climb-share button { flex: 1; }
.online-panel .climb-copy { display: flex; align-items: center; justify-content: center; gap: 12px; }
.online-panel .climb-copy button { flex: none; }
.online-panel .head button.page-help { flex: none; width: 48px; height: 48px; min-height: 48px; padding: 0; margin-right: 8px; border-radius: 50%; background: #e9a82b; color: #fff; font-size: 26px; }
.climb-qr { display: block; width: min(260px, 70vw); height: auto; margin: 8px auto; image-rendering: pixelated; background: #fff; border-radius: 12px; }
.online-panel .head button.page-x { flex: none; width: 48px; height: 48px; min-height: 48px; padding: 0; border-radius: 50%; background: #e8684a; font-size: 24px; }
.online-panel .head button.page-pin { flex: none; width: 48px; height: 48px; min-height: 48px; padding: 0; margin-right: 8px; border-radius: 50%; background: #fff; border: 3px solid #e9a82b; color: #e9a82b; font-size: 24px; line-height: 1; }
.online-panel .head button.page-pin.on { background: #e9a82b; color: #fff; }
.online-panel .climb-hero { border-radius: 22px; border: 4px solid #3f7a5a; background: #dff0e6 center / cover; padding: 64px 10px 10px; display: flex; gap: 8px; }
.online-panel .climb-stat { flex: 1; text-align: center; background: rgba(255, 246, 230, 0.94); border-radius: 16px; padding: 8px 2px; }
.online-panel .climb-stat b { display: block; font-size: 26px; line-height: 1.1; color: #3f2a1a; }
.online-panel .climb-stat span { font-size: 12px; font-weight: 700; color: #7a6a55; }
.online-panel button.climb-go { display: flex; flex-direction: column; align-items: center; gap: 2px; width: 100%; min-height: 84px; border-radius: 26px; background: #46a566; border: 5px solid #fff; box-shadow: 0 0 0 4px #46a566; font-size: 30px; animation: climb-pulse 1.2s ease-in-out infinite; }
.online-panel button.climb-go .price { display: flex; align-items: center; gap: 6px; font-size: 17px; }
.online-panel button.climb-go .price img { width: 22px; height: 22px; }
.online-panel button.climb-go .price s { opacity: 0.75; text-decoration: line-through 3px #ffd35c; }
.online-panel button.climb-go .price b { padding: 1px 10px; border-radius: 999px; background: #ffd35c; color: #3f2a1a; }
@keyframes climb-pulse { 50% { transform: scale(1.035); } }
.online-panel .climb-free { text-align: center; font-size: 14px; font-weight: 700; color: #3f7a5a; }
`;

export interface ClimbPageHooks extends TreatShortHooks {
  onPlay(climb: CustomClimbModel, version: number): void;
  onBoard(climb: CustomClimbModel): void;
  // Something the screen's cards show changed (a pin, an entry, the visibility).
  onChanged(): void;
  onClosed(): void;
}

export class ClimbPage {
  private readonly panel: OnlinePanel;
  private climb: CustomClimbModel;
  private busy = false;
  private readonly status = el('div', 'status');

  // justCleared: opened right after this player reached the climb's top, so it offers the rating
  // even before the server has their clear (runs reach it through a queue).
  private readonly pin = el('button', 'page-pin');
  // Today's free entries: some left, none, or not known (yet).
  private free: boolean | null = null;
  private entries: FreeEntries | null = null;

  constructor(climb: CustomClimbModel, worldName: string, private readonly hooks: ClimbPageHooks, private readonly art: ClimbPageArt, private readonly justCleared = false, private readonly score?: Score) {
    if (!document.getElementById('climb-page-style')) {
      const style = el('style', '', STYLE);
      style.id = 'climb-page-style';
      document.head.append(style);
    }
    this.climb = climb;
    this.panel = new OnlinePanel(climb.name ?? '', worldName, () => hooks.onClosed());
    if (adsEnabled) this.panel.leaveRoomBelow(ADS.bannerRoomPx);
    // An X to close, and the pin beside it, on the title.
    const close = this.panel.head.querySelector('button')!;
    close.textContent = '✕';
    close.className = 'page-x';
    close.setAttribute('aria-label', CUSTOM_CLIMBS.copy.closeLabel);
    this.panel.head.insertBefore(this.pin, close);
    // The wisp's words on what is on this page, only when asked (owner, 2026-12-11).
    const help = el('button', 'page-help', CUSTOM_CLIMBS.copy.guideButton);
    help.setAttribute('aria-label', CUSTOM_CLIMBS.copy.guideLabel);
    help.addEventListener('click', (event) => {
      event.stopPropagation();
      this.runGuide();
    });
    this.panel.head.insertBefore(help, close);
    this.pin.addEventListener('click', () => {
      const pinned = !this.climb.isFavorite;
      void this.run(this.pin, () => setFavoriteClimb(this.climb.climbId ?? '', pinned), () => {
        this.climb.isFavorite = pinned;
        this.draw();
        this.hooks.onChanged();
      });
    });
    this.draw();
    void freeEntries().then((entries) => {
      if (entries === null || this.panel.isClosed) return;
      this.takeEntries(entries);
      this.draw();
    });
    // A list's copy doesn't know this player's access or pin; read the climb as they see it.
    void this.reload().then((loaded) => {
      if (loaded && this.justCleared && this.canRate && !this.panel.isClosed) this.openRating();
    });
  }

  private takeEntries(entries: FreeEntries): void {
    this.entries = entries;
    this.free = entries.left > 0;
  }

  // Shown once the climb is read as this player sees it (a list's or a stub's copy doesn't say who owns it).
  private get canRate(): boolean {
    return this.climb.isOwner === false && (!!this.climb.canRate || this.justCleared);
  }

  close(): void {
    this.panel.close();
  }

  private async reload(): Promise<boolean> {
    const result = await getClimb(this.climb.climbId ?? '');
    if (this.panel.isClosed) return false;
    if (result.ok && result.value) {
      this.climb = result.value;
      this.draw();
      return true;
    }
    if (!result.ok) this.say(failureWords(result.failure), true);
    return false;
  }

  private say(text: string, bad = false): void {
    this.status.textContent = text;
    this.status.classList.toggle('bad', bad);
  }

  // A request from a button: one at a time, the button off meanwhile.
  private async run<T>(button: HTMLButtonElement, call: () => Promise<ApiResult<T>>, done: (value: T) => void): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    button.disabled = true;
    this.say(ONLINE.copy.loading);
    const result = await call();
    this.busy = false;
    button.disabled = false;
    if (this.panel.isClosed) return;
    if (!result.ok) return this.say(failureWords(result.failure), true);
    this.say('');
    done(result.value);
  }

  private endGuide: (() => void) | null = null;

  private runGuide(): void {
    const host = this.panel.head.closest<HTMLElement>('.online-panel');
    if (!host) return;
    this.endGuide?.();
    const steps: PanelStep[] = [];
    for (const [spot, text] of Object.entries(CUSTOM_CLIMBS.guide.page)) {
      const target = host.querySelector<HTMLElement>(`[data-spot="${spot}"]`);
      if (target) steps.push({ target, text });
    }
    this.endGuide = panelGuide(host, steps, HOME.guide, () => (this.endGuide = null));
  }

  private draw(): void {
    const copy = CUSTOM_CLIMBS.copy;
    const c = this.climb;
    const parts: HTMLElement[] = [];
    // A redraw replaces what the wisp points at.
    this.endGuide?.();
    const spot = (target: HTMLElement, name: keyof typeof CUSTOM_CLIMBS.guide.page) => {
      target.dataset.spot = name;
      return target;
    };
    spot(this.pin, 'pin');

    this.pin.textContent = c.isFavorite ? '★' : '☆';
    this.pin.classList.toggle('on', !!c.isFavorite);
    this.pin.setAttribute('aria-label', c.isFavorite ? copy.unpin : copy.pin);

    // The climb at a glance: three big numbers over the world's art.
    const hero = el('div', 'climb-hero');
    hero.style.backgroundImage = `url("${this.art.scene}")`;
    const stat = (value: string, words: string) => {
      const box = el('div', 'climb-stat');
      box.append(el('b', '', value), el('span', '', words));
      return box;
    };
    hero.append(stat(String(c.floors ?? 0), copy.pageFloors), stat(String(c.clears ?? 0), copy.pageClears), stat(c.rating != null ? `★${c.rating.toFixed(1)}` : '★', copy.pageStars));
    parts.push(spot(hero, 'numbers'));
    // Just reached its top: the score to share, first.
    if (this.score && shareEnabled) parts.push(this.scoreShare(this.score));

    parts.push(spot(this.actionBox(), 'play'));
    parts.push(this.status);
    // Once it is known whose it is.
    if (c.isOwner !== undefined && c.isOwner !== null && c.playableVersion != null) parts.push(spot(this.shareBox(), 'share'));
    else if (c.isOwner !== undefined && c.isOwner !== null) parts.push(this.shareBox());

    const who = el('div', 'row');
    const owner = c.ownerName ?? copy.someone;
    const facts = el('div', 'who');
    facts.append(el('div', 'name', copy.by(owner)), el('div', 'small', c.visibility === 'private' ? copy.private : copy.public));
    who.append(avatar(c.ownerPictureRef, owner), facts);
    if (c.playableVersion != null) {
      const board = el('button', 'plain', copy.boardShort);
      board.addEventListener('click', () => this.hooks.onBoard(this.climb));
      who.append(spot(board, 'board'));
    }
    parts.push(who);
    if (c.isOwner) parts.push(el('p', 'small', copy.states[climbState(c)]));
    parts.push(spot(this.ratingBox(), 'ratings'));

    if (c.isOwner) parts.push(this.ownerBox());
    else if (c.isOwner === false && c.ownerId && myUserId()) parts.push(this.reportButton());

    const box = el('div', 'field');
    box.append(...parts);
    this.panel.body.replaceChildren(box);
  }

  // Another player's climb: its name can be reported (owner, 2026-12-11).
  private reportButton(): HTMLButtonElement {
    const copy = CUSTOM_CLIMBS.copy;
    const c = this.climb;
    const button = el('button', 'plain', copy.reportName);
    button.addEventListener('click', () =>
      this.confirm(copy.reportName, copy.reportConfirm, () => {
        button.disabled = true;
        this.say(ONLINE.copy.loading);
        void reportClimbName(c.climbId ?? '', c.ownerId ?? '').then((result) => {
          button.disabled = false;
          if (this.panel.isClosed) return;
          if (result.ok) this.say(copy.reported);
          else this.say(result.failure.kind === 'nothingToReport' ? copy.reportNothing : failureWords(result.failure), true);
        });
      }),
    );
    return button;
  }

  // With the climb's own link, so a friend can try it. The pass goes out only with the maker's.
  private scoreShare(score: Score): HTMLElement {
    const c = this.climb;
    const pass = c.isOwner && c.visibility === 'private' ? (c.pass ?? null) : null;
    return scoreButton(score, climbShareUrl(CUSTOM_CLIMBS.link.linkBase, c.climbId ?? '', pass));
  }

  private actionBox(): HTMLElement {
    const copy = CUSTOM_CLIMBS.copy;
    const box = el('div', 'field');
    const action = climbAction(this.climb);
    if (action.kind === 'play') {
      const play = el('button', 'climb-go', `▶ ${copy.play}`);
      play.addEventListener('click', () => {
        if (!this.busy) this.hooks.onPlay(this.climb, action.version);
      });
      box.append(play);
    } else if (action.kind === 'enter') {
      const enter = el('button', 'climb-go', `▶ ${copy.enterBig}`);
      const price = el('span', 'price');
      if (this.art.treat) {
        const icon = el('img');
        icon.alt = '';
        icon.src = this.art.treat;
        price.append(icon);
      }
      // The price crossed out while today's entry is free (owner, 2026-12-11).
      if (this.free) price.append(el('s', '', String(CUSTOM_CLIMBS.entryCost)), el('b', '', copy.free));
      else price.append(el('span', '', String(CUSTOM_CLIMBS.entryCost)));
      enter.append(price);
      enter.addEventListener('click', () => this.askEnter(enter));
      box.append(enter, el('div', 'climb-free', this.free === null ? copy.freeDaily : this.free ? copy.freeNow(this.entries?.left ?? 1) : copy.freeUsed));
    } else if (action.kind === 'pass') {
      const pass = el('input');
      pass.placeholder = copy.passPlaceholder;
      pass.maxLength = 16;
      pass.autocomplete = 'off';
      const open = el('button', '', copy.open);
      open.addEventListener('click', () => void this.run(open, () => enterClimb(this.climb.climbId ?? '', pass.value.trim()), (climb) => this.entered(climb)));
      const line = el('div', 'line');
      line.append(pass, open);
      box.append(line);
    } else box.append(el('div', 'small', copy.notPlayable));
    return box;
  }

  // SHARE for anyone, and for the maker a QR too. The pass goes out only with the maker's own.
  private shareBox(): HTMLElement {
    const copy = CUSTOM_CLIMBS.copy;
    const c = this.climb;
    if (c.playableVersion == null) return el('div', 'small', c.isOwner ? copy.shareLater : '');
    const id = c.climbId ?? '';
    const secret = c.visibility === 'private';
    const pass = c.isOwner && secret ? (c.pass ?? null) : null;
    const url = climbShareUrl(CUSTOM_CLIMBS.link.linkBase, id, pass);
    const words = c.isOwner ? copy.shareMine(c.name ?? '', url, climbCode(id), pass) : copy.shareOther(c.name ?? '', url, climbCode(id), secret);
    const bonus = !c.isOwner && this.entries !== null && !this.entries.shared;
    // Sharing someone else's climb adds free entries, once a day (owner, 2026-12-11).
    const send = async () => {
      if (!(await shareClimbText(words, copy.shareTitle, climbCard(RATING.card.copy, c.name ?? ''))) || !bonus) return;
      const entries = await claimClimbShare();
      if (!entries || this.panel.isClosed) return;
      this.takeEntries(entries);
      this.draw();
      this.say(copy.shareBonusGot(CUSTOM_CLIMBS.shareFreeEntries));
    };
    const line = el('div', 'line climb-share');
    if (shareEnabled) {
      const share = el('button', 'plain', copy.share);
      share.addEventListener('click', () => void send());
      line.append(share);
    }
    if (c.isOwner) {
      const qr = el('button', 'plain', copy.qr);
      qr.addEventListener('click', () => {
        const parts: HTMLElement[] = [el('p', '', copy.qrNote), drawQr(url, 'climb-qr'), el('div', 'recovery-code small', copy.code(climbCode(id)))];
        if (shareEnabled) {
          const share = el('button', '', copy.share);
          share.addEventListener('click', () => void send());
          parts.push(share);
        }
        const no = el('button', 'plain', copy.cancel);
        const close = this.panel.sheet(copy.qrTitle, [...parts, no]);
        no.addEventListener('click', () => close());
      });
      line.append(qr);
    }
    if (!bonus || !shareEnabled) return line;
    const box = el('div', 'field');
    box.append(line, el('div', 'small', copy.shareBonus(CUSTOM_CLIMBS.shareFreeEntries)));
    return box;
  }

  // The average (from 5 ratings), the reactions most first, and the player's own rating.
  private ratingBox(): HTMLElement {
    const copy = CUSTOM_CLIMBS.copy;
    const c = this.climb;
    const box = el('div', 'field');
    const count = c.ratingsCount ?? 0;
    box.append(el('div', 'name', c.rating != null ? copy.rating(c.rating, count) : copy.fewRatings(count, CUSTOM_CLIMBS.minRatings)));
    const counts = reactionCounts(c.reactions);
    if (counts.length) {
      const list = el('div', 'reactions');
      for (const { reaction, count: n } of counts) {
        const row = el('div', 'reaction');
        const words = el('div');
        if (reaction.who) words.append(el('span', 'who', reaction.who));
        words.append(document.createTextNode(`${reaction.emoji} ${reaction.text}`));
        row.append(words, el('span', 'count', `× ${n}`));
        list.append(row);
      }
      box.append(el('div', 'small', copy.reactionsTitle), list);
    }
    if (c.myStars) box.append(el('div', 'small', copy.yourRating(c.myStars)));
    if (this.canRate) {
      const rate = el('button', c.myStars ? 'plain' : '', c.myStars ? copy.changeRating : copy.rateForReward(CUSTOM_CLIMBS.ratingReward));
      rate.addEventListener('click', () => {
        if (!this.busy) this.openRating();
      });
      box.append(rate);
    }
    return box;
  }

  // 1–5 stars and one reaction (or none), then SEND.
  private openRating(): void {
    const copy = CUSTOM_CLIMBS.copy;
    let stars = this.climb.myStars ?? 0;
    let reactionId: string | null = this.climb.myReactionId ?? null;
    const starRow = el('div', 'stars');
    const starButtons = [1, 2, 3, 4, 5].map((n) => {
      const b = el('button', '', '★');
      b.setAttribute('aria-label', copy.starLabel(n));
      b.addEventListener('click', () => {
        stars = n;
        mark();
      });
      return b;
    });
    starRow.append(...starButtons);
    const grid = el('div', 'reaction-grid');
    const choices: { id: string | null; button: HTMLButtonElement }[] = [{ id: null, button: el('button', '', `🤐 ${copy.rateNoReaction}`) }];
    for (const reaction of REACTIONS) {
      const b = el('button');
      if (reaction.who) b.append(el('span', 'who', reaction.who));
      b.append(document.createTextNode(`${reaction.emoji} ${reaction.text}`));
      choices.push({ id: reaction.id, button: b });
    }
    for (const choice of choices) {
      choice.button.addEventListener('click', () => {
        reactionId = choice.id;
        mark();
      });
      grid.append(choice.button);
    }
    const note = el('div', 'small');
    const send = el('button', '', copy.rateSend);
    const cancel = el('button', 'plain', copy.rateCancel);
    // SEND and CANCEL stay on screen; only the reactions scroll (owner, 2026-12-11).
    const actions = el('div', 'rate-actions');
    actions.append(cancel, send);
    const mark = () => {
      starButtons.forEach((b, i) => b.classList.toggle('picked', i < stars));
      for (const choice of choices) choice.button.classList.toggle('picked', choice.id === reactionId);
    };
    mark();
    const close = this.panel.sheet(copy.rateTitle, [...(this.score && shareEnabled ? [this.scoreShare(this.score)] : []), ...(this.climb.myStars ? [] : [el('p', '', copy.rateReward(CUSTOM_CLIMBS.ratingReward))]), el('p', '', copy.rateStars), starRow, el('p', '', copy.rateReaction), grid, note, actions]);
    cancel.addEventListener('click', () => close());
    send.addEventListener('click', async () => {
      if (this.busy) return;
      if (!stars) return void (note.textContent = copy.ratePickStars);
      this.busy = true;
      send.disabled = true;
      note.textContent = ONLINE.copy.loading;
      const result = await rateClimb(this.climb.climbId ?? '', stars, reactionId);
      this.busy = false;
      send.disabled = false;
      if (this.panel.isClosed) return;
      if (!result.ok) return void (note.textContent = failureWords(result.failure));
      close();
      this.take(result.value);
      this.draw();
      const reward = result.value?.ratingReward ?? 0;
      this.say(reward > 0 ? copy.ratedReward(reward) : copy.rated);
    });
  }

  private askEnter(button: HTMLButtonElement): void {
    const copy = CUSTOM_CLIMBS.copy;
    // Short of treats with no free entry: the ways to get some.
    if (!this.free && treatBalance() < CUSTOM_CLIMBS.entryCost) return this.shortOfTreats(button, this.free === null);
    const yes = el('button', '', copy.enterYes);
    const no = el('button', 'plain', copy.cancel);
    const words = this.free ? copy.freeConfirm : copy.enterConfirm(CUSTOM_CLIMBS.entryCost, treatBalance());
    const close = this.panel.sheet(copy.enterTitle, [el('p', '', words), yes, no]);
    no.addEventListener('click', () => close());
    yes.addEventListener('click', () => {
      close();
      void this.enter(button);
    });
  }

  private async enter(button: HTMLButtonElement): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    button.disabled = true;
    this.say(ONLINE.copy.loading);
    const result = await enterClimb(this.climb.climbId ?? '');
    this.busy = false;
    button.disabled = false;
    if (this.panel.isClosed) return;
    // Paid or free, the same press goes on into the climb (owner, 2026-12-11).
    if (result.ok) {
      this.entered(result.value);
      const action = climbAction(this.climb);
      if (action.kind === 'play') this.hooks.onPlay(this.climb, action.version);
      return;
    }
    this.say(failureWords(result.failure), true);
    if ('code' in result.failure && result.failure.code === 'INSUFFICIENT_TREATS') this.shortOfTreats(button, false);
  }

  private shortOfTreats(button: HTMLButtonElement, mayBeFree: boolean): void {
    const copy = CUSTOM_CLIMBS.copy;
    const parts: HTMLElement[] = [el('p', '', copy.shortEnter(CUSTOM_CLIMBS.entryCost, treatBalance()))];
    let close = () => {};
    if (mayBeFree) {
      const free = el('button', '', copy.tryFree);
      free.addEventListener('click', () => {
        close();
        void this.enter(button);
      });
      parts.push(free);
    }
    const no = el('button', 'plain', copy.cancel);
    no.addEventListener('click', () => close());
    close = this.panel.sheet(copy.shortTitle, [...parts, treatShortButtons(this.hooks), no]);
  }

  // The answers to entering and the owner's changes have no creator details or pin, so those
  // stay from what was shown.
  private take(climb: CustomClimbModel | null): void {
    if (!climb) return;
    const before = this.climb;
    climb.ownerName ??= before.ownerName;
    climb.ownerPictureRef ??= before.ownerPictureRef;
    climb.isFavorite ||= !!before.isFavorite;
    this.climb = climb;
  }

  private entered(climb: CustomClimbModel | null): void {
    this.take(climb);
    this.climb.hasAccess = true;
    this.draw();
    this.say(CUSTOM_CLIMBS.copy.entered);
    this.hooks.onChanged();
  }

  // The creator's own: what to share, a new pass, and public or private.
  private ownerBox(): HTMLElement {
    const copy = CUSTOM_CLIMBS.copy;
    const c = this.climb;
    const box = el('div', 'field');
    if (c.visibility === 'private') {
      box.append(el('div', 'small', copy.shareHint));
      const code = this.copyLine(el('div', 'recovery-code small', copy.code(climbCode(c.climbId ?? ''))), climbCode(c.climbId ?? ''), copy.copyCodeLabel, copy.copiedCode);
      const pass = this.copyLine(el('div', 'recovery-code', c.pass ?? ''), c.pass ?? '', copy.copyPassLabel, copy.copiedPass);
      code.dataset.spot = 'code';
      pass.dataset.spot = 'pass';
      const again = el('button', 'plain', copy.newPass);
      again.addEventListener('click', () =>
        this.confirm(copy.newPass, copy.newPassConfirm, () => void this.run(again, () => newClimbPass(c.climbId ?? ''), (climb) => this.changed(climb))),
      );
      again.dataset.spot = 'newPass';
      box.append(code, pass, again);
    }
    const toPublic = c.visibility === 'private';
    const flip = el('button', 'plain', toPublic ? copy.makePublic : copy.makePrivate);
    flip.addEventListener('click', () =>
      this.confirm(flip.textContent ?? '', toPublic ? copy.publicConfirm : copy.privateConfirm, () => void this.run(flip, () => setClimbVisibility(c.climbId ?? '', toPublic ? 'public' : 'private'), (climb) => this.changed(climb))),
    );
    const colors = el('button', 'plain', copy.lookButton);
    colors.addEventListener('click', () => {
      let chosen = { cardColor: c.cardColor ?? '', overlayColor: c.overlayColor ?? '', textColor: c.textColor ?? '', borderColor: c.borderColor ?? '' };
      const picker = cardLookPicker(this.art.card, c.name ?? '', chosen, (look) => {
        chosen = look;
      });
      const yes = el('button', '', copy.lookSave);
      const no = el('button', 'plain', copy.cancel);
      const close = this.panel.sheet(copy.lookTitle, [picker, yes, no]);
      no.addEventListener('click', () => close());
      yes.addEventListener('click', () => {
        close();
        void this.run(yes, () => setClimbLook(c.climbId ?? '', chosen), (climb) => this.changed(climb));
      });
    });
    colors.dataset.spot = 'colours';
    flip.dataset.spot = 'visibility';
    box.append(colors, flip);
    return box;
  }

  // The code or pass with COPY beside it, which says what was copied.
  private copyLine(shown: HTMLElement, value: string, label: string, done: string): HTMLElement {
    const copy = CUSTOM_CLIMBS.copy;
    const button = el('button', 'plain', copy.copyButton);
    button.setAttribute('aria-label', label);
    button.addEventListener('click', async () => {
      const ok = await copyText(value);
      if (this.panel.isClosed) return;
      const yes = el('button', '', copy.ok);
      const close = this.panel.sheet(ok ? copy.copiedTitle : copy.copyFailedTitle, [el('p', '', ok ? done : copy.copyFailed), el('div', 'recovery-code small', value), yes]);
      yes.addEventListener('click', () => close());
    });
    const line = el('div', 'climb-copy');
    line.append(shown, button);
    return line;
  }

  private changed(climb: CustomClimbModel | null): void {
    this.take(climb);
    this.draw();
    this.hooks.onChanged();
  }

  private confirm(title: string, text: string, onYes: () => void): void {
    const copy = CUSTOM_CLIMBS.copy;
    const yes = el('button', '', copy.yes);
    const no = el('button', 'plain', copy.cancel);
    const close = this.panel.sheet(title, [el('p', '', text), yes, no]);
    no.addEventListener('click', () => close());
    yes.addEventListener('click', () => {
      close();
      onYes();
    });
  }
}
