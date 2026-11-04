import { ADMIN } from './config.ts';
import { el } from './dom.ts';
import { isComplete, SettingsStore, type SettingsStorage } from './settings.ts';
import { settingsScreen } from './ui/SettingsScreen.ts';

function browserStorage(): SettingsStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const store = new SettingsStore(browserStorage());
const app = document.getElementById('app')!;

function render(): void {
  const settings = store.get();
  const prod = settings.stage === 'prod';
  document.title = prod ? 'PROD: ONE MORE STEP Admin' : 'ONE MORE STEP Admin';
  app.replaceChildren(
    ...(prod ? [el('div', { className: 'prod-banner' }, 'PROD: real players. Every decision is real.')] : []),
    el('header', { className: 'head' }, el('h1', {}, 'ONE MORE STEP Admin'), el('span', { className: 'badge' }, ADMIN.stages[settings.stage].label)),
    settingsScreen(store, isComplete(settings) ? null : 'Enter the key and MAC address to begin.', render),
  );
}

render();

// Only the app's own files are cached (public/sw.js).
if ('serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js');
