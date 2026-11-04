import { adsEnabled } from '../ads/ads';
import { ADS } from '../config/adConfig';
import type { LeaderboardEntryModel } from '../../../shared/src/services/OperationService';
import { ONLINE } from '../config/apiConfig';
import type { ApiFailure, ApiResult } from '../online/apiCall';
import { BlockList } from '../online/blockStore';
import { isGeneratedName } from '../online/identity';
import { getLeaderboard, myUserId, reportPlayer } from '../online/online';
import type { WorldType } from '../online/runQueue';
import { formatRunTime } from '../state/runRecordsStore';
import { avatar, el, failureText, OnlinePanel } from './OnlinePanel';

// The selected world's leaderboards (owner, 2026-11-02; GAME_DESIGN.md §10.6): ATLAS and
// ENDLESS tabs, the first page only. One row per player, their best (the API's rule), and
// a celebration message behind a bubble after the name (owner, 2026-11-03). A name, country or picture can be missing. Each tab loads once per opening; a failure offers
// to try again. Another player's row has a menu to report their name or message and to block
// them on this device (owner, 2026-11-04): a blocked row keeps its rank and score, nothing else.

const TABS: WorldType[] = ['Atlas', 'Endless'];

export class LeaderboardPanel {
  private readonly panel: OnlinePanel;
  private readonly worldId: string;
  private readonly loaded = new Map<WorldType, LeaderboardEntryModel[]>();
  private readonly blocks = new BlockList();
  private showing: WorldType = 'Atlas';
  private drawn: WorldType | null = null;

  // `only`: just that climb type's board, with no tabs (owner, 2026-11-04: from the end of a climb).
  constructor(worldId: string, worldName: string, onClosed: () => void, only?: WorldType) {
    const copy = ONLINE.copy.boards;
    this.worldId = worldId;
    const typeName = only === 'Endless' ? copy.endless : copy.atlas;
    this.panel = new OnlinePanel(copy.title, only ? `${worldName} · ${typeName}` : worldName, onClosed);
    // World selection's banner stays up below the board (GAME_DESIGN §13b).
    if (adsEnabled) this.panel.leaveRoomBelow(ADS.bannerRoomPx);
    if (!only) this.panel.tabs([copy.atlas, copy.endless], (i) => void this.show(TABS[i]));
    void this.show(only ?? 'Atlas');
  }

  close(): void {
    this.panel.close();
  }

  private async show(type: WorldType): Promise<void> {
    this.showing = type;
    this.panel.closePopUp();
    const known = this.loaded.get(type);
    if (known) return this.draw(type, known);
    this.panel.note(ONLINE.copy.loading);
    const result: ApiResult<{ entries?: LeaderboardEntryModel[] } | null> = await getLeaderboard(type, this.worldId);
    // Closed, or another tab pressed, while this was on its way.
    if (this.panel.isClosed) return;
    if (!result.ok) {
      if (this.showing === type) this.panel.note(failureText(result.failure), () => void this.show(type));
      return;
    }
    const entries = result.value?.entries ?? [];
    this.loaded.set(type, entries);
    if (this.showing === type) this.draw(type, entries);
  }

  private draw(type: WorldType, entries: LeaderboardEntryModel[]): void {
    const copy = ONLINE.copy.boards;
    if (entries.length === 0) return this.panel.note(copy.empty);
    const me = myUserId();
    const { scrollTop } = this.panel.body;
    const again = this.drawn === type;
    this.drawn = type;
    this.panel.body.replaceChildren(
      ...entries.map((entry) => {
        const mine = !!me && entry.userId === me;
        const row = el('div', mine ? 'row mine' : 'row');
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
        if (!mine && entry.userId) row.append(this.moreButton(type, entries, entry, name));
        return row;
      }),
    );
    this.panel.body.scrollTop = again ? scrollTop : 0;
  }

  private moreButton(type: WorldType, entries: LeaderboardEntryModel[], entry: LeaderboardEntryModel, name: string): HTMLElement {
    const button = el('button', 'more', '⋯');
    button.setAttribute('aria-label', ONLINE.copy.boards.more(name));
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      this.panel.closePopUp();
      this.openMenu(type, entries, entry, name);
    });
    return button;
  }

  // What can be done about this player. Reporting needs a guest of our own, and something
  // reportable: a generated name or no message has nothing to report (which also covers
  // content hidden already, since a hidden name is generated and a hidden message is null).
  private openMenu(type: WorldType, entries: LeaderboardEntryModel[], entry: LeaderboardEntryModel, name: string): void {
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
      this.draw(type, entries);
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
