// One report: the evidence, the hidden state, the decisions it offers and its audit history.
// All player text goes in as plain text (dom.ts).
import type { AdminApi, ReportViewModel } from '../adminApi.ts';
import { button, el, formatDate } from '../dom.ts';
import type { AdminFailure } from '../failures.ts';
import { ACTIONS, actionsFor, explainAction, type ReportAction } from '../reportActions.ts';
import { auditList } from './auditList.ts';
import { describe } from './CardList.ts';
import { ago, alertBox, avatar, chip, confirmDialog, details } from './parts.ts';

const REASONS: Record<string, string> = { USERNAME: 'Name', CELEBRATION_MESSAGE: 'Celebration message', ASSIST_MESSAGE: 'Assist message', CLIMB_NAME: 'Climb name' };

export const REPORT_FILTERS = [{ value: '', label: 'All' }, ...Object.entries(REASONS).map(([value, label]) => ({ value, label: label.replace(' message', '') })), { value: 'hidden', label: 'Hidden' }];

export interface ReportCardContext {
  api: AdminApi;
  onFailure: (failure: AdminFailure) => void;
  openPlayer: (playerId: string, name: string | null) => void;
  // A decision went through.
  onDecided: () => void;
  // A new decision starts: an earlier note no longer applies.
  clearNotice: () => void;
  // The list is out of date: load it again, then say this.
  reloadSaying: (text: string) => void;
}

export function reportCard(start: ReportViewModel, context: ReportCardContext): HTMLElement {
  const { api, onFailure } = context;
  const card = el('article', { className: 'card' });
  const auditBox = el('div');
  const more = details('IDs and dates', [
    ['Player ID', start.targetUserId ?? '', 'copy'],
    ...(start.climbId ? [['Climb ID', start.climbId, 'copy'] as [string, string, 'copy']] : []),
    ['Report ID', start.reportId ?? '', 'copy'],
    ['First reported', formatDate(start.dateTimeFirstReported)],
    ['Last reported', formatDate(start.dateTimeLastReported)],
  ]);
  let report = start;
  let busy = false;
  let message: { text: string; tone: 'success' | 'danger' } | null = null;

  const decide = async (action: ReportAction) => {
    busy = true;
    message = null;
    context.clearNotice();
    render();
    const answer = await api.decide(action, report.reportId ?? '');
    busy = false;
    if (answer.ok) {
      if (answer.value?.result) report = answer.value.result;
      message = { text: ACTIONS[action].done, tone: 'success' };
      render();
      context.onDecided();
      return;
    }
    const { failure } = answer;
    onFailure(failure);
    if (failure.kind === 'closed' || failure.kind === 'contentChanged' || failure.kind === 'notHidden') {
      context.reloadSaying(failure.text);
      return;
    }
    message = { text: failure.text, tone: 'danger' };
    render();
  };

  const ask = (action: ReportAction) =>
    confirmDialog(card, {
      title: `${ACTIONS[action].label}?`,
      body: [
        el('p', { className: 'snapshot' }, report.snapshot ?? ''),
        el('p', {}, `Player: ${report.targetUsername ?? 'no longer exists'}`),
        el('p', {}, `${explainAction(action, report.reason)} This closes the report, on ${api.stageLabel}.`),
      ],
      confirm: `Yes, ${ACTIONS[action].label.toLowerCase()}`,
      danger: true,
      onConfirm: () => void decide(action),
    });

  const actionButton = (action: ReportAction) => {
    const info = ACTIONS[action];
    const node = button(info.label, () => (info.confirm ? ask(action) : void decide(action)), info.confirm ? 'danger-outline' : '');
    node.title = explainAction(action, report.reason);
    node.disabled = busy;
    return node;
  };

  const history = button(
    'History',
    () => {
      if (auditBox.hasChildNodes()) auditBox.replaceChildren();
      else auditBox.replaceChildren(auditList('Report history', () => api.reportAudit(report.reportId ?? ''), onFailure));
    },
    'ghost',
  );

  const render = () => {
    const closed = !!report.status && report.status !== 'Open';
    const counted = report.countedReporterCount ?? 0;
    const reporters = report.reporterCount ?? 0;
    const holds = report.climbId
      ? report.isCurrentContent ? 'Their climb still has this name' : 'The climb is gone or renamed'
      : report.isCurrentContent ? 'Still has this text' : 'Has moved on from this text';
    describe(card, [report.reason ?? '', report.isHidden ? 'hidden' : ''], report.snapshot, report.targetUsername, report.targetUserId, report.reportId, report.climbId);
    card.replaceChildren(
      el(
        'div',
        { className: 'card-head' },
        chip(REASONS[report.reason ?? ''] ?? report.reason ?? '', 'info'),
        report.isHidden ? chip('Hidden from others', 'danger') : chip('Others can see it'),
        closed ? chip(`Closed: ${report.status}`, 'success') : null,
        el('span', { className: 'muted push' }, 'Reported ', ago(report.dateTimeFirstReported)),
      ),
      el('p', { className: 'snapshot' }, report.snapshot ?? ''),
      el(
        'div',
        { className: 'person' },
        avatar(report.targetUsername),
        el(
          'div',
          {},
          el('strong', {}, report.targetUsername ?? 'Player no longer exists'),
          el('span', { className: 'muted' }, `${holds} · ${reporters} ${reporters === 1 ? 'reporter' : 'reporters'}, ${counted} counted toward hiding`),
        ),
      ),
      ...(message ? [alertBox(message.tone, message.text)] : []),
      el(
        'div',
        { className: 'card-actions' },
        ...actionsFor(report).map(actionButton),
        el('span', { className: 'push' }),
        report.targetUserId ? button('Open player', () => context.openPlayer(report.targetUserId ?? '', report.targetUsername ?? null), 'ghost') : null,
        history,
      ),
      more,
      auditBox,
    );
  };

  render();
  return card;
}
