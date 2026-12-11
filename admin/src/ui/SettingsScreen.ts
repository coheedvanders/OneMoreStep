// Settings: stage (dev by default, prod clearly marked), key, MAC address, actor, forget.
import { ADMIN, type StageId } from '../config.ts';
import { button, el, field, textInput } from '../dom.ts';
import { settingsProblem, type AdminSettings, type SettingsStore } from '../settings.ts';
import { pageHeader } from './parts.ts';

export function settingsScreen(store: SettingsStore, note: string | null, onChanged: () => void): HTMLElement {
  const saved = store.get();
  const stage = el('select');
  stage.setAttribute('aria-label', 'Stage');
  for (const id of Object.keys(ADMIN.stages) as StageId[]) {
    const option = el('option', {}, ADMIN.stages[id].label);
    option.value = id;
    stage.append(option);
  }
  stage.value = saved.stage;
  const key = textInput('password', saved.key, 'Admin key');
  const mac = textInput('password', saved.mac, 'MAC address');
  const actor = textInput('text', saved.actor, 'Actor');
  const message = el('p', { className: note ? 'message error' : 'message' }, note);
  const stageWarning = el('p', { className: 'message danger-note' }, 'PROD acts on real players. Every decision is real.');
  const showStageWarning = () => {
    stageWarning.hidden = stage.value !== 'prod';
  };
  stage.addEventListener('change', showStageWarning);
  showStageWarning();

  const save = () => {
    const next: AdminSettings = { stage: stage.value as StageId, key: key.value.trim(), mac: mac.value.trim(), actor: actor.value.trim() };
    const problem = settingsProblem(next);
    if (problem) {
      message.className = 'message error';
      message.textContent = problem;
      return;
    }
    if (!store.save(next)) {
      message.className = 'message error';
      message.textContent = 'This browser wouldn’t keep them. They work until the app closes.';
    }
    onChanged();
  };
  const forget = () => {
    const removed = store.forget();
    onChanged();
    if (!removed) window.alert('This browser wouldn’t remove them. Clear this site’s data in the browser.');
  };

  const form = el(
    'section',
    { className: 'card form' },
    message,
    field('Stage', stage),
    stageWarning,
    field('Admin key', key),
    field('MAC address', mac, 'A browser can’t read this computer’s address, so type the value the API compares.'),
    field('Actor', actor, 'Goes in the audit record. The API can’t verify it.'),
    el(
      'p',
      { className: 'muted' },
      'The key and MAC address are kept in this browser on this computer, until you press Forget. Anyone using this browser profile, or any program that can read its files, could read them.',
    ),
    el('div', { className: 'row' }, button('Save', save, 'primary'), button('Forget', forget)),
  );
  return el('div', {}, pageHeader('Settings', 'Which stage to work on, and the values the API checks.'), form);
}
