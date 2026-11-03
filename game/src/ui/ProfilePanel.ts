import { adsEnabled } from '../ads/ads';
import { ADS } from '../config/adConfig';
import type { GuestProfileModel } from '../../../shared/src/services/GuestService';
import type { RunModel } from '../../../shared/src/services/OperationService';
import { ONLINE } from '../config/apiConfig';
import { allWorlds } from '../content/content';
import { countryOptions } from '../online/countries';
import { isUsername, messageLength } from '../online/identity';
import { changeCelebrationMessage, changeCountry, changePicture, changeUsername, getProfile, getRunHistory, isGuestUnusable, myUserId, onlineState, pendingRuns, retryNow } from '../online/online';
import { formatRunTime } from '../state/runRecordsStore';
import { avatar, el, failureText, OnlinePanel } from './OnlinePanel';

// The player's profile (owner, 2026-11-02; GAME_DESIGN.md §10.6): picture, name and country,
// and a MY RUNS tab with the runs still waiting to send and the API's history, newest first.

export class ProfilePanel {
  private readonly panel: OnlinePanel;
  private readonly onPictureChanged: () => void;
  private readonly onClosed: () => void;
  private tab = 0;
  private uploading = false;

  constructor(handlers: { onPictureChanged: () => void; onClosed: () => void; onTyping?: (typing: boolean) => void }) {
    this.onPictureChanged = handlers.onPictureChanged;
    this.onClosed = handlers.onClosed;
    const copy = ONLINE.copy.profile;
    this.panel = new OnlinePanel(copy.title, '', this.onClosed);
    // World selection's banner stays up below the panel (GAME_DESIGN §13b).
    if (adsEnabled) this.panel.leaveRoomBelow(ADS.bannerRoomPx);
    // A text field up means the keyboard is, with the banner right above it.
    const isField = (event: Event) => event.target instanceof HTMLInputElement && event.target.type !== 'file';
    this.panel.body.addEventListener('focusin', (event) => {
      if (isField(event)) handlers.onTyping?.(true);
    });
    this.panel.body.addEventListener('focusout', (event) => {
      if (isField(event)) handlers.onTyping?.(false);
    });
    this.panel.tabs([copy.tabProfile, copy.tabRuns], (i) => {
      this.tab = i;
      void (i === 0 ? this.showProfile() : this.showRuns());
    });
    void this.showProfile();
  }

  close(): void {
    this.panel.close();
  }

  // Why there is no profile to show, or null when there is one.
  private noProfile(): boolean {
    const copy = ONLINE.copy.profile;
    if (isGuestUnusable()) this.panel.note(copy.unusable);
    else if (onlineState() === 'noStorage') this.panel.note(copy.noStorage);
    else if (!myUserId()) {
      this.panel.note(copy.notReady, () => {
        retryNow();
        void (this.tab === 0 ? this.showProfile() : this.showRuns());
      });
    } else return false;
    return true;
  }

  private async showProfile(): Promise<void> {
    if (this.noProfile()) return;
    this.panel.note(ONLINE.copy.loading);
    const result = await getProfile();
    if (this.panel.isClosed || this.tab !== 0) return;
    if (!result.ok) {
      if (!this.noProfile()) this.panel.note(failureText(result.failure), () => void this.showProfile());
      return;
    }
    if (!result.value) return this.panel.note(ONLINE.copy.failure.offline, () => void this.showProfile());
    this.drawProfile(result.value);
  }

  private drawProfile(profile: GuestProfileModel): void {
    const copy = ONLINE.copy.profile;
    const name = profile.username ?? '';

    // The picture.
    const pictureBox = el('div', 'picture');
    const face = avatar(profile.profilePictureUrl, name);
    const status = el('div', 'status');
    const pick = el('input');
    pick.type = 'file';
    pick.accept = ONLINE.picture.types.join(',');
    pick.hidden = true;
    const change = el('button', '', copy.changePicture);
    change.disabled = this.uploading;
    change.addEventListener('click', () => pick.click());
    pick.addEventListener('change', () => {
      const file = pick.files?.[0];
      pick.value = '';
      if (file) void this.upload(file, change, status);
    });
    pictureBox.append(face, change, status, pick);

    // The name.
    const nameField = el('div', 'field');
    const nameLine = el('div', 'line');
    const nameInput = el('input');
    nameInput.value = name;
    nameInput.maxLength = 16;
    nameInput.autocomplete = 'off';
    nameInput.spellcheck = false;
    const save = el('button', '', copy.save);
    const nameStatus = el('div', 'small');
    const saveName = async () => {
      const wanted = nameInput.value.trim();
      if (!isUsername(wanted)) return this.say(nameStatus, copy.nameRule, true);
      save.disabled = true;
      this.say(nameStatus, ONLINE.copy.loading);
      const result = await changeUsername(wanted);
      save.disabled = false;
      if (result.ok) return this.say(nameStatus, copy.saved);
      if (result.failure.kind === 'taken') return this.say(nameStatus, copy.nameTaken, true);
      if (result.failure.kind === 'invalid' && result.failure.code === 'USERNAME_NOT_ALLOWED') return this.say(nameStatus, copy.nameNotAllowed, true);
      if (result.failure.kind === 'invalid') return this.say(nameStatus, copy.nameRule, true);
      this.say(nameStatus, failureText(result.failure), true);
    };
    save.addEventListener('click', () => void saveName());
    nameInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') void saveName();
    });
    nameLine.append(nameInput, save);
    nameField.append(el('label', '', copy.name), nameLine, nameStatus);

    // The country: saved when changed. Once set it can be changed but not blanked (the API's
    // updateProfile needs a country).
    const countryField = el('div', 'field');
    const select = el('select');
    if (!profile.countryCode) {
      const none = el('option', '', copy.noCountry);
      none.value = '';
      select.append(none);
    }
    for (const { code, name: countryName } of countryOptions()) {
      const option = el('option', '', countryName);
      option.value = code;
      select.append(option);
    }
    select.value = profile.countryCode ?? '';
    let current = select.value;
    const countryStatus = el('div', 'small');
    select.addEventListener('change', () => {
      const wanted = select.value;
      if (!wanted) return;
      this.say(countryStatus, ONLINE.copy.loading);
      void changeCountry(wanted).then((result) => {
        if (result.ok) {
          current = wanted;
          select.querySelector('option[value=""]')?.remove();
          return this.say(countryStatus, copy.saved);
        }
        select.value = current;
        this.say(countryStatus, failureText(result.failure), true);
      });
    });
    countryField.append(el('label', '', copy.country), select, countryStatus);

    const parts: HTMLElement[] = [pictureBox, nameField, this.messageField(profile.celebrationMessage ?? ''), countryField];
    const waiting = pendingRuns().length;
    if (waiting > 0) parts.push(el('div', 'status', copy.waiting(waiting)));
    this.panel.body.replaceChildren(...parts);
  }

  // The celebration message (owner, 2026-11-03): saved with SAVE; empty removes it. Over the
  // limit it stays as typed, with the count in red, so the player can trim it.
  private messageField(current: string): HTMLElement {
    const copy = ONLINE.copy.profile;
    const max = ONLINE.messageMaxChars;
    const field = el('div', 'field');
    const line = el('div', 'line');
    const input = el('input');
    input.value = current;
    input.placeholder = copy.messagePlaceholder;
    input.autocomplete = 'off';
    const save = el('button', '', copy.save);
    const count = el('div', 'small');
    const status = el('div', 'small');
    const recount = () => {
      const n = messageLength(input.value);
      this.say(count, `${n}/${max}`, n > max);
      save.disabled = n > max;
    };
    const saveMessage = async () => {
      if (save.disabled) return;
      const wanted = input.value.trim();
      save.disabled = true;
      this.say(status, ONLINE.copy.loading);
      const result = await changeCelebrationMessage(wanted || null);
      recount();
      if (result.ok) return this.say(status, wanted ? copy.saved : copy.messageCleared);
      if (result.failure.kind === 'invalid') return this.say(status, copy.messageErrors[result.failure.code ?? ''] ?? copy.messageInvalid, true);
      this.say(status, failureText(result.failure), true);
    };
    input.addEventListener('input', () => {
      recount();
      this.say(status, '');
    });
    save.addEventListener('click', () => void saveMessage());
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') void saveMessage();
    });
    recount();
    line.append(input, save);
    field.append(el('label', '', copy.message), line, count, status);
    return field;
  }

  private say(where: HTMLElement, text: string, bad = false): void {
    where.textContent = text;
    where.classList.toggle('bad', bad);
  }

  private async upload(file: File, button: HTMLButtonElement, status: HTMLElement): Promise<void> {
    const copy = ONLINE.copy.profile.picture;
    this.uploading = true;
    button.disabled = true;
    this.say(status, copy.uploading);
    const outcome = await changePicture(file);
    this.uploading = false;
    if (this.panel.isClosed) {
      if (outcome === 'done') this.onPictureChanged();
      return;
    }
    button.disabled = false;
    if (outcome === 'done') {
      this.onPictureChanged();
      if (this.tab === 0) await this.showProfile();
      return;
    }
    this.say(status, copy[outcome], true);
  }

  private async showRuns(): Promise<void> {
    if (this.noProfile()) return;
    const { body } = this.panel;
    const waiting = pendingRuns().map((run) => this.runRow(run.worldId, run.worldType, run.floor, run.durationMilliseconds, new Date(run.completedAt), ONLINE.copy.runs.waiting, false));
    this.panel.note(ONLINE.copy.loading);
    const list = el('div');
    list.append(...waiting);
    const result = await getRunHistory();
    if (this.panel.isClosed || this.tab !== 1) return;
    if (!result.ok) {
      if (this.noProfile()) return;
      const fail = el('div');
      this.panel.note(failureText(result.failure), () => void this.showRuns());
      fail.append(...body.childNodes);
      body.replaceChildren(list, fail);
      return;
    }
    list.append(...(result.value?.runs ?? []).map((run) => this.historyRow(run)));
    if (list.childElementCount === 0) return this.panel.note(ONLINE.copy.runs.empty);
    body.replaceChildren(list);
    this.addMore(list, result.value?.nextCursor);
  }

  // LOAD MORE, while there are more pages.
  private addMore(list: HTMLElement, cursor: string | null | undefined): void {
    if (!cursor) return;
    const box = el('div', 'note');
    const more = el('button', '', ONLINE.copy.runs.more);
    more.addEventListener('click', () => {
      more.disabled = true;
      void getRunHistory(cursor).then((result) => {
        if (this.panel.isClosed) return;
        if (!result.ok) {
          more.disabled = false;
          return;
        }
        box.remove();
        list.append(...(result.value?.runs ?? []).map((run) => this.historyRow(run)));
        this.addMore(list, result.value?.nextCursor);
      });
    });
    box.append(more);
    this.panel.body.append(box);
  }

  private historyRow(run: RunModel): HTMLElement {
    const copy = ONLINE.copy.runs;
    const rejected = run.status === 'Rejected';
    return this.runRow(run.worldId, run.worldType, run.floor, run.durationMilliseconds, run.dateTimeCompleted, rejected ? copy.rejected : copy.completed, rejected);
  }

  private runRow(worldId: string | undefined, worldType: string | undefined, floor: number | null | undefined, ms: number | undefined, when: Date | undefined, status: string, bad: boolean): HTMLElement {
    const copy = ONLINE.copy;
    const row = el('div', 'row');
    const world = allWorlds().find((w) => w.id === worldId)?.name ?? worldId ?? '';
    const atlas = worldType === 'Atlas';
    const who = el('div', 'who');
    who.append(el('div', 'name', `${atlas ? copy.boards.atlas : copy.boards.endless} · ${world}`), el('div', 'small', when ? when.toLocaleString() : ''));
    const score = el('div', 'score');
    const time = formatRunTime(ms ?? 0);
    score.append(el('div', '', atlas ? time : `${copy.runs.floor(floor ?? 0)} · ${time}`), el('div', bad ? 'small bad' : 'small', status));
    row.append(who, score);
    return row;
  }
}
