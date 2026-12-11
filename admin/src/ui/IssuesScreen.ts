// Players' issues and suggestions, open or resolved, a page at a time. Nothing filters this text
// and it may hold anything, so it goes in as plain text only (dom.ts).
import type { AdminApi, IssueModel } from '../adminApi.ts';
import { button, el, formatDate } from '../dom.ts';
import type { AdminFailure } from '../failures.ts';
import { ISSUE_STATUSES, issueActionsFor, type IssueStatus } from '../issueActions.ts';
import { CardList, describe, segmented } from './CardList.ts';
import { ago, alertBox, avatar, chip, confirmDialog, details, pageHeader, refreshButton } from './parts.ts';

export interface IssuesHooks {
  onFailure: (failure: AdminFailure) => void;
  openPlayer: (playerId: string, name: string | null) => void;
  onCount: (open: string) => void;
}

interface IssueContext extends IssuesHooks {
  api: AdminApi;
  // An issue was resolved or deleted.
  onChanged: () => void;
}

function issueCard(start: IssueModel, context: IssueContext): HTMLElement {
  const { api, onFailure } = context;
  const card = el('article', { className: 'card' });
  let issue = start;
  let busy = false;
  let message: { text: string; tone: 'success' | 'danger' } | null = null;

  // Once it's gone, the card keeps none of the text, nor anything to find it by.
  const showGone = (text: string) => {
    describe(card, []);
    card.replaceChildren(el('p', { className: 'ok' }, text));
    context.onChanged();
  };

  const resolve = async () => {
    busy = true;
    message = null;
    render();
    const answer = await api.resolveIssue(issue.issueId ?? '');
    busy = false;
    if (answer.ok) {
      if (answer.value?.result) issue = answer.value.result;
      message = { text: 'Resolved. It expires after 90 days.', tone: 'success' };
      render();
      context.onChanged();
      return;
    }
    onFailure(answer.failure);
    if (answer.failure.kind === 'notFound') {
      showGone('This message is already gone.');
      return;
    }
    message = { text: answer.failure.text, tone: 'danger' };
    render();
  };

  const remove = async () => {
    busy = true;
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
    message = { text: answer.failure.text, tone: 'danger' };
    render();
  };

  const askDelete = () =>
    confirmDialog(card, {
      title: 'Delete this message?',
      body: [
        el('p', { className: 'snapshot' }, issue.text ?? ''),
        el('p', { className: 'danger-note' }, 'This can’t be undone. Only this message is removed, not the player’s other data.'),
        el('p', {}, `Permanently delete this message, on ${api.stageLabel}?`),
      ],
      confirm: 'Yes, delete this message',
      danger: true,
      onConfirm: () => void remove(),
    });

  const render = () => {
    const resolveButton = button('Mark resolved', () => void resolve(), 'primary');
    resolveButton.title = 'Marks it as handled. It can’t be reopened, and it expires after 90 days.';
    resolveButton.disabled = busy;
    const deleteButton = button('Delete…', askDelete, 'danger-outline');
    deleteButton.title = 'Permanently removes this one message, for example when it holds personal details.';
    deleteButton.disabled = busy;
    const resolved = issue.status === 'Resolved';
    describe(card, [(issue.status ?? '').toLowerCase()], issue.text, issue.username, issue.userId, issue.issueId);
    card.replaceChildren(
      el(
        'div',
        { className: 'card-head' },
        el('div', { className: 'person' }, avatar(issue.username), el('div', {}, el('strong', {}, issue.username ?? 'Player no longer exists'), el('span', { className: 'muted' }, 'Sent ', ago(issue.dateTimeCreated)))),
        el('span', { className: 'push' }),
        chip(issue.status ?? '', resolved ? 'success' : 'warning'),
      ),
      el('p', { className: 'snapshot' }, issue.text ?? ''),
      ...(message ? [alertBox(message.tone, message.text)] : []),
      el(
        'div',
        { className: 'card-actions' },
        issueActionsFor(issue.status).includes('resolve') ? resolveButton : null,
        deleteButton,
        el('span', { className: 'push' }),
        issue.userId ? button('Open player', () => context.openPlayer(issue.userId ?? '', issue.username ?? null), 'ghost') : null,
      ),
      details('IDs and dates', [
        ['Player ID', issue.userId ?? '', 'copy'],
        ['Issue ID', issue.issueId ?? '', 'copy'],
        ['Sent', formatDate(issue.dateTimeCreated)],
        ...(resolved
          ? ([
              ['Resolved', formatDate(issue.dateTimeResolved)],
              ['Resolved by', issue.resolvedBy ?? '—'],
            ] as [string, string][])
          : []),
      ]),
    );
  };

  render();
  return card;
}

export class IssuesScreen {
  readonly element = el('div');
  private readonly api: AdminApi;
  private readonly hooks: IssuesHooks;
  private readonly context: IssueContext;
  private readonly list: CardList;
  private status: IssueStatus = 'Open';
  private cursor: string | null = null;
  private loaded = false;
  // Each new list makes an answer still on its way out of date.
  private request = 0;

  constructor(api: AdminApi, hooks: IssuesHooks) {
    this.api = api;
    this.hooks = hooks;
    this.context = { ...hooks, api, onChanged: () => this.changed() };
    const statuses = segmented(
      'Status',
      ISSUE_STATUSES.map((status) => ({ value: status, label: status })),
      this.status,
      (value) => {
        this.status = value as IssueStatus;
        void this.reload();
      },
    );
    this.list = new CardList({ searchLabel: 'Search message, name or ID', controls: [statuses], onMore: () => void this.loadPage(false) });
    this.element.append(
      pageHeader('Issues and suggestions', 'Private messages from players. Open ones oldest first, resolved ones newest first.', refreshButton(() => void this.reload())),
      alertBox('neutral', 'Nothing filters these messages, and they may hold personal details: if one does, delete it. Resolved messages expire after 90 days, and a player’s messages go when their data is deleted.'),
      this.list.element,
    );
  }

  // Asked for the first time the tab opens, so the app reads player text only when it's wanted.
  ensureLoaded(): void {
    if (!this.loaded) void this.reload();
  }

  private async reload(): Promise<void> {
    this.loaded = true;
    this.cursor = null;
    this.list.loading();
    await this.loadPage(true);
  }

  private async loadPage(first: boolean): Promise<void> {
    this.request += 1;
    const current = this.request;
    const answer = await this.api.issues(this.status, this.cursor);
    if (current !== this.request) return;
    if (!answer.ok) {
      this.list.fail(answer.failure.text);
      this.hooks.onFailure(answer.failure);
      return;
    }
    const issues: IssueModel[] = answer.value?.result?.issues ?? [];
    this.cursor = answer.value?.result?.nextCursor ?? null;
    this.list.show(first, issues.map((issue) => issueCard(issue, this.context)), !!this.cursor, `No ${this.status.toLowerCase()} issues.`);
    this.changed();
  }

  // The menu counts open issues only, so the resolved list leaves it as it was.
  private changed(): void {
    this.list.apply();
    if (this.status === 'Open') this.hooks.onCount(this.list.count('open'));
  }
}
