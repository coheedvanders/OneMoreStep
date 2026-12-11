// The audit history of a report or a player. Records hold no name, message or player ID.
import type { AdminAuditModel } from '../adminApi.ts';
import { el, formatDate } from '../dom.ts';
import type { AdminFailure, AdminResult } from '../failures.ts';

type AuditAnswer = AdminResult<{ result?: { entries?: AdminAuditModel[] } | null } | null>;

export function auditList(title: string, load: () => Promise<AuditAnswer>, onFailure: (failure: AdminFailure) => void): HTMLElement {
  const body = el('div', {}, el('p', { className: 'muted' }, 'Loading…'));
  void load().then((answer) => {
    if (!answer.ok) {
      body.replaceChildren(el('p', { className: 'error' }, answer.failure.text));
      onFailure(answer.failure);
      return;
    }
    const entries = answer.value?.result?.entries ?? [];
    if (entries.length === 0) {
      body.replaceChildren(el('p', { className: 'muted' }, 'No audit records. They expire after 1 year.'));
      return;
    }
    const header = el('tr', {}, ...['When', 'Action', 'Actor', 'Source IP', 'Correlation ID'].map((name) => el('th', {}, name)));
    const rows = entries.map((entry) =>
      el(
        'tr',
        {},
        el('td', {}, formatDate(entry.dateTimeActed)),
        el('td', {}, entry.action ?? ''),
        el('td', {}, entry.actor ?? ''),
        el('td', {}, entry.sourceIp ?? ''),
        el('td', { className: 'mono' }, entry.correlationId ?? ''),
      ),
    );
    body.replaceChildren(el('div', { className: 'table-wrap' }, el('table', {}, el('thead', {}, header), el('tbody', {}, ...rows))));
  });
  return el('div', { className: 'audit' }, el('h3', {}, title), body);
}
