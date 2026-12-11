import { adsEnabled } from '../ads/ads';
import { ADS } from '../config/adConfig';
import type { LeaderboardEntryModel } from '../../../shared/src/services/OperationService';
import { ONLINE } from '../config/apiConfig';
import type { ApiFailure, ApiResult } from '../online/apiCall';
import { BlockList } from '../online/blockStore';
import { isGeneratedName } from '../online/identity';
import { addPage, emptyPages, rankBar, withMyChange, type BoardPages } from '../online/leaderboardPages';
import { getLeaderboard, myRecentChange, myUserId, reportPlayer } from '../online/online';
import type { WorldType } from '../online/runQueue';
import { formatRunTime } from '../state/runRecordsStore';
import { avatar, el, failureText, OnlinePanel } from './OnlinePanel';

// The selected world's leaderboards (owner, 2026-11-02; GAME_DESIGN.md §10.6): ATLAS and
// ENDLESS tabs, with LOAD MORE and a "your rank" bar under the list that only knows the pages
// loaded (owner, 2026-11-04; rules in online/leaderboardPages.ts). One row per player, their best (the API's rule), and
// a celebration message behind a bubble after the name (owner, 2026-11-03). A name, country or picture can be missing. Each tab keeps its pages per opening; a failure offers
// to try again. Another player's row has a menu to report their name or message and to block
// them on this device (owner, 2026-11-04): a blocked row keeps its rank and score, nothing else.

const TABS: WorldType[] = ['Atlas', 'Endless'];

interface LeaderboardPage {
  entries?: LeaderboardEntryModel[];
  nextCursor?: string | null;
}

export class LeaderboardPanel {
  private readonly panel: OnlinePanel;
  private readonly worldId: string;
  private readonly loaded = new Map<WorldType, BoardPages<LeaderboardEntryModel>>();
  // Boards with a LOAD MORE on its way, so coming back to the tab can't ask for the page twice.
  private readonly loadingMore = new Set<WorldType>();
  private readonly blocks = new BlockList();
  private showing: WorldType = 'Atlas';
  private drawn: WorldType | null = null;
  private moreBox: HTMLElement | null = null;
  // The player's row in the list, and the bar that stands in for it while it's out of view.
  private myRow: HTMLElement | null = null;
  private myBar: HTMLElement | null = null;

  // `only`: just that climb type's board, with no tabs (owner, 2026-11-04: from the end of a climb).
  // `bannerAbove`: the banner stays at the screen's top (over game over), not below the board.
  constructor(worldId: string, worldName: string, onClosed: () => void, only?: WorldType, bannerAbove = false) {
    const copy = ONLINE.copy.boards;
    this.worldId = worldId;
    const typeName = only === 'Endless' ? copy.endless : copy.atlas;
    this.panel = new OnlinePanel(copy.title, only ? `${worldName} · ${typeName}` : worldName, onClosed);
    // The banner already up stays clear of the board (GAME_DESIGN §13b).
    if (adsEnabled && bannerAbove) this.panel.leaveRoomAbove(ADS.bannerRoomPx);
    else if (adsEnabled) this.panel.leaveRoomBelow(ADS.bannerRoomPx);
    if (!only) this.panel.tabs([copy.atlas, copy.endless], (i) => void this.show(TABS[i]));
    this.panel.body.addEventListener('scroll', () => this.placeBar());
    void this.show(only ?? 'Atlas');
  }

  close(): void {
    this.panel.close();
  }

  private async show(type: WorldType): Promise<void> {
    this.showing = type;
    this.panel.closePopUp();
    const known = this.loaded.get(type);
    if (known) return this.draw(type);
    this.panel.foot.replaceChildren();
    this.panel.note(ONLINE.copy.loading);
    const result: ApiResult<LeaderboardPage | null> = await getLeaderboard(type, this.worldId);
    // Closed, or another tab pressed, while this was on its way.
    if (this.panel.isClosed) return;
    if (!result.ok) {
      if (this.showing === type) this.panel.note(failureText(result.failure), () => void this.show(type));
      return;
    }
    if (!this.loaded.has(type)) this.loaded.set(type, addPage(emptyPages<LeaderboardEntryModel>(), result.value).pages);
    if (this.showing === type) this.draw(type);
  }

  // The next page, on the player's tap only: each one costs reads, so nothing loads by itself,
  // not even to find the player's own row.
  private async loadMore(type: WorldType): Promise<void> {
    const pages = this.loaded.get(type);
    if (!pages?.nextCursor || this.loadingMore.has(type)) return;
    this.loadingMore.add(type);
    const result: ApiResult<LeaderboardPage | null> = await getLeaderboard(type, this.worldId, pages.nextCursor);
    this.loadingMore.delete(type);
    if (this.panel.isClosed) return;
    if (!result.ok) {
      // A cursor the API won't take: start the board again from the top.
      if (result.failure.kind === 'invalid' && result.failure.code === 'VALIDATION_FAILED') {
        this.loaded.delete(type);
        this.drawn = null;
        if (this.showing === type) void this.show(type);
        return;
      }
      if (this.showing === type) this.addMoreBox(type, failureText(result.failure));
      return;
    }
    const { pages: next, added } = addPage(pages, result.value);
    this.loaded.set(type, next);
    if (this.showing !== type) return;
    this.panel.body.append(...added.map((entry) => this.row(type, entry)));
    this.addMoreBox(type);
    this.drawBar(type);
  }

  // LOAD MORE at the end of the list, while the API says there's a next page, and why the last try failed.
  private addMoreBox(type: WorldType, failure = ''): void {
    this.moreBox?.remove();
    this.moreBox = null;
    if (!this.loaded.get(type)?.nextCursor) return;
    const box = el('div', 'note');
    if (failure) box.append(el('div', 'small bad', failure));
    const more = el('button', '', ONLINE.copy.runs.more);
    more.disabled = this.loadingMore.has(type);
    more.addEventListener('click', () => {
      more.disabled = true;
      void this.loadMore(type);
    });
    box.append(more);
    this.panel.body.append(box);
    this.moreBox = box;
  }

  private drawBar(type: WorldType): void {
    const copy = ONLINE.copy.boards;
    const pages = this.loaded.get(type);
    const bar = pages ? rankBar(pages, myUserId(), ONLINE.boardTop) : null;
    this.myBar = null;
    if (!bar) this.panel.foot.replaceChildren();
    else if ('line' in bar) {
      const text = bar.line === 'notLoaded' ? copy.youNotLoaded : bar.line === 'notInTop' ? copy.youNotInTop(ONLINE.boardTop) : copy.youNotOnBoard;
      this.panel.foot.replaceChildren(el('div', 'line-only', text));
    } else {
      this.myBar = this.row(type, bar.entry);
      this.panel.foot.replaceChildren(this.myBar);
    }
    this.placeBar();
  }

  // The bar with the player's rank shows only while their row is out of the list's view.
  private placeBar(): void {
    if (!this.myBar) return;
    const list = this.panel.body.getBoundingClientRect();
    const box = this.myRow?.getBoundingClientRect();
    const middle = box ? box.top + box.height / 2 : -1;
    const inView = !!box && middle >= list.top && middle <= list.bottom;
    this.panel.foot.style.display = inView ? 'none' : '';
  }

  private draw(type: WorldType): void {
    const copy = ONLINE.copy.boards;
    const pages = this.loaded.get(type) as BoardPages<LeaderboardEntryModel>;
    this.panel.foot.style.display = '';
    this.myRow = null;
    this.moreBox = null;
    if (pages.entries.length === 0 && !pages.nextCursor) {
      this.panel.foot.replaceChildren();
      return this.panel.note(copy.empty);
    }
    const { scrollTop } = this.panel.body;
    const again = this.drawn === type;
    this.drawn = type;
    this.panel.body.replaceChildren(...pages.entries.map((entry) => this.row(type, entry)));
    this.addMoreBox(type);
    this.panel.body.scrollTop = again ? scrollTop : 0;
    this.drawBar(type);
  }

  private row(type: WorldType, fromBoard: LeaderboardEntryModel): HTMLElement {
    const copy = ONLINE.copy.boards;
    const me = myUserId();
    // The board can be up to about 30 seconds behind the player's own change.
    const entry = withMyChange(fromBoard, me, myRecentChange(), Date.now(), ONLINE.myChangeOverBoardMs);
    const mine = !!me && entry.userId === me;
    const row = el('div', mine ? 'row mine' : 'row');
    if (mine && !this.myRow) this.myRow = row;
    const blocked = !mine && !!entry.userId && this.blocks.has(entry.userId);
    const name = blocked ? copy.blocked : entry.username ?? copy.unknown;
    const who = el('div', 'who');
    const nameLine = el('div', 'name-line');
    nameLine.append(el('div', 'name', name));
    if (entry.celebrationMessage && !blocked) nameLine.append(this.bubble(entry.celebrationMessage, name));
    const country = blocked ? copy.noCountry : entry.countryCode ?? copy.noCountry;
    who.append(nameLine, el('div', 'small', mine ? `${copy.you} · ${country}` : country));
    const score = el('div', 'score');
    const time = formatRunTime(entry.durationMilliseconds ?? 0);
    if (type === 'Endless') score.append(el('div', '', ONLINE.copy.runs.floor(entry.floor ?? 0)), el('div', 'small', time));
    else score.append(el('div', '', time));
    row.append(el('div', 'rank', String(entry.rank ?? '')), avatar(blocked ? null : entry.profilePictureRef, name), who, score);
    if (!mine && entry.userId) row.append(this.moreButton(type, entry, name));
    return row;
  }

  private moreButton(type: WorldType, entry: LeaderboardEntryModel, name: string): HTMLElement {
    const button = el('button', 'more', '⋯');
    button.setAttribute('aria-label', ONLINE.copy.boards.more(name));
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      this.panel.closePopUp();
      this.openMenu(type, entry, name);
    });
    return button;
  }

  // What can be done about this player. Reporting needs a guest of our own, and something
  // reportable: a generated name or no message has nothing to report (which also covers
  // content hidden already, since a hidden name is generated and a hidden message is null).
  private openMenu(type: WorldType, entry: LeaderboardEntryModel, name: string): void {
    const copy = ONLINE.copy.boards;
    const userId = entry.userId as string;
    const blocked = this.blocks.has(userId);
    const status = el('div', 'small');
    const parts: HTMLElement[] = [];
    let close = () => {};
    const report = (label: string, reason: 'USERNAME' | 'CELEBRATION_MESSAGE') => {
      const button = el('button', '', label);
      button.addEventListener('click', () => {
        button.disabled = true;
        status.textContent = ONLINE.copy.loading;
        status.classList.remove('bad');
        void reportPlayer(userId, reason).then((result) => {
          button.disabled = false;
          if (result.ok) status.textContent = copy.thanks;
          else {
            status.textContent = this.reportFailure(result.failure);
            status.classList.add('bad');
          }
        });
      });
      parts.push(button);
    };
    if (!blocked && myUserId()) {
      if (entry.username && !isGeneratedName(entry.username)) report(copy.reportName, 'USERNAME');
      if (entry.celebrationMessage) report(copy.reportMessage, 'CELEBRATION_MESSAGE');
    }
    parts.push(el('p', '', blocked ? copy.unblockNote : copy.blockNote));
    const toggle = el('button', 'plain', blocked ? copy.unblock : copy.block);
    toggle.addEventListener('click', () => {
      this.blocks.set(userId, !blocked);
      close();
      this.draw(type);
    });
    const back = el('button', 'plain', copy.back);
    back.addEventListener('click', () => close());
    parts.push(toggle, status, back);
    close = this.panel.sheet(name, parts);
  }

  private reportFailure(failure: ApiFailure): string {
    const copy = ONLINE.copy.boards;
    if (failure.kind === 'notFound') return copy.reportGone;
    if (failure.kind === 'nothingToReport') return copy.reportNothing;
    return failureText(failure);
  }

  // The bubble after a name: a tap shows the message just above it. Text from the API, so
  // it only ever goes in as text.
  private bubble(message: string, name: string): HTMLElement {
    const button = el('button', 'msg');
    button.setAttribute('aria-label', ONLINE.copy.boards.messageFrom(name));
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      this.panel.popUp(button, message);
    });
    return button;
  }
}
