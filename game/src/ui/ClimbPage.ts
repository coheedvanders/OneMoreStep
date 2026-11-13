import { adsEnabled } from '../ads/ads';
import { ADS } from '../config/adConfig';
import { CUSTOM_CLIMBS } from '../config/customClimbConfig';
import { ONLINE } from '../config/apiConfig';
import type { CustomClimbModel } from '../../../shared/src/services/OperationService';
import { climbAction, climbCode, climbState } from '../custom/myClimbs';
import { enterClimb, getClimb, newClimbPass, setClimbVisibility, setFavoriteClimb } from '../online/online';
import type { ApiResult } from '../online/apiCall';
import { treatBalance } from '../state/treatStore';
import { failureWords } from './CustomPanel';
import { avatar, el, OnlinePanel } from './OnlinePanel';

// A custom climb's page (owner, 2026-11-14; docs/CUSTOM_CLIMBS_PLAN.md Phase 4), over the Custom
// Challenge screen: its name, creator, floors and clears; PLAY, ENTER (a public climb: 25 treats
// or the day's free entry) or its pass (a private one); a pin; its leaderboard. The creator's own
// page also has the climb code and pass to share, NEW PASS, and the public/private switch.
// Everything from the API goes in as text. Look and words TEMPORARY.

export interface ClimbPageHooks {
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

  constructor(climb: CustomClimbModel, worldName: string, private readonly hooks: ClimbPageHooks) {
    this.climb = climb;
    this.panel = new OnlinePanel(climb.name ?? '', worldName, () => hooks.onClosed());
    if (adsEnabled) this.panel.leaveRoomBelow(ADS.bannerRoomPx);
    this.draw();
    // A list's copy doesn't know this player's access or pin; read the climb as they see it.
    void this.reload();
  }

  close(): void {
    this.panel.close();
  }

  private async reload(): Promise<void> {
    const result = await getClimb(this.climb.climbId ?? '');
    if (this.panel.isClosed) return;
    if (result.ok && result.value) {
      this.climb = result.value;
      this.draw();
    } else if (!result.ok) this.say(failureWords(result.failure), true);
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

  private draw(): void {
    const copy = CUSTOM_CLIMBS.copy;
    const c = this.climb;
    const parts: HTMLElement[] = [];

    const who = el('div', 'row');
    const owner = c.ownerName ?? copy.someone;
    const facts = el('div', 'who');
    facts.append(el('div', 'name', copy.by(owner)), el('div', 'small', `${copy.floors(c.floors ?? 0)} · ${copy.clears(c.clears ?? 0)} · ${c.visibility === 'private' ? copy.private : copy.public}`));
    who.append(avatar(c.ownerPictureRef, owner), facts);
    parts.push(who);
    if (c.isOwner) parts.push(el('p', 'small', copy.states[climbState(c)]));

    parts.push(this.actionBox());
    parts.push(this.status);

    const line = el('div', 'line');
    const pin = el('button', 'plain', c.isFavorite ? copy.unpin : copy.pin);
    pin.addEventListener('click', () => {
      const pinned = !this.climb.isFavorite;
      void this.run(pin, () => setFavoriteClimb(this.climb.climbId ?? '', pinned), () => {
        this.climb.isFavorite = pinned;
        this.draw();
        this.hooks.onChanged();
      });
    });
    line.append(pin);
    if (c.playableVersion != null) {
      const board = el('button', 'plain', copy.board);
      board.addEventListener('click', () => this.hooks.onBoard(this.climb));
      line.append(board);
    }
    parts.push(line);

    if (c.isOwner) parts.push(this.ownerBox());

    const box = el('div', 'field');
    box.append(...parts);
    this.panel.body.replaceChildren(box);
  }

  private actionBox(): HTMLElement {
    const copy = CUSTOM_CLIMBS.copy;
    const box = el('div', 'field');
    const action = climbAction(this.climb);
    if (action.kind === 'play') {
      const play = el('button', '', copy.play);
      play.addEventListener('click', () => {
        if (!this.busy) this.hooks.onPlay(this.climb, action.version);
      });
      box.append(play);
    } else if (action.kind === 'enter') {
      const enter = el('button', '', copy.enter(CUSTOM_CLIMBS.entryCost));
      enter.addEventListener('click', () => this.askEnter(enter));
      box.append(enter, el('div', 'small', copy.enterNote));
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

  private askEnter(button: HTMLButtonElement): void {
    const copy = CUSTOM_CLIMBS.copy;
    const yes = el('button', '', copy.enterYes);
    const no = el('button', 'plain', copy.cancel);
    const close = this.panel.sheet(copy.enterYes, [el('p', '', copy.enterConfirm(CUSTOM_CLIMBS.entryCost, treatBalance())), yes, no]);
    no.addEventListener('click', () => close());
    yes.addEventListener('click', () => {
      close();
      void this.run(button, () => enterClimb(this.climb.climbId ?? ''), (climb) => this.entered(climb));
    });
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
      const code = el('div', 'recovery-code small', copy.code(climbCode(c.climbId ?? '')));
      const pass = el('div', 'recovery-code', c.pass ?? '');
      const again = el('button', 'plain', copy.newPass);
      again.addEventListener('click', () =>
        this.confirm(copy.newPass, copy.newPassConfirm, () => void this.run(again, () => newClimbPass(c.climbId ?? ''), (climb) => this.changed(climb))),
      );
      box.append(code, pass, again);
    }
    const toPublic = c.visibility === 'private';
    const flip = el('button', 'plain', toPublic ? copy.makePublic : copy.makePrivate);
    flip.addEventListener('click', () =>
      this.confirm(flip.textContent ?? '', toPublic ? copy.publicConfirm : copy.privateConfirm, () => void this.run(flip, () => setClimbVisibility(c.climbId ?? '', toPublic ? 'public' : 'private'), (climb) => this.changed(climb))),
    );
    box.append(flip);
    return box;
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
