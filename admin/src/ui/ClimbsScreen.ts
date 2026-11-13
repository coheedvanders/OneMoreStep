// Public custom climbs waiting for the owner's review, oldest first (owner, 2026-11-12). Players
// only use preset phrases and the game's art, so the review is mainly the name and its creator.
// The name is player text, so it goes in as plain text only (dom.ts).
import type { AdminApi, ClimbReviewEntryModel } from '../adminApi.ts';
import { CLIMB_DECISION_WORDS, CLIMB_DECISIONS, type ClimbDecision } from '../climbActions.ts';
import { button, el, formatDate } from '../dom.ts';
import type { AdminFailure } from '../failures.ts';

function facts(climb: ClimbReviewEntryModel): HTMLElement {
  const rows: [string, string | Node][] = [
    ['Creator', climb.ownerName ?? 'None: the player no longer exists'],
    ['World', climb.baseWorldId ?? ''],
    ['Floors', String(climb.floors ?? 0)],
    ['Version', String(climb.reviewVersion ?? 0)],
    ['Sent for review', formatDate(climb.dateTimeSubmitted)],
    ['Climb ID', el('span', { className: 'mono' }, climb.climbId ?? '')],
    ['Creator ID', el('span', { className: 'mono' }, climb.ownerId ?? '')],
  ];
  return el('dl', { className: 'facts' }, ...rows.flatMap(([label, value]) => [el('dt', {}, label), el('dd', {}, value)]));
}

function climbCard(climb: ClimbReviewEntryModel, api: AdminApi, onFailure: (failure: AdminFailure) => void): HTMLElement {
  const card = el('article', { className: 'card' });
  let confirming: ClimbDecision | null = null;
  let busy = false;
  let message: { text: string; className: string } | null = null;

  // Once decided, the card keeps only the outcome.
  const showDone = (text: string, className: string) => card.replaceChildren(el('p', { className }, text));

  const decide = async (decision: ClimbDecision) => {
    busy = true;
    confirming = null;
    message = null;
    render();
    const answer = await api.decideClimb(decision, climb.climbId ?? '');
    busy = false;
    if (answer.ok) {
      showDone(CLIMB_DECISION_WORDS[decision].done, 'ok');
      return;
    }
    onFailure(answer.failure);
    if (answer.failure.kind === 'notFound' || answer.failure.kind === 'closed') {
      showDone(answer.failure.text, 'muted');
      return;
    }
    message = { text: answer.failure.text, className: 'error' };
    render();
  };

  const confirmBox = (decision: ClimbDecision) =>
    el(
      'div',
      { className: 'confirm' },
      el('p', {}, CLIMB_DECISION_WORDS[decision].explain),
      el('p', {}, `${decision === 'approve' ? 'Approve' : 'Reject'} this climb, on ${api.stageLabel}?`),
      el(
        'div',
        { className: 'row' },
        button(CLIMB_DECISION_WORDS[decision].confirm, () => void decide(decision), decision === 'reject' ? 'danger' : ''),
        button('Cancel', () => {
          confirming = null;
          render();
        }),
      ),
    );

  const render = () => {
    const buttons = CLIMB_DECISIONS.map((decision) => {
      const node = button(
        CLIMB_DECISION_WORDS[decision].button,
        () => {
          confirming = decision;
          render();
        },
        decision === 'reject' ? 'danger' : '',
      );
      node.disabled = busy;
      return node;
    });
    card.replaceChildren(
      el('div', { className: 'row' }, el('strong', {}, 'Custom climb'), el('span', { className: 'badge' }, 'Waiting')),
      el('p', { className: 'snapshot' }, climb.name ?? ''),
      facts(climb),
      ...(message ? [el('p', { className: message.className }, message.text)] : []),
      el('div', { className: 'row' }, ...buttons),
      ...(confirming ? [confirmBox(confirming)] : []),
    );
  };

  render();
  return card;
}

export class ClimbsScreen {
  readonly element = el('div');
  private readonly api: AdminApi;
  private readonly onFailure: (failure: AdminFailure) => void;
  private readonly messageBox = el('p', { className: 'message' });
  private readonly listBox = el('div');
  private readonly moreBox = el('div', { className: 'row' });
  private cursor: string | null = null;
  private loaded = false;
  // Each new list makes an answer still on its way out of date.
  private request = 0;

  constructor(api: AdminApi, onFailure: (failure: AdminFailure) => void) {
    this.api = api;
    this.onFailure = onFailure;
    const controls = el(
      'section',
      { className: 'card' },
      el('h2', {}, 'Custom climbs waiting for review'),
      el('p', { className: 'muted' }, 'Public climbs, oldest first, after their creator cleared them. Players use only preset phrases and the game’s art, so check the name and its creator. Approve lists it; reject sends it back to private.'),
      el('div', { className: 'row' }, button('Refresh', () => void this.reload())),
    );
    this.element.append(controls, this.messageBox, this.listBox, this.moreBox);
  }

  // Asked for the first time the tab opens.
  ensureLoaded(): void {
    if (!this.loaded) void this.reload();
  }

  private async reload(): Promise<void> {
    this.loaded = true;
    this.cursor = null;
    this.moreBox.replaceChildren();
    await this.loadPage(true);
  }

  private async loadPage(first: boolean): Promise<void> {
    this.request += 1;
    const current = this.request;
    const answer = await this.api.climbReview(this.cursor);
    if (current !== this.request) return;
    if (!answer.ok) {
      this.say(answer.failure.text, 'error');
      this.onFailure(answer.failure);
      this.renderMore();
      return;
    }
    const climbs: ClimbReviewEntryModel[] = answer.value?.result?.entries ?? [];
    this.cursor = answer.value?.result?.nextCursor ?? null;
    if (first) {
      this.say('', '');
      this.listBox.replaceChildren();
    }
    this.listBox.append(...climbs.map((climb) => climbCard(climb, this.api, this.onFailure)));
    if (first && climbs.length === 0) this.listBox.append(el('p', { className: 'muted' }, 'No climbs waiting.'));
    this.renderMore();
  }

  private say(text: string, className: string): void {
    this.messageBox.className = `message ${className}`;
    this.messageBox.textContent = text;
  }

  private renderMore(): void {
    this.moreBox.replaceChildren(...(this.cursor ? [button('Load more', () => void this.loadPage(false))] : []));
  }
}
