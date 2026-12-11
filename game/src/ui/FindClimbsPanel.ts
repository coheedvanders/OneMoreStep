import { adsEnabled } from '../ads/ads';
import { ADS } from '../config/adConfig';
import { CUSTOM_CLIMBS } from '../config/customClimbConfig';
import { ONLINE } from '../config/apiConfig';
import type { CustomClimbModel } from '../../../shared/src/services/OperationService';
import { readClimbCode } from '../custom/myClimbs';
import { enterClimb, searchClimbs } from '../online/online';
import { failureWords } from './CustomPanel';
import { el, OnlinePanel } from './OnlinePanel';

// FIND on the Custom Challenge screen (owner, 2026-11-14; Phase 4; PUBLIC and PRIVATE tabs,
// 2026-12-11): public climbs by the start of
// their name (the API's search, every world, so others are marked), and a private climb opened
// with its climb code and pass (links and a QR: online/climbLink.ts). Picking one hands it to
// the screen, which opens its page. Look and words TEMPORARY.

export class FindClimbsPanel {
  private readonly panel: OnlinePanel;
  private readonly results = el('div');
  private readonly status = el('div', 'status');
  private cursor: string | null = null;
  private query = '';
  private busy = false;

  // onPick: `entered` when the climb came from its code and pass (the player is in already).
  constructor(private readonly worldId: string, private readonly onPick: (climb: CustomClimbModel, entered: boolean) => void, onClosed: () => void) {
    const copy = CUSTOM_CLIMBS.copy;
    this.panel = new OnlinePanel(copy.findTitle, '', onClosed);
    if (adsEnabled) this.panel.leaveRoomBelow(ADS.bannerRoomPx);

    const search = el('div', 'field');
    const name = el('input');
    name.placeholder = copy.searchPlaceholder;
    name.maxLength = CUSTOM_CLIMBS.nameMax;
    name.autocomplete = 'off';
    const go = el('button', '', copy.search);
    const start = () => void this.search(name.value.trim(), go);
    go.addEventListener('click', start);
    name.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') start();
    });
    const line = el('div', 'line');
    line.append(name, go);
    search.append(el('div', '', copy.searchLabel), line);

    const secret = el('div', 'field');
    const code = el('input');
    code.placeholder = copy.codePlaceholder;
    code.maxLength = 24;
    code.autocomplete = 'off';
    const pass = el('input');
    pass.placeholder = copy.passPlaceholder;
    pass.maxLength = 16;
    pass.autocomplete = 'off';
    const open = el('button', '', copy.open);
    const secretStatus = el('div', 'status');
    open.addEventListener('click', () => void this.openPrivate(code.value, pass.value.trim(), open, secretStatus));
    secret.append(el('div', '', copy.privateLabel), el('div', 'small', copy.privateHint), code, pass, open, secretStatus);

    // Public climbs are searched by name; a private one is opened with its code and pass.
    this.panel.tabs([...copy.findTabs], (i) => this.panel.body.replaceChildren(...(i === 0 ? [search, this.status, this.results] : [secret])), 0)(0);
  }

  close(): void {
    this.panel.close();
  }

  private async search(query: string, button: HTMLButtonElement, more = false): Promise<void> {
    const copy = CUSTOM_CLIMBS.copy;
    if (this.busy) return;
    if (!more && query.length < CUSTOM_CLIMBS.searchMin) {
      this.status.textContent = copy.searchShort;
      return;
    }
    this.busy = true;
    button.disabled = true;
    this.status.textContent = ONLINE.copy.loading;
    this.status.classList.remove('bad');
    const result = await searchClimbs(more ? this.query : query, more ? this.cursor : null);
    this.busy = false;
    button.disabled = false;
    if (this.panel.isClosed) return;
    if (!result.ok) {
      this.status.textContent = failureWords(result.failure);
      this.status.classList.add('bad');
      return;
    }
    if (!more) {
      this.query = query;
      this.results.replaceChildren();
    }
    this.results.querySelector('.more-box')?.remove();
    this.cursor = result.value.nextCursor;
    this.results.append(...result.value.climbs.map((climb) => this.row(climb)));
    this.status.textContent = this.results.childElementCount ? '' : copy.noResults;
    if (this.cursor) {
      const box = el('div', 'note more-box');
      const next = el('button', '', copy.more);
      next.addEventListener('click', () => void this.search(this.query, next, true));
      box.append(next);
      this.results.append(box);
    }
  }

  private row(climb: CustomClimbModel): HTMLElement {
    const copy = CUSTOM_CLIMBS.copy;
    const here = climb.baseWorldId === this.worldId;
    const row = el('div', 'row');
    const who = el('div', 'who');
    who.append(el('div', 'name', climb.name ?? ''), el('div', 'small', here ? copy.by(climb.ownerName ?? copy.someone) : copy.otherWorld));
    const score = el('div', 'score');
    score.append(el('div', '', copy.floors(climb.floors ?? 0)), el('div', 'small', copy.clears(climb.clears ?? 0)));
    row.append(who, score);
    if (here) {
      row.style.cursor = 'pointer';
      row.addEventListener('click', () => this.onPick(climb, false));
    }
    return row;
  }

  // Entering checks the pass (free for a private climb); a wrong one counts towards the API's
  // 10 tries an hour.
  private async openPrivate(typedCode: string, pass: string, button: HTMLButtonElement, status: HTMLElement): Promise<void> {
    const copy = CUSTOM_CLIMBS.copy;
    if (this.busy) return;
    const climbId = readClimbCode(typedCode);
    status.classList.add('bad');
    if (!climbId) return void (status.textContent = copy.badCode);
    if (!pass) return void (status.textContent = copy.errors.PASS_REQUIRED);
    this.busy = true;
    button.disabled = true;
    status.textContent = ONLINE.copy.loading;
    status.classList.remove('bad');
    const result = await enterClimb(climbId, pass);
    this.busy = false;
    button.disabled = false;
    if (this.panel.isClosed) return;
    if (!result.ok || !result.value) {
      status.textContent = result.ok ? copy.errors.CLIMB_NOT_FOUND : failureWords(result.failure);
      status.classList.add('bad');
      return;
    }
    if (result.value.baseWorldId !== this.worldId) {
      status.textContent = copy.otherWorld;
      status.classList.add('bad');
      return;
    }
    status.textContent = '';
    this.onPick(result.value, true);
  }
}
