import { adsEnabled } from '../ads/ads';
import { ADS } from '../config/adConfig';
import type { LeaderboardEntryModel } from '../../../shared/src/services/OperationService';
import { ONLINE } from '../config/apiConfig';
import type { ApiResult } from '../online/apiCall';
import { getLeaderboard, myUserId } from '../online/online';
import type { WorldType } from '../online/runQueue';
import { formatRunTime } from '../state/runRecordsStore';
import { avatar, el, failureText, OnlinePanel } from './OnlinePanel';

// The selected world's leaderboards (owner, 2026-11-02; GAME_DESIGN.md §10.6): ATLAS and
// ENDLESS tabs, the first page only. One row per player, their best (the API's rule), and
// a celebration message behind a bubble after the name (owner, 2026-11-03). A name, country or picture can be missing. Each tab loads once per opening; a failure offers
// to try again.

const TABS: WorldType[] = ['Atlas', 'Endless'];

export class LeaderboardPanel {
  private readonly panel: OnlinePanel;
  private readonly worldId: string;
  private readonly loaded = new Map<WorldType, LeaderboardEntryModel[]>();
  private showing: WorldType = 'Atlas';

  constructor(worldId: string, worldName: string, onClosed: () => void) {
    const copy = ONLINE.copy.boards;
    this.worldId = worldId;
    this.panel = new OnlinePanel(copy.title, worldName, onClosed);
    // World selection's banner stays up below the board (GAME_DESIGN §13b).
    if (adsEnabled) this.panel.leaveRoomBelow(ADS.bannerRoomPx);
    this.panel.tabs([copy.atlas, copy.endless], (i) => void this.show(TABS[i]));
    void this.show('Atlas');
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
    this.panel.body.replaceChildren(
      ...entries.map((entry) => {
        const mine = !!me && entry.userId === me;
        const row = el('div', mine ? 'row mine' : 'row');
        const name = entry.username ?? copy.unknown;
        const who = el('div', 'who');
        const nameLine = el('div', 'name-line');
        nameLine.append(el('div', 'name', name));
        if (entry.celebrationMessage) nameLine.append(this.bubble(entry.celebrationMessage, name));
        who.append(nameLine, el('div', 'small', mine ? `${copy.you} · ${entry.countryCode ?? copy.noCountry}` : entry.countryCode ?? copy.noCountry));
        const score = el('div', 'score');
        const time = formatRunTime(entry.durationMilliseconds ?? 0);
        if (type === 'Endless') score.append(el('div', '', ONLINE.copy.runs.floor(entry.floor ?? 0)), el('div', 'small', time));
        else score.append(el('div', '', time));
        row.append(el('div', 'rank', String(entry.rank ?? '')), avatar(entry.profilePictureUrl, name), who, score);
        return row;
      }),
    );
    this.panel.body.scrollTop = 0;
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
