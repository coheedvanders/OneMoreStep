// One report: the evidence and hidden state. All player text goes in as plain text (dom.ts).
import type { ReportViewModel } from '../adminApi.ts';
import { el, formatDate } from '../dom.ts';

const REASONS: Record<string, string> = { USERNAME: 'Name', CELEBRATION_MESSAGE: 'Celebration message' };

function facts(report: ReportViewModel): HTMLElement {
  const rows: [string, string | Node][] = [
    ['Current name', report.targetUsername ?? 'None: the player no longer exists'],
    ['Still has this text', report.isCurrentContent ? 'Yes' : 'No, they’ve moved on from it'],
    ['Reporters', `${report.reporterCount ?? 0} (${report.countedReporterCount ?? 0} counted toward hiding)`],
    ['First reported', formatDate(report.dateTimeFirstReported)],
    ['Last reported', formatDate(report.dateTimeLastReported)],
    ['Player ID', el('span', { className: 'mono' }, report.targetUserId ?? '')],
    ['Report ID', el('span', { className: 'mono' }, report.reportId ?? '')],
  ];
  return el('dl', { className: 'facts' }, ...rows.flatMap(([label, value]) => [el('dt', {}, label), el('dd', {}, value)]));
}

export function reportCard(report: ReportViewModel): HTMLElement {
  return el(
    'article',
    { className: 'card' },
    el(
      'div',
      { className: 'row' },
      el('strong', {}, REASONS[report.reason ?? ''] ?? report.reason ?? ''),
      report.isHidden ? el('span', { className: 'badge alert' }, 'Hidden') : el('span', { className: 'badge' }, 'Showing'),
      report.status && report.status !== 'Open' ? el('span', { className: 'badge' }, report.status) : null,
    ),
    el('p', { className: 'snapshot' }, report.snapshot ?? ''),
    facts(report),
  );
}
