// The summary (asked for by the poller while the app is open) and the open reports, oldest
// first, a page at a time.
import { type AdminApi, type ReportSummaryModel, type ReportViewModel } from '../adminApi.ts';
import { button, el, formatAgo, formatDate } from '../dom.ts';
import type { AdminFailure } from '../failures.ts';
import { ACTIONS } from '../reportActions.ts';
import { CardList } from './CardList.ts';
import { alertBox, details, pageHeader, refreshButton } from './parts.ts';
import { REPORT_FILTERS, reportCard, type ReportCardContext } from './ReportCard.ts';

export interface ReportsHooks {
  onFailure: (failure: AdminFailure) => void;
  openPlayer: (playerId: string, name: string | null) => void;
  onCount: (open: string) => void;
}

export class ReportsScreen {
  readonly element = el('div');
  private readonly api: AdminApi;
  private readonly hooks: ReportsHooks;
  private readonly summaryBox = el('div');
  private readonly checked = el('span', { className: 'muted' }, 'Not checked yet');
  private readonly list: CardList;
  private summary: ReportSummaryModel | null = null;
  private summaryFailure: AdminFailure | null = null;
  // The open count when the list was last loaded, to say when it has moved on.
  private openAtLoad: number | null = null;
  private cursor: string | null = null;
  private loading = false;
  private readonly cardContext: ReportCardContext;

  constructor(api: AdminApi, hooks: ReportsHooks) {
    this.api = api;
    this.hooks = hooks;
    this.cardContext = {
      api,
      onFailure: hooks.onFailure,
      openPlayer: hooks.openPlayer,
      onDecided: () => {
        if (this.openAtLoad !== null) this.openAtLoad -= 1;
        this.list.apply();
        void this.checkSummary();
      },
      clearNotice: () => this.list.say(''),
      reloadSaying: (text) => void this.refresh().then(() => this.list.say(text, 'warning')),
    };
    this.list = new CardList({ searchLabel: 'Search name, text or ID', filters: REPORT_FILTERS, onMore: () => void this.loadMore() });
    this.list.loading();
    this.element.append(
      pageHeader('Reports', 'Names, messages and climb names that players reported, oldest first.', this.checked, refreshButton(() => void this.refresh())),
      this.summaryBox,
      details('What the actions do', Object.values(ACTIONS).map(({ label, explain }) => [label, explain])),
      this.list.element,
    );
    this.renderSummary();
  }

  async checkSummary(): Promise<AdminFailure | null> {
    const answer = await this.api.summary();
    if (answer.ok) {
      this.summary = answer.value?.result ?? null;
      this.summaryFailure = null;
      this.checked.textContent = `Checked ${new Date().toLocaleTimeString()}`;
      if (this.summary?.openCount !== undefined) this.hooks.onCount(String(this.summary.openCount));
    } else {
      this.summaryFailure = answer.failure;
      this.hooks.onFailure(answer.failure);
    }
    this.renderSummary();
    return answer.ok ? null : answer.failure;
  }

  // One after the other, so a wrong key fails only once.
  async refresh(): Promise<AdminFailure | null> {
    const failure = await this.checkSummary();
    if (failure?.kind !== 'unauthorized') await this.reloadList();
    return failure;
  }

  async reloadList(): Promise<void> {
    if (this.loading) return;
    this.loading = true;
    this.cursor = null;
    this.list.loading();
    await this.loadPage(true);
  }

  private async loadMore(): Promise<void> {
    if (this.loading) return;
    this.loading = true;
    await this.loadPage(false);
  }

  private async loadPage(first: boolean): Promise<void> {
    const answer = await this.api.list(this.cursor);
    this.loading = false;
    if (!answer.ok) {
      this.list.fail(answer.failure.text);
      this.hooks.onFailure(answer.failure);
      return;
    }
    const reports: ReportViewModel[] = answer.value?.result?.reports ?? [];
    this.cursor = answer.value?.result?.nextCursor ?? null;
    if (first) this.openAtLoad = this.summary?.openCount ?? null;
    this.list.show(first, reports.map((report) => reportCard(report, this.cardContext)), !!this.cursor, 'No open reports. You’re all caught up.');
    this.renderSummary();
  }

  private renderSummary(): void {
    const stat = (label: string, value: string, title = '') => el('div', { className: 'stat', title }, el('span', { className: 'muted' }, label), el('strong', {}, value));
    const moved = this.summary?.openCount !== undefined && this.openAtLoad !== null && this.summary.openCount !== this.openAtLoad;
    const oldest = this.summary?.dateTimeOldestOpen;
    this.summaryBox.replaceChildren(
      el(
        'div',
        { className: 'stats' },
        stat('Open', String(this.summary?.openCount ?? '—')),
        stat('Hidden from others', String(this.summary?.hiddenCount ?? '—')),
        stat('Oldest waiting', oldest ? formatAgo(oldest) : '—', oldest ? formatDate(oldest) : ''),
      ),
      ...(this.summaryFailure ? [alertBox('danger', this.summaryFailure.text)] : []),
      ...(moved ? [alertBox('warning', 'The open count has changed since this list loaded.', button('Reload the list', () => void this.reloadList(), 'small push'))] : []),
    );
  }
}
