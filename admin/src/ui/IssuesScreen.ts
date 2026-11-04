// Players' issues and suggestions, open or resolved, a page at a time. Nothing filters this text
// and it may hold anything, so it goes in as plain text only (dom.ts).
import type { AdminApi, IssueModel } from '../adminApi.ts';
import { button, el, formatDate } from '../dom.ts';
import type { AdminFailure } from '../failures.ts';
import { ISSUE_STATUSES, issueActionsFor, type IssueStatus } from '../issueActions.ts';

function facts(issue: IssueModel): HTMLElement {
  const rows: [string, string | Node][] = [
    ['Current name', issue.username ?? 'None: the player no longer exists'],
    ['Sent', formatDate(issue.dateTimeCreated)],
    ...(issue.status === 'Resolved'
      ? ([
          ['Resolved', formatDate(issue.dateTimeResolved)],
          ['Resolved by', issue.resolvedBy ?? '—'],
        ] as [string, string][])
      : []),
    ['Player ID', el('span', { className: 'mono' }, issue.userId ?? '')],
    ['Issue ID', el('span', { className: 'mono' }, issue.issueId ?? '')],
  ];
  return el('dl', { className: 'facts' }, ...rows.flatMap(([label, value]) => [el('dt', {}, label), el('dd', {}, value)]));
}

function issueCard(start: IssueModel, api: AdminApi, onFailure: (failure: AdminFailure) => void): HTMLElement {
  const card = el('article', { className: 'card' });
  let issue = start;
  let confirming = false;
  let busy = false;
  let message: { text: string; className: string } | null = null;

  // Once it's gone, the card keeps none of the text.
  const showGone = (text: string) => card.replaceChildren(el('p', { className: 'ok' }, text));

  const resolve = async () => {
    busy = true;
    message = null;
    render();
    const answer = await api.resolveIssue(issue.issueId ?? '');
    busy = false;
    if (answer.ok) {
      if (answer.value?.result) issue = answer.value.result;
      message = { text: 'Resolved. It expires after 90 days.', className: 'ok' };
      render();
      return;
    }
    onFailure(answer.failure);
    if (answer.failure.kind === 'notFound') {
      showGone('This message is already gone.');
      return;
    }
    message = { text: answer.failure.text, className: 'error' };
    render();
  };

  const remove = async () => {
    busy = true;
    confirming = false;
    message = null;
    render();
    const answer = await api.deleteIssue(issue.issueId ?? '');
    busy = false;
    if (answer.ok) {
      showGone('Message deleted.');
      return;
    }
    onFailure(answer.failure);
    if (answer.failure.kind === 'notFound') {
      showGone('This message is already gone.');
      return;
    }
    message = { text: answer.failure.text, className: 'error' };
    render();
  };

  const confirmBox = () =>
    el(
      'div',
      { className: 'confirm' },
      el('p', { className: 'danger-note' }, 'This can’t be undone. Only this message is removed, not the player’s other data.'),
      el('p', {}, `Permanently delete this message, on ${api.stageLabel}?`),
      el(
        'div',
        { className: 'row' },
        button('Yes, delete this message', () => void remove(), 'danger'),
        button('Cancel', () => {
          confirming = false;
          render();
        }),
      ),
    );

  const render = () => {
    const actions = issueActionsFor(issue.status);
    const resolveButton = button('Resolve', () => void resolve());
    resolveButton.title = 'Marks it as handled. It can’t be reopened, and it expires after 90 days.';
    resolveButton.disabled = busy;
    const deleteButton = button(
      'Delete…',
      () => {
        confirming = true;
        render();
      },
      'danger',
    );
    deleteButton.title = 'Permanently removes this one message, for example when it holds personal details.';
    deleteButton.disabled = busy;
    card.replaceChildren(
      el('div', { className: 'row' }, el('strong', {}, 'Issue or suggestion'), el('span', { className: 'badge' }, issue.status ?? '')),
      el('p', { className: 'snapshot' }, issue.text ?? ''),
      facts(issue),
      ...(message ? [el('p', { className: message.className }, message.text)] : []),
      el('div', { className: 'row' }, actions.includes('resolve') ? resolveButton : '', deleteButton),
      ...(confirming ? [confirmBox()] : []),
    );
  };

  render();
  return card;
}

export class IssuesScreen {
  readonly element = el('div');
  private readonly api: AdminApi;
  private readonly onFailure: (failure: AdminFailure) => void;
  private readonly controls = el('section', { className: 'card' });
  private readonly messageBox = el('p', { className: 'message' });
  private readonly listBox = el('div');
  private readonly moreBox = el('div', { className: 'row' });
  private status: IssueStatus = 'Open';
  private cursor: string | null = null;
  private loaded = false;
  // Each new list makes an answer still on its way out of date.
  private request = 0;

  constructor(api: AdminApi, onFailure: (failure: AdminFailure) => void) {
    this.api = api;
    this.onFailure = onFailure;
    this.element.append(this.controls, this.messageBox, this.listBox, this.moreBox);
    this.renderControls();
  }

  // Asked for the first time the tab opens, so the app reads player text only when it's wanted.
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
    const answer = await this.api.issues(this.status, this.cursor);
    if (current !== this.request) return;
    if (!answer.ok) {
      this.say(answer.failure.text, 'error');
      this.onFailure(answer.failure);
      this.renderMore();
      return;
    }
    const issues: IssueModel[] = answer.value?.result?.issues ?? [];
    this.cursor = answer.value?.result?.nextCursor ?? null;
    if (first) {
      this.say('', '');
      this.listBox.replaceChildren();
    }
    this.listBox.append(...issues.map((issue) => issueCard(issue, this.api, this.onFailure)));
    if (first && issues.length === 0) this.listBox.append(el('p', { className: 'muted' }, `No ${this.status.toLowerCase()} issues.`));
    this.renderMore();
  }

  private say(text: string, className: string): void {
    this.messageBox.className = `message ${className}`;
    this.messageBox.textContent = text;
  }

  private renderMore(): void {
    this.moreBox.replaceChildren(...(this.cursor ? [button('Load more', () => void this.loadPage(false))] : []));
  }

  private renderControls(): void {
    const statusButton = (status: IssueStatus) => {
      const node = button(status, () => {
        this.status = status;
        this.renderControls();
        void this.reload();
      });
      if (this.status === status) node.setAttribute('aria-current', 'page');
      return node;
    };
    this.controls.replaceChildren(
      el('h2', {}, 'Issues and suggestions'),
      el('p', { className: 'muted' }, 'Private messages from players. Nothing filters them, and they may hold personal details: if one does, delete it. Resolved messages expire after 90 days, and a player’s messages go when their data is deleted.'),
      el('div', { className: 'row' }, el('div', { className: 'tabs' }, ...ISSUE_STATUSES.map(statusButton)), button('Refresh', () => void this.reload())),
    );
  }
}
