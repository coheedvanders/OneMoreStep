// The summary (asked for by the poller while the app is open) and the open reports, oldest
// first, a page at a time.
import { type AdminApi, type ReportSummaryModel, type ReportViewModel } from '../adminApi.ts';
import { button, el, formatDate } from '../dom.ts';
import type { AdminFailure } from '../failures.ts';
import { reportCard } from './ReportCard.ts';

export class ReportsScreen {
  readonly element = el('div');
  private readonly api: AdminApi;
  private readonly onFailure: (failure: AdminFailure) => void;
  private readonly summaryBox = el('section', { className: 'card' });
  private readonly messageBox = el('p', { className: 'message' });
  private readonly listBox = el('div');
  private readonly moreBox = el('div', { className: 'row' });
  private summary: ReportSummaryModel | null = null;
  private summaryFailure: AdminFailure | null = null;
  private checkedAt: Date | null = null;
  // The open count when the list was last loaded, to say when it has moved on.
  private openAtLoad: number | null = null;
  private cursor: string | null = null;
  private loading = false;

  constructor(api: AdminApi, onFailure: (failure: AdminFailure) => void) {
    this.api = api;
    this.onFailure = onFailure;
    this.element.append(this.summaryBox, this.messageBox, this.listBox, this.moreBox);
    this.renderSummary();
  }

  async checkSummary(): Promise<AdminFailure | null> {
    const answer = await this.api.summary();
    if (answer.ok) {
      this.summary = answer.value?.result ?? null;
      this.summaryFailure = null;
      this.checkedAt = new Date();
    } else {
      this.summaryFailure = answer.failure;
      this.onFailure(answer.failure);
    }
    this.renderSummary();
    return answer.ok ? null : answer.failure;
  }

  async reloadList(): Promise<void> {
    if (this.loading) return;
    this.loading = true;
    this.cursor = null;
    this.moreBox.replaceChildren();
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
      this.say(answer.failure.text, 'error');
      this.onFailure(answer.failure);
      this.renderMore();
      return;
    }
    const reports: ReportViewModel[] = answer.value?.result?.reports ?? [];
    this.cursor = answer.value?.result?.nextCursor ?? null;
    if (first) {
      this.say('', '');
      this.listBox.replaceChildren();
      this.openAtLoad = this.summary?.openCount ?? null;
    }
    this.listBox.append(...reports.map((report) => reportCard(report)));
    if (first && reports.length === 0) this.listBox.append(el('p', { className: 'muted' }, 'No open reports.'));
    this.renderMore();
    this.renderSummary();
  }

  private say(text: string, className: string): void {
    this.messageBox.className = `message ${className}`;
    this.messageBox.textContent = text;
  }

  private renderMore(): void {
    this.moreBox.replaceChildren(...(this.cursor ? [button('Load more', () => void this.loadMore())] : []));
  }

  private renderSummary(): void {
    const stat = (value: string, label: string) => el('div', { className: 'stat' }, el('strong', {}, value), el('span', { className: 'muted' }, label));
    const moved = this.summary?.openCount !== undefined && this.openAtLoad !== null && this.summary.openCount !== this.openAtLoad;
    this.summaryBox.replaceChildren(
      el(
        'div',
        { className: 'stats' },
        stat(String(this.summary?.openCount ?? '—'), 'open'),
        stat(String(this.summary?.hiddenCount ?? '—'), 'hidden'),
        stat(this.summary?.dateTimeOldestOpen ? formatDate(this.summary.dateTimeOldestOpen) : '—', 'oldest open'),
      ),
      this.summaryFailure ? el('p', { className: 'error' }, this.summaryFailure.text) : null,
      moved ? el('p', { className: 'notice' }, 'The open count has changed since this list loaded.') : null,
      el(
        'div',
        { className: 'row' },
        button('Refresh', () => void Promise.all([this.checkSummary(), this.reloadList()])),
        el('span', { className: 'muted' }, this.checkedAt ? `Checked ${this.checkedAt.toLocaleTimeString()}` : 'Not checked yet'),
      ),
    );
  }
}
