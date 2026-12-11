import { drawQr } from './qr';
import { TREATS } from '../config/treatConfig';
import { allWorlds, assetUrl } from '../content/content';
import { getSelectedWorld } from '../state/worldSelectionStore';
import type { ApiFailure } from '../online/apiCall';
import { newUuid } from '../online/identity';
import { claimGifts, findTreatReceiver, getGifts, getTreatCode, onlineEnabled, sendTreats } from '../online/online';
import { normalizeTreatCode } from '../online/treatLink';
import { shareEnabled, shareTreatRequest } from '../rating/rating';
import { treatBalance } from '../state/treatStore';
import { el, failureText, OnlinePanel } from './OnlinePanel';

// The treat icon's panel (owner, 2026-12-11; GAME_DESIGN §2 "Treats"): the balance over three
// tabs. RECEIVE has the gifts waiting to be claimed, and a QR and a link to ask for more; SEND
// sends treats to a friend's code; USE shows with pictures what treats are for. Opened with a code (a treat link opened the app), it goes
// straight to SEND. Look TEMPORARY, the online panels' own.

const copy = TREATS.copy;
const fill = (text: string, values: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ''));

const CSS = `
.treat-qr { display: block; width: min(260px, 70vw); height: auto; margin: 8px auto; image-rendering: pixelated; background: #fff; border-radius: 12px; }
.treat-actions { display: flex; flex-direction: column; gap: 10px; margin: 18px 4px; }
.treat-center { text-align: center; margin: 8px 4px; }
.treat-balance { display: flex; align-items: center; justify-content: center; gap: 8px; margin: 6px 4px 10px; font-size: 24px; }
.treat-balance img { width: 34px; height: 34px; object-fit: contain; }
.treat-use { display: flex; align-items: center; gap: 14px; margin: 0 2px 12px; padding: 10px; border-radius: 20px; background: #fff; border: 4px solid #e3d3b6; font-size: 21px; font-weight: 700; line-height: 1.2; }
.treat-picture { position: relative; flex: none; width: 112px; height: 100px; border-radius: 14px; overflow: hidden; background: #dff0e6 center / cover; display: flex; align-items: center; justify-content: center; }
.treat-picture canvas { max-width: 100%; max-height: 100%; }
.treat-picture svg { width: 64px; height: 64px; }
`;

function addStyle(): void {
  if (document.getElementById('treat-panel-style')) return;
  const style = el('style');
  style.id = 'treat-panel-style';
  style.textContent = CSS;
  document.head.append(style);
}

function button(label: string, onPress: () => void, className = ''): HTMLButtonElement {
  const node = el('button', className, label);
  node.addEventListener('click', onPress);
  return node;
}

// The part of a sheet inside `box` (x1, y1, x2, y2), drawn once the image is here.
function crop(url: string, [x1, y1, x2, y2]: readonly number[]): HTMLCanvasElement {
  const canvas = el('canvas');
  canvas.width = (x2 - x1) / 2;
  canvas.height = (y2 - y1) / 2;
  const image = new Image();
  image.onload = () => canvas.getContext('2d')?.drawImage(image, x1, y1, x2 - x1, y2 - y1, 0, 0, canvas.width, canvas.height);
  image.src = url;
  return canvas;
}

function sendFailure(failure: ApiFailure): string {
  const code = 'code' in failure ? failure.code : undefined;
  if (code === 'TREAT_CODE_NOT_FOUND') return copy.notFound;
  if (code === 'CANNOT_GIFT_SELF') return copy.self;
  if (code === 'DAILY_SEND_LIMIT') return copy.limit;
  if (code === 'INSUFFICIENT_TREATS') return copy.notEnough;
  return failureText(failure);
}

export class TreatPanel {
  private readonly panel: OnlinePanel;
  // Bumped on every view change, so an answer for a view already left is dropped.
  private view = 0;

  private readonly icon: string | null;

  // icon: the treat art as a data URL, from the scene that has it loaded.
  constructor(onClosed: () => void, sendTo: string | null = null, icon: string | null = null) {
    addStyle();
    this.icon = icon;
    this.panel = new OnlinePanel(copy.title, '', onClosed);
    if (!onlineEnabled()) {
      this.panel.body.replaceChildren(this.balanceLine(), el('div', 'note', copy.offline), ...this.uses());
      return;
    }
    const first = sendTo ? 1 : 0;
    this.panel.tabs([copy.tabReceive, copy.tabSend, copy.tabUse], (i) => (i === 0 ? this.showReceive() : i === 1 ? this.showSend(null) : this.showUses()), first);
    if (sendTo) this.showSend(sendTo);
    else this.showReceive();
  }

  close(): void {
    this.panel.close();
  }

  private balanceLine(): HTMLElement {
    const line = el('div', 'treat-balance');
    if (this.icon) {
      const image = el('img');
      image.src = this.icon;
      image.alt = '';
      line.append(image);
    }
    line.append(el('strong', '', fill(copy.balance, { n: treatBalance() })));
    return line;
  }

  // A picture card for each thing treats buy: the world's shop stall, then its own scenery
  // with a plus (building) and a trophy (playing).
  private uses(): HTMLElement[] {
    const world = allWorlds().find((w) => w.id === getSelectedWorld()) ?? allWorlds()[0];
    const card = (words: string, picture: HTMLElement) => {
      const node = el('div', 'treat-use');
      node.append(picture, el('span', '', words));
      return node;
    };
    const scenery = (tier: number, drawing: string) => {
      const picture = el('div', 'treat-picture');
      picture.style.backgroundImage = `url("${assetUrl(world.tiers[Math.min(tier, world.tiers.length - 1)].background)}")`;
      picture.innerHTML = `<svg viewBox="0 0 48 48">${drawing}</svg>`;
      return picture;
    };
    const shop = el('div', 'treat-picture');
    const stall = world.platforms.store;
    if (stall) shop.append(crop(assetUrl(stall.image), stall.frames[0]));
    return [
      card(copy.useShop, shop),
      card(copy.useBuild, scenery(1, '<circle cx="24" cy="24" r="21" fill="#f6c945" stroke="#fff6e6" stroke-width="4"/><path d="M24 12v24M12 24h24" stroke="#fff6e6" stroke-width="7" stroke-linecap="round"/>')),
      card(copy.usePlay, scenery(2, '<circle cx="24" cy="24" r="21" fill="#46a566" stroke="#fff6e6" stroke-width="4"/><path d="M19 14l17 10-17 10z" fill="#fff6e6"/>')),
    ];
  }

  private showUses(): void {
    this.view++;
    this.panel.body.replaceChildren(this.balanceLine(), ...this.uses());
  }

  private current(view: number): boolean {
    return view === this.view && !this.panel.isClosed;
  }

  private showReceive(message = ''): void {
    const view = ++this.view;
    const status = el('div', 'status', message);
    const waiting = el('div');
    const ask = el('div');
    this.panel.body.replaceChildren(this.balanceLine(), status, waiting, ask);
    this.showAsk(view, ask);
    void getGifts().then((result) => {
      if (!this.current(view)) return;
      if (!result.ok) {
        status.textContent = failureText(result.failure);
        return;
      }
      const pending = result.value?.pending ?? [];
      if (!pending.length) return;
      const total = pending.reduce((sum, gift) => sum + (gift.amount ?? 0), 0);
      const claim = button(fill(copy.claim, { n: total }), () => {
        claim.disabled = true;
        void claimGifts().then((claimed) => {
          if (!this.current(view)) return;
          if (claimed.ok) return this.showReceive(fill(copy.claimed, { n: claimed.value.claimed }));
          claim.disabled = false;
          status.textContent = failureText(claimed.failure);
        });
      });
      const rows = pending.map((gift) => {
        const row = el('div', 'row');
        row.append(el('div', 'who', fill(copy.from, { name: gift.senderName ?? copy.someone, n: gift.amount ?? 0 })));
        return row;
      });
      const claimRow = el('div', 'treat-actions');
      claimRow.append(claim);
      waiting.append(el('h3', 'treat-center', copy.waiting), ...rows, claimRow);
    });
  }

  // This player's QR, code and link, drawn into the RECEIVE tab once the code is here.
  private showAsk(view: number, into: HTMLElement): void {
    into.replaceChildren(el('div', 'note', copy.loading));
    void getTreatCode().then((result) => {
      if (!this.current(view)) return;
      if (!result.ok || !result.value) {
        // One message for the whole tab: a late answer about gifts is dropped.
        this.view++;
        const note = el('div', 'note', result.ok ? copy.offline : failureText(result.failure));
        note.append(el('br'), button(copy.retry, () => this.showReceive(), 'plain'));
        this.panel.body.replaceChildren(this.balanceLine(), note);
        return;
      }
      const code = result.value;
      const url = `${TREATS.linkBase}${code}`;
      const status = el('div', 'status');
      const actions = el('div', 'treat-actions');
      if (shareEnabled) {
        actions.append(
          button(copy.shareLink, () => {
            void shareTreatRequest(url, code).then((earned) => {
              if (earned && this.current(view)) status.textContent = fill(copy.shared, { n: earned });
            });
          }),
        );
      }
      into.replaceChildren(el('div', 'treat-center', copy.scan), drawQr(url, 'treat-qr'), el('div', 'treat-center small', copy.yourCode), el('div', 'recovery-code', code), status, actions);
    });
  }

  private showSend(given: string | null, message = ''): void {
    const view = ++this.view;
    const status = el('div', 'status', message);
    const field = el('div', 'field');
    const line = el('div', 'line');
    const input = el('input');
    input.autocapitalize = 'characters';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.maxLength = TREATS.codeLength + 2;
    input.value = given ?? '';
    const result = el('div');
    const find = () => {
      const code = normalizeTreatCode(input.value, TREATS.codeLength);
      result.replaceChildren();
      if (!code) {
        status.textContent = copy.notFound;
        return;
      }
      input.blur();
      status.textContent = copy.loading;
      void Promise.all([findTreatReceiver(code), getGifts()]).then(([receiver, mine]) => {
        if (!this.current(view)) return;
        if (!receiver.ok) {
          status.textContent = sendFailure(receiver.failure);
          return;
        }
        if (!mine.ok) {
          status.textContent = failureText(mine.failure);
          return;
        }
        status.textContent = '';
        const left = (mine.value?.dailySendLimit ?? 0) - (mine.value?.sentToday ?? 0);
        this.showAmount(result, status, code, receiver.value ?? copy.someone, left);
      });
    };
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') find();
    });
    line.append(input, button(copy.find, find));
    field.append(el('label', '', copy.codeLabel), line);
    this.panel.body.replaceChildren(this.balanceLine(), field, status, result);
    if (given) find();
  }

  private showAmount(into: HTMLElement, status: HTMLElement, code: string, name: string, leftToday: number): void {
    const view = this.view;
    const most = Math.min(leftToday, treatBalance());
    into.replaceChildren(el('h3', 'treat-center', fill(copy.sendTo, { name })));
    if (most < 1) {
      into.append(el('div', 'note', leftToday < 1 ? copy.noneLeft : copy.noTreats));
      return;
    }
    const field = el('div', 'field');
    const input = el('input');
    input.type = 'number';
    input.inputMode = 'numeric';
    input.min = '1';
    input.max = String(most);
    // One ID per amount, so pressing SEND again after a lost answer can't send twice.
    let giftId = newUuid();
    const pick = (n: number) => {
      input.value = String(n);
      giftId = newUuid();
    };
    pick(Math.min(TREATS.quickAmounts[0], most));
    input.addEventListener('input', () => {
      giftId = newUuid();
    });
    const quick = el('div', 'treat-quick');
    quick.append(...TREATS.quickAmounts.filter((n) => n <= most).map((n) => button(String(n), () => pick(n), 'plain')));
    const go = button(copy.sendNow, () => {
      const amount = Number(input.value);
      if (!Number.isInteger(amount) || amount < 1 || amount > most) {
        status.textContent = fill(copy.badAmount, { n: most });
        return;
      }
      go.disabled = true;
      status.textContent = copy.loading;
      void sendTreats(giftId, code, amount).then((sent) => {
        if (!this.current(view)) return;
        if (sent.ok) return this.showSend(null, fill(copy.sent, { n: amount, name }));
        go.disabled = false;
        status.textContent = sendFailure(sent.failure);
      });
    });
    field.append(el('label', '', copy.amount), quick, input, el('div', 'small', fill(copy.canSend, { n: leftToday })), go);
    into.append(field);
  }
}
