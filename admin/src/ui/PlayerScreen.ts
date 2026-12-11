// Look up the audit history of a player or a closed report by ID, and delete a player's data
// after checking the request. A card's "Open player" brings its ID here.
import type { AdminApi } from '../adminApi.ts';
import { ADMIN } from '../config.ts';
import { button, el, field, textInput } from '../dom.ts';
import type { AdminFailure } from '../failures.ts';
import { auditList } from './auditList.ts';
import { alertBox, avatar, confirmDialog, pageHeader } from './parts.ts';

export interface PlayerView {
  element: HTMLElement;
  open(playerId: string, name: string | null): void;
}

export function playerScreen(api: AdminApi, onFailure: (failure: AdminFailure) => void): PlayerView {
  const playerId = textInput('text', '', 'Player ID');
  const reportId = textInput('text', '', 'Report ID');
  playerId.placeholder = 'usr-…';
  reportId.placeholder = 'usr-….USERNAME.…';
  const element = el('div');
  const opened = el('div');
  const playerBox = el('div');
  const reportBox = el('div');
  const deleteBox = el('div');
  const need = (input: HTMLInputElement, box: HTMLElement, label: string): string | null => {
    const value = input.value.trim();
    if (!value) box.replaceChildren(alertBox('danger', `Enter the ${label}.`));
    return value || null;
  };
  // What was shown about one ID doesn't stay beside another.
  const clear = () => {
    opened.replaceChildren();
    playerBox.replaceChildren();
    deleteBox.replaceChildren();
  };
  playerId.addEventListener('input', clear);

  const showAudit = () => {
    const id = need(playerId, playerBox, 'player ID');
    if (id) playerBox.replaceChildren(auditList('Player history (deletions only)', () => api.playerAudit(id), onFailure));
  };
  const showReport = () => {
    const id = need(reportId, reportBox, 'report ID');
    if (id) reportBox.replaceChildren(auditList('Report history', () => api.reportAudit(id), onFailure));
  };
  const onEnter = (input: HTMLInputElement, run: () => void) =>
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') run();
    });
  onEnter(playerId, showAudit);
  onEnter(reportId, showReport);

  const askDelete = () => {
    const id = need(playerId, deleteBox, 'player ID');
    if (!id) return;
    deleteBox.replaceChildren();
    confirmDialog(element, {
      title: 'Delete all of this player’s data?',
      body: [
        el('p', { className: 'danger-note' }, 'Check the request first: anyone could ask to delete someone else’s guest. This can’t be undone.'),
        el('p', {}, `Delete all data of this player, on ${api.stageLabel}?`),
        el('p', { className: 'mono' }, id),
      ],
      confirm: 'Yes, delete this player',
      danger: true,
      onConfirm: () => void runDelete(id),
    });
  };
  const runDelete = async (id: string) => {
    deleteBox.replaceChildren(el('p', { className: 'muted' }, 'Deleting…'));
    const answer = await api.deletePlayer(id);
    if (answer.ok) {
      deleteBox.replaceChildren(alertBox('success', 'Accepted: the player’s data is being removed.'));
      return;
    }
    deleteBox.replaceChildren(alertBox('danger', answer.failure.text));
    onFailure(answer.failure);
  };

  element.append(
    pageHeader('Players', 'See a player’s history, or delete their data when they ask.'),
    el('section', { className: 'card' }, el('h2', {}, 'Player'), opened, field('Player ID', playerId), el('div', { className: 'row' }, button('Show history', showAudit, 'primary')), playerBox),
    ...(ADMIN.showPlayerDelete
      ? [
          el(
            'section',
            { className: 'card card-danger' },
            el('h2', {}, 'Delete player data'),
            el('p', { className: 'muted' }, 'Removes everything about the player ID above. Check the request first. It can’t be undone.'),
            el('div', { className: 'row' }, button('Delete player…', askDelete, 'danger-outline')),
            deleteBox,
          ),
        ]
      : []),
    el(
      'section',
      { className: 'card' },
      el('h2', {}, 'Closed report'),
      el('p', { className: 'muted' }, 'Reports lists open ones only. A closed report’s history is found by its ID.'),
      field('Report ID', reportId),
      el('div', { className: 'row' }, button('Show report history', showReport)),
      reportBox,
    ),
  );

  return {
    element,
    open(id, name) {
      clear();
      playerId.value = id;
      opened.replaceChildren(el('div', { className: 'person' }, avatar(name), el('div', {}, el('strong', {}, name ?? 'Player no longer exists'), el('span', { className: 'muted' }, 'Opened from a card'))));
    },
  };
}
