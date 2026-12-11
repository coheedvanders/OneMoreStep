import { adsEnabled } from '../ads/ads';
import { ADS } from '../config/adConfig';
import type { GuestProfileModel } from '../../../shared/src/services/GuestService';
import type { RunModel } from '../../../shared/src/services/OperationService';
import { ONLINE } from '../config/apiConfig';
import { HELP } from '../config/helpConfig';
import { allWorlds, GAME } from '../content/content';
import { countryOptions } from '../online/countries';
import { pictureChoices } from '../../../shared/src/content/schema';
import type { ApiFailure, ApiResult } from '../online/apiCall';
import { isGeneratedName, isUsername, messageLength } from '../online/identity';
import { assistCount, changeAssistMessage, changeCelebrationMessage, changeCountry, changeProfilePicture, changeUsername, deleteMyData, getProfile, getRunHistory, isDeletionPending, isGuestUnusable, myRecoveryCode, myUserId, newRecoveryCode, onlineState, pendingRuns, recoverWithCode, retryNow } from '../online/online';
import { isTermsFailure, termsNeeded } from '../online/terms';
import { askTerms as askTermsSheet } from './termsSheet';
import { formatRunTime } from '../state/runRecordsStore';
import { avatar, el, failureText, OnlinePanel } from './OnlinePanel';

// The player's profile (owner, 2026-11-02; GAME_DESIGN.md §10.6): picture, name and country; a
// MY RUNS tab with the runs still waiting to send and the API's history, newest first; and a
// RECOVERY tab with the recovery code (owner, 2026-12-11).

export class ProfilePanel {
  private readonly panel: OnlinePanel;
  private readonly onPictureChanged: () => void;
  private readonly onPictureChosen: (ref: string | null | undefined) => void;
  private readonly onClosed: () => void;
  private tab = 0;
  private profile: GuestProfileModel | null = null;
  private deleted = false;

  constructor(handlers: { onPictureChanged: () => void; onPictureChosen: (ref: string | null | undefined) => void; onClosed: () => void; onTyping?: (typing: boolean) => void }) {
    this.onPictureChanged = handlers.onPictureChanged;
    this.onPictureChosen = handlers.onPictureChosen;
    this.onClosed = handlers.onClosed;
    const copy = ONLINE.copy.profile;
    this.panel = new OnlinePanel(copy.title, '', this.onClosed);
    // World selection's banner stays up below the panel (GAME_DESIGN §13b).
    if (adsEnabled) this.panel.leaveRoomBelow(ADS.bannerRoomPx);
    // A text field up means the keyboard is, with the banner right above it.
    const isField = (event: Event) => event.target instanceof HTMLInputElement;
    this.panel.body.addEventListener('focusin', (event) => {
      if (isField(event)) handlers.onTyping?.(true);
    });
    this.panel.body.addEventListener('focusout', (event) => {
      if (isField(event)) handlers.onTyping?.(false);
    });
    this.panel.tabs([copy.tabProfile, copy.tabRuns, copy.tabRecovery], (i) => {
      this.tab = i;
      void this.showTab();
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
    else if (!myUserId() && (this.deleted || isDeletionPending())) this.panel.note(copy.deleting);
    else if (!myUserId()) {
      this.panel.note(copy.notReady, () => {
        retryNow();
        void this.showTab();
      });
    } else return false;
    return true;
  }

  private async showTab(): Promise<void> {
    if (this.tab === 1) return this.showRuns();
    if (this.tab === 2) return this.showRecovery();
    return this.showProfile();
  }

  private showRecovery(message = ''): void {
    if (this.noProfile()) return;
    this.panel.body.replaceChildren(...(message ? [el('div', 'status', message)] : []), this.recoveryField());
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
    this.profile = profile;

    // The picture.
    const pictureBox = el('div', 'picture');
    const pictureNow = el('div');
    pictureNow.append(avatar(profile.profilePictureRef, name));
    const pictureStatus = el('div', 'small');
    const changePicture = el('button', 'plain', copy.changePicture);
    changePicture.addEventListener('click', () => {
      this.say(pictureStatus, '');
      this.openPictures(pictureNow, pictureStatus);
    });
    pictureBox.append(pictureNow, changePicture, pictureStatus);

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
    const nameHidden = el('div', 'small bad', profile.isUsernameHidden ? copy.nameHidden : '');
    const saveName = async () => {
      const wanted = nameInput.value.trim();
      if (!isUsername(wanted)) return this.say(nameStatus, copy.nameRule, true);
      save.disabled = true;
      this.say(nameStatus, ONLINE.copy.loading);
      // Typed: the terms come first. A generated name, or the one they have, needs none.
      const typed = !isGeneratedName(wanted) && wanted !== this.profile?.username;
      const result = await (typed ? this.withTerms(() => changeUsername(wanted)) : changeUsername(wanted));
      save.disabled = false;
      if (!result) return this.say(nameStatus, copy.terms.declined, true);
      if (result.ok) {
        this.profile = result.value ?? this.profile;
        // The same text sent again stays hidden: then the note says so, not "saved".
        const stillHidden = !!this.profile?.isUsernameHidden;
        nameHidden.textContent = stillHidden ? copy.nameHidden : '';
        return this.say(nameStatus, stillHidden ? '' : copy.saved);
      }
      if (result.failure.kind === 'taken') return this.say(nameStatus, copy.nameTaken, true);
      if (result.failure.kind === 'invalid' && result.failure.code === 'USERNAME_NOT_ALLOWED') return this.say(nameStatus, copy.nameNotAllowed, true);
      if (result.failure.kind === 'invalid') return this.say(nameStatus, result.failure.code === 'REQUEST_TOO_LARGE' ? copy.tooLarge : copy.nameRule, true);
      this.showFailure(nameStatus, result.failure);
    };
    save.addEventListener('click', () => void saveName());
    nameInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') void saveName();
    });
    nameLine.append(nameInput, save);
    nameField.append(el('label', '', copy.name), nameLine, nameHidden, nameStatus);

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

    const assists = el('div', 'status');
    assists.hidden = true;
    void assistCount().then((n) => {
      if (n === null) return;
      assists.textContent = HELP.copy.profileAssists(n);
      assists.hidden = false;
    });

    const parts: HTMLElement[] = [pictureBox, assists, nameField, this.messageField({
      label: copy.message,
      placeholder: copy.messagePlaceholder,
      current: profile.celebrationMessage ?? '',
      hidden: !!profile.isCelebrationMessageHidden,
      send: changeCelebrationMessage,
      isHidden: (saved) => !!saved?.isCelebrationMessageHidden,
    }), this.messageField({
      label: copy.assistMessage,
      placeholder: copy.assistMessagePlaceholder,
      current: profile.assistMessage ?? '',
      hidden: !!profile.isAssistMessageHidden,
      send: changeAssistMessage,
      isHidden: (saved) => !!saved?.isAssistMessageHidden,
    }), countryField];
    const waiting = pendingRuns().length;
    if (waiting > 0) parts.push(el('div', 'status', copy.waiting(waiting)));
    parts.push(this.accountField());
    this.panel.body.replaceChildren(...parts);
  }

  // The celebration message (owner, 2026-11-03) and the assist message (2026-12-11): saved with
  // SAVE; empty removes it. Over the limit it stays as typed, with the count in red.
  private messageField(options: {
    label: string;
    placeholder: string;
    current: string;
    hidden: boolean;
    send: (message: string | null) => Promise<ApiResult<GuestProfileModel | null>>;
    isHidden: (saved: GuestProfileModel | null) => boolean;
  }): HTMLElement {
    const copy = ONLINE.copy.profile;
    const max = ONLINE.messageMaxChars;
    const { label, placeholder, current, hidden, send, isHidden } = options;
    const field = el('div', 'field');
    const line = el('div', 'line');
    const input = el('input');
    input.value = current;
    input.placeholder = placeholder;
    input.autocomplete = 'off';
    const save = el('button', '', copy.save);
    const count = el('div', 'small');
    const status = el('div', 'small');
    const hiddenNote = el('div', 'small bad', hidden ? copy.messageHidden : '');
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
      // Clearing it needs no terms.
      const result = await (wanted ? this.withTerms(() => send(wanted)) : send(null));
      recount();
      if (!result) return this.say(status, copy.terms.declined, true);
      if (result.ok) {
        this.profile = result.value ?? this.profile;
        const stillHidden = isHidden(this.profile);
        hiddenNote.textContent = stillHidden ? copy.messageHidden : '';
        if (stillHidden) return this.say(status, '');
        return this.say(status, wanted ? copy.saved : copy.messageCleared);
      }
      if (result.failure.kind === 'invalid') return this.say(status, (result.failure.code === 'REQUEST_TOO_LARGE' ? copy.tooLarge : copy.messageErrors[result.failure.code ?? '']) ?? copy.messageInvalid, true);
      this.showFailure(status, result.failure);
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
    field.append(el('label', '', label), line, hiddenNote, count, status);
    return field;
  }

  // The recovery code (owner, 2026-11-12): this device's copy, NEW CODE with a confirm, and
  // recovering an account from another device. Saving the code is up to the player.
  private recoveryField(): HTMLElement {
    const copy = ONLINE.copy.profile.recovery;
    const field = el('div', 'field');
    // Masked until asked for (owner, 2026-12-11), so it isn't read over a shoulder or in a screenshot.
    let code = myRecoveryCode();
    let visible = false;
    const shown = el('div', 'recovery-code');
    const toggle = el('button', 'plain');
    const draw = () => {
      shown.textContent = !code ? copy.none : visible ? code : copy.masked;
      shown.classList.toggle('small', !code);
      toggle.textContent = visible ? copy.hide : copy.show;
      toggle.hidden = !code;
    };
    toggle.addEventListener('click', () => {
      visible = !visible;
      draw();
    });
    draw();
    const status = el('div', 'small');
    const renew = el('button', 'plain', copy.newCode);
    // A code just made is shown, so it can be kept.
    renew.addEventListener('click', () =>
      this.askNewCode((made) => {
        code = made;
        visible = true;
        draw();
      }, status),
    );
    const have = el('button', 'plain', copy.have);
    have.addEventListener('click', () => this.askRecover());
    field.append(el('label', '', copy.label), shown, toggle, el('div', 'small', copy.note), renew, status, have);
    return field;
  }

  private askNewCode(onMade: (code: string) => void, where: HTMLElement): void {
    const copy = ONLINE.copy.profile.recovery;
    const status = el('div', 'small');
    const confirm = el('button', '', copy.newConfirm);
    const keep = el('button', 'plain', copy.newKeep);
    const close = this.panel.sheet(copy.newTitle, [el('p', '', copy.newBody), status, confirm, keep]);
    keep.addEventListener('click', close);
    confirm.addEventListener('click', () => {
      confirm.disabled = keep.disabled = true;
      this.say(status, ONLINE.copy.loading);
      void newRecoveryCode().then((result) => {
        confirm.disabled = keep.disabled = false;
        if (this.panel.isClosed) return;
        if (!result.ok || !result.value) {
          if (!myUserId()) close();
          return result.ok ? this.say(status, ONLINE.copy.failure.offline, true) : this.showFailure(status, result.failure);
        }
        onMade(result.value);
        this.say(where, copy.made);
        close();
      });
    });
  }

  private askRecover(): void {
    const copy = ONLINE.copy.profile.recovery;
    const input = el('input');
    input.placeholder = copy.recoverPlaceholder;
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.maxLength = 12;
    input.autocapitalize = 'characters';
    const status = el('div', 'small');
    const recover = el('button', '', copy.recover);
    const cancel = el('button', 'plain', copy.cancel);
    const close = this.panel.sheet(copy.recoverTitle, [el('p', '', copy.recoverBody), input, status, recover, cancel]);
    cancel.addEventListener('click', close);
    const go = () => {
      if (recover.disabled) return;
      recover.disabled = cancel.disabled = true;
      this.say(status, ONLINE.copy.loading);
      void recoverWithCode(input.value).then((result) => {
        recover.disabled = cancel.disabled = false;
        if (this.panel.isClosed) return;
        if (!result.ok) {
          const wrong = result.failure.kind === 'invalid' && result.failure.code === 'RECOVERY_CODE_INVALID';
          return this.say(status, wrong ? copy.invalid : failureText(result.failure), true);
        }
        close();
        this.profile = null;
        this.onPictureChanged();
        this.showRecovery(copy.recovered);
      });
    };
    recover.addEventListener('click', go);
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') go();
    });
  }

  // Delete my data, with a clear warning and a second step.
  private accountField(): HTMLElement {
    const copy = ONLINE.copy.profile;
    const box = el('div', 'account');
    const open = el('button', 'danger', copy.deleteData);
    open.addEventListener('click', () => this.askDelete());
    box.append(open);
    return box;
  }

  private askDelete(): void {
    const copy = ONLINE.copy.profile.deleteConfirm;
    const status = el('div', 'small');
    const confirm = el('button', 'danger', copy.confirm);
    const keep = el('button', 'plain', copy.keep);
    const close = this.panel.sheet(copy.title, [el('p', '', copy.body), el('p', '', copy.keeps), status, confirm, keep]);
    keep.addEventListener('click', close);
    confirm.addEventListener('click', () => {
      confirm.disabled = keep.disabled = true;
      this.say(status, ONLINE.copy.loading);
      void deleteMyData().then((result) => {
        confirm.disabled = keep.disabled = false;
        // A 404: the API has no such guest already, and this device has started over.
        if (result.ok || result.failure.kind === 'notFound') {
          close();
          this.deleted = true;
          this.profile = null;
          this.onPictureChanged();
          if (!this.panel.isClosed) this.panel.note(ONLINE.copy.profile.deleting);
          return;
        }
        if (!myUserId()) {
          close();
          return void this.showTab();
        }
        this.say(status, failureText(result.failure), true);
      });
    });
  }

  // A failure with the right words. When it means this guest is gone or can't be used any
  // more, the whole profile changes to say so.
  // The available pictures with a large preview: a tap only previews, SELECT saves. The 200's
  // profile updates what shows; on a failure the modal and the current picture stay.
  private openPictures(pictureNow: HTMLElement, pictureStatus: HTMLElement): void {
    const copy = ONLINE.copy.profile;
    const current = this.profile?.profilePictureRef;
    let chosen = current;
    const preview = el('div', 'picture-preview');
    const choices = el('div', 'picture-grid');
    const status = el('div', 'small');
    const select = el('button', '', copy.selectPicture);
    const cancel = el('button', 'plain', copy.cancelPicture);
    const show = () => {
      preview.replaceChildren(avatar(chosen, this.profile?.username ?? ''));
      choices.replaceChildren(
        ...pictureChoices(GAME.profilePictures, chosen).map((choice) => {
          const option = el('button', choice.current ? 'picked' : '');
          option.setAttribute('aria-label', copy.pictureOption);
          option.setAttribute('aria-pressed', String(choice.current));
          option.append(avatar(choice.name, ''));
          option.addEventListener('click', () => {
            chosen = choice.name;
            this.say(status, '');
            show();
          });
          return option;
        }),
      );
      select.disabled = !chosen || chosen === current;
    };
    const setBusy = (busy: boolean) => {
      for (const button of [select, cancel, ...choices.querySelectorAll('button')]) button.disabled = busy;
    };
    const close = this.panel.sheet(copy.picturesTitle, [preview, choices, status, select, cancel]);
    cancel.addEventListener('click', close);
    select.addEventListener('click', () => {
      void (async () => {
        if (!chosen) return;
        setBusy(true);
        this.say(status, ONLINE.copy.loading);
        const result = await changeProfilePicture(chosen);
        if (this.panel.isClosed) return;
        if (!result.ok) {
          setBusy(false);
          select.disabled = false;
          if (!myUserId()) close();
          return this.showFailure(status, result.failure);
        }
        this.profile = result.value ?? this.profile;
        pictureNow.replaceChildren(avatar(this.profile?.profilePictureRef, this.profile?.username ?? ''));
        this.onPictureChosen(this.profile?.profilePictureRef);
        this.say(pictureStatus, copy.saved);
        close();
      })();
    });
    show();
  }

  private showFailure(where: HTMLElement, failure: ApiFailure): void {
    if (!myUserId()) void this.showTab();
    else this.say(where, failureText(failure), true);
  }

  // Saves a typed name or message, asking for the terms first if they're not accepted, or again
  // if the API says they're not. Null: the player said not now.
  private async withTerms(save: () => Promise<ApiResult<GuestProfileModel | null>>): Promise<ApiResult<GuestProfileModel | null> | null> {
    if (this.profile && termsNeeded(this.profile) && !(await this.askTerms())) return null;
    const result = await save();
    if (result.ok || !isTermsFailure(result.failure)) return result;
    const fresh = await getProfile();
    if (fresh.ok && fresh.value) this.profile = fresh.value;
    return (await this.askTerms()) ? save() : null;
  }

  // The terms and the online-safety reminder (ui/termsSheet.ts); true once they're accepted.
  private async askTerms(): Promise<boolean> {
    const holder = { current: this.profile };
    const accepted = await askTermsSheet(this.panel, holder);
    this.profile = holder.current;
    return accepted;
  }

  private say(where: HTMLElement, text: string, bad = false): void {
    where.textContent = text;
    where.classList.toggle('bad', bad);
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
    body.replaceChildren(el('div', 'note', ONLINE.copy.runs.keptFor), list);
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
