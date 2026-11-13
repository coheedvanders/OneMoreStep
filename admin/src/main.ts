import { adminApi } from './adminApi.ts';
import { ADMIN } from './config.ts';
import { button, el } from './dom.ts';
import type { AdminFailure } from './failures.ts';
import { Poller } from './poller.ts';
import { isComplete, SettingsStore, type SettingsStorage } from './settings.ts';
import { ClimbsScreen } from './ui/ClimbsScreen.ts';
import { IssuesScreen } from './ui/IssuesScreen.ts';
import { playerScreen } from './ui/PlayerScreen.ts';
import { ReportsScreen } from './ui/ReportsScreen.ts';
import { settingsScreen } from './ui/SettingsScreen.ts';

type Tab = 'reports' | 'issues' | 'climbs' | 'player' | 'settings';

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
let issues: IssuesScreen | null = null;
let climbs: ClimbsScreen | null = null;
let player: HTMLElement | null = null;
let poller: Poller | null = null;
// Each start over makes an answer still on its way out of date.
let generation = 0;

// Any call that gets a 401 stops every check and goes to settings, until they're saved again.
function onFailure(failure: AdminFailure, from: number): void {
  if (failure.kind !== 'unauthorized' || from !== generation) return;
  poller?.stop();
  reports = null;
  issues = null;
  climbs = null;
  player = null;
  settingsNote = failure.text;
  tab = 'settings';
  render();
}

// Saved or forgotten settings start over with the new values.
function restart(): void {
  generation += 1;
  const current = generation;
  poller?.stop();
  poller = null;
  reports = null;
  issues = null;
  climbs = null;
  player = null;
  settingsNote = null;
  if (isComplete(store.get())) {
    const api = adminApi(store.get());
    const failed = (failure: AdminFailure) => onFailure(failure, current);
    const screen = new ReportsScreen(api, failed);
    reports = screen;
    issues = new IssuesScreen(api, failed);
    climbs = new ClimbsScreen(api, failed);
    player = playerScreen(api, failed);
    tab = 'reports';
    // The first check also loads the list; later ones only say when it has moved on.
    let check = () => screen.refresh().finally(() => {
      check = () => screen.checkSummary();
    });
    poller = new Poller(() => check(), ADMIN.pollIntervalMs, ADMIN.rateLimitWaitMs, timers);
    render();
    poller.start();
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
  if (tab === 'issues') issues?.ensureLoaded();
  if (tab === 'climbs') climbs?.ensureLoaded();
  const screen = tab === 'reports' && reports ? reports.element : tab === 'issues' && issues ? issues.element : tab === 'climbs' && climbs ? climbs.element : tab === 'player' && player ? player : settingsScreen(store, settingsNote ?? (isComplete(settings) ? null : 'Enter the key and MAC address to begin.'), restart);
  app.replaceChildren(
    ...(prod ? [el('div', { className: 'prod-banner' }, 'PROD: real players. Every decision is real.')] : []),
    el('header', { className: 'head' }, el('h1', {}, 'ONE MORE STEP Admin'), el('span', { className: prod ? 'badge alert' : 'badge' }, ADMIN.stages[settings.stage].label)),
    ...(reports ? [el('nav', { className: 'tabs' }, tabButton('reports', 'Reports'), tabButton('issues', 'Issues'), tabButton('climbs', 'Climbs'), tabButton('player', 'Player'), tabButton('settings', 'Settings'))] : []),
    screen,
  );
}

restart();

// Only the app's own files are cached (public/sw.js).
if ('serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js');
