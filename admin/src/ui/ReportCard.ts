// One report: the evidence, the hidden state, the decisions it offers and its audit history.
// All player text goes in as plain text (dom.ts).
import type { AdminApi, ReportViewModel } from '../adminApi.ts';
import { button, el, formatDate } from '../dom.ts';
import type { AdminFailure } from '../failures.ts';
import { ACTIONS, actionsFor, type ReportAction } from '../reportActions.ts';
import { auditList } from './auditList.ts';

const REASONS: Record<string, string> = { USERNAME: 'Name', CELEBRATION_MESSAGE: 'Celebration message', ASSIST_MESSAGE: 'Assist message' };

export interface ReportCardContext {
  api: AdminApi;
  onFailure: (failure: AdminFailure) => void;
  // A decision went through.
  onDecided: () => void;
  // A new decision starts: an earlier note no longer applies.
  clearNotice: () => void;
  // The list is out of date: load it again, then say this.
  reloadSaying: (text: string) => void;
}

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

export function reportCard(start: ReportViewModel, context: ReportCardContext): HTMLElement {
  const { api, onFailure } = context;
  const card = el('article', { className: 'card' });
  const auditBox = el('div');
  let report = start;
  let confirming: ReportAction | null = null;
  let busy = false;
  let message: { text: string; className: string } | null = null;

  const decide = async (action: ReportAction) => {
    busy = true;
    confirming = null;
    message = null;
    context.clearNotice();
    render();
    const answer = await api.decide(action, report.reportId ?? '');
    busy = false;
    if (answer.ok) {
      if (answer.value?.result) report = answer.value.result;
      message = { text: ACTIONS[action].done, className: 'ok' };
      context.onDecided();
      render();
      return;
    }
    const { failure } = answer;
    onFailure(failure);
    if (failure.kind === 'closed' || failure.kind === 'contentChanged' || failure.kind === 'notHidden') {
      context.reloadSaying(failure.text);
      return;
    }
    message = { text: failure.text, className: 'error' };
    render();
  };

  const actionButton = (action: ReportAction) => {
    const info = ACTIONS[action];
    const node = button(
      info.label,
      () => {
        if (info.confirm) {
          confirming = action;
          render();
        } else void decide(action);
      },
      info.confirm ? 'danger' : '',
    );
    node.title = info.explain;
    node.disabled = busy;
    return node;
  };

  const confirmBox = (action: ReportAction) =>
    el(
      'div',
      { className: 'confirm' },
      el('p', {}, `${ACTIONS[action].explain} This closes the report, on ${api.stageLabel}.`),
      el(
        'div',
        { className: 'row' },
        button(`Yes, ${ACTIONS[action].label.toLowerCase()}`, () => void decide(action), 'danger'),
        button('Cancel', () => {
          confirming = null;
          render();
        }),
      ),
    );

  const render = () => {
    const actions = actionsFor(report);
    card.replaceChildren(
      el(
        'div',
        { className: 'row' },
        el('strong', {}, REASONS[report.reason ?? ''] ?? report.reason ?? ''),
        report.isHidden ? el('span', { className: 'badge alert' }, 'Hidden') : el('span', { className: 'badge' }, 'Showing'),
        report.status && report.status !== 'Open' ? el('span', { className: 'badge' }, `Closed: ${report.status}`) : '',
      ),
      el('p', { className: 'snapshot' }, report.snapshot ?? ''),
      facts(report),
      ...(message ? [el('p', { className: message.className }, message.text)] : []),
      el(
        'div',
        { className: 'row' },
        ...actions.map(actionButton),
        button('Report audit', () => auditBox.replaceChildren(auditList('Report audit', () => api.reportAudit(report.reportId ?? ''), onFailure))),
        button('Player audit', () => auditBox.replaceChildren(auditList('Player audit (deletions only)', () => api.playerAudit(report.targetUserId ?? ''), onFailure))),
      ),
      ...(confirming ? [confirmBox(confirming)] : []),
      auditBox,
    );
  };

  render();
  return card;
}
