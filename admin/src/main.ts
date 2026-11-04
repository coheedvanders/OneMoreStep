import { adminApi } from './adminApi.ts';
import { ADMIN } from './config.ts';
import { button, el } from './dom.ts';
import type { AdminFailure } from './failures.ts';
import { Poller } from './poller.ts';
import { isComplete, SettingsStore, type SettingsStorage } from './settings.ts';
import { ReportsScreen } from './ui/ReportsScreen.ts';
import { settingsScreen } from './ui/SettingsScreen.ts';

type Tab = 'reports' | 'settings';

function browserStorage(): SettingsStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const store = new SettingsStore(browserStorage());
const app = document.getElementById('app')!;
const timers = { set: (run: () => void, ms: number) => window.setTimeout(run, ms), clear: (id: unknown) => window.clearTimeout(id as number) };

let tab: Tab = 'reports';
let settingsNote: string | null = null;
let reports: ReportsScreen | null = null;
let poller: Poller | null = null;

// Any call that gets a 401 stops every check and goes to settings.
function onFailure(failure: AdminFailure): void {
  if (failure.kind !== 'unauthorized') return;
  poller?.stop();
  settingsNote = failure.text;
  tab = 'settings';
  render();
}

// Saved or forgotten settings start over with the new values.
function restart(): void {
  poller?.stop();
  poller = null;
  reports = null;
  settingsNote = null;
  if (isComplete(store.get())) {
    const screen = new ReportsScreen(adminApi(store.get()), onFailure);
    reports = screen;
    tab = 'reports';
    poller = new Poller(() => screen.checkSummary(), ADMIN.pollIntervalMs, ADMIN.rateLimitWaitMs, timers);
    render();
    poller.start();
    void screen.reloadList();
    return;
  }
  tab = 'settings';
  render();
}

function render(): void {
  const settings = store.get();
  const prod = settings.stage === 'prod';
  document.title = prod ? 'PROD: ONE MORE STEP Admin' : 'ONE MORE STEP Admin';
  const tabButton = (id: Tab, label: string) => {
    const node = button(label, () => {
      tab = id;
      render();
    });
    if (tab === id) node.setAttribute('aria-current', 'page');
    return node;
  };
  const screen = tab === 'reports' && reports ? reports.element : settingsScreen(store, settingsNote ?? (isComplete(settings) ? null : 'Enter the key and MAC address to begin.'), restart);
  app.replaceChildren(
    ...(prod ? [el('div', { className: 'prod-banner' }, 'PROD: real players. Every decision is real.')] : []),
    el('header', { className: 'head' }, el('h1', {}, 'ONE MORE STEP Admin'), el('span', { className: prod ? 'badge alert' : 'badge' }, ADMIN.stages[settings.stage].label)),
    ...(reports ? [el('nav', { className: 'tabs' }, tabButton('reports', 'Reports'), tabButton('settings', 'Settings'))] : []),
    screen,
  );
}

restart();

// Only the app's own files are cached (public/sw.js).
if ('serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js');
