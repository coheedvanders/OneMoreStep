// Look up the audit history of a player or a closed report by ID, and delete a player's data
// after checking the request.
import type { AdminApi } from '../adminApi.ts';
import { ADMIN } from '../config.ts';
import { button, el, field, textInput } from '../dom.ts';
import type { AdminFailure } from '../failures.ts';
import { auditList } from './auditList.ts';

export function playerScreen(api: AdminApi, onFailure: (failure: AdminFailure) => void): HTMLElement {
  const playerId = textInput('text', '', 'Player ID');
  const reportId = textInput('text', '', 'Report ID');
  const playerBox = el('div');
  const reportBox = el('div');
  const deleteBox = el('div');
  const need = (input: HTMLInputElement, box: HTMLElement, label: string): string | null => {
    const value = input.value.trim();
    if (!value) box.replaceChildren(el('p', { className: 'error' }, `Enter the ${label}.`));
    return value || null;
  };

  const askDelete = () => {
    const id = need(playerId, deleteBox, 'player ID');
    if (!id) return;
    deleteBox.replaceChildren(
      el(
        'div',
        { className: 'confirm' },
        el('p', { className: 'danger-note' }, 'Check the request first: anyone could ask to delete someone else’s guest. This can’t be undone.'),
        el('p', {}, `Delete all data of this player, on ${api.stageLabel}?`),
        el('p', { className: 'mono' }, id),
        el(
          'div',
          { className: 'row' },
          button('Yes, delete this player', () => void runDelete(id), 'danger'),
          button('Cancel', () => deleteBox.replaceChildren()),
        ),
      ),
    );
  };
  const runDelete = async (id: string) => {
    deleteBox.replaceChildren(el('p', { className: 'muted' }, 'Deleting…'));
    const answer = await api.deletePlayer(id);
    if (answer.ok) {
      deleteBox.replaceChildren(el('p', { className: 'ok' }, 'Accepted: the player’s data is being removed.'));
      return;
    }
    deleteBox.replaceChildren(el('p', { className: 'error' }, answer.failure.text));
    onFailure(answer.failure);
  };

  return el(
    'div',
    {},
    el(
      'section',
      { className: 'card' },
      el('h2', {}, 'Player'),
      field('Player ID', playerId),
      el(
        'div',
        { className: 'row' },
        button('Player audit', () => {
          const id = need(playerId, playerBox, 'player ID');
          if (id) playerBox.replaceChildren(auditList('Player audit (deletions only)', () => api.playerAudit(id), onFailure));
        }),
        ADMIN.showPlayerDelete ? button('Delete player…', askDelete, 'danger') : '',
      ),
      deleteBox,
      playerBox,
    ),
    el(
      'section',
      { className: 'card' },
      el('h2', {}, 'Closed report'),
      el('p', { className: 'muted' }, 'The list shows open reports only. A closed report’s audit history is found by its ID.'),
      field('Report ID', reportId),
      button('Report audit', () => {
        const id = need(reportId, reportBox, 'report ID');
        if (id) reportBox.replaceChildren(auditList('Report audit', () => api.reportAudit(id), onFailure));
      }),
      reportBox,
    ),
  );
}
