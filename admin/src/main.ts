import { adminApi } from './adminApi.ts';
import { ADMIN } from './config.ts';
import { button, el } from './dom.ts';
import type { AdminFailure } from './failures.ts';
import { icon, type IconName } from './icons.ts';
import { Poller } from './poller.ts';
import { isComplete, SettingsStore, type SettingsStorage } from './settings.ts';
import { IssuesScreen } from './ui/IssuesScreen.ts';
import { playerScreen, type PlayerView } from './ui/PlayerScreen.ts';
import { ReportsScreen } from './ui/ReportsScreen.ts';
import { settingsScreen } from './ui/SettingsScreen.ts';

type Tab = 'reports' | 'issues' | 'player' | 'settings';

const MENU: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'reports', label: 'Reports', icon: 'reports' },
  { id: 'issues', label: 'Issues', icon: 'issues' },
  { id: 'player', label: 'Players', icon: 'player' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
];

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
let player: PlayerView | null = null;
let poller: Poller | null = null;
// Each start over makes an answer still on its way out of date.
let generation = 0;
// What waits in each list, once it's known, and where the menu shows it.
let counts: Partial<Record<Tab, string>> = {};
let badges: Partial<Record<Tab, HTMLElement>> = {};
// Where each screen was scrolled to, so going back to a list lands on the same card.
let scrolls: Partial<Record<Tab, number>> = {};

function drop(): void {
  poller?.stop();
  poller = null;
  reports = null;
  issues = null;
  player = null;
  counts = {};
  scrolls = {};
}

// Any call that gets a 401 stops every check and goes to settings, until they're saved again.
function onFailure(failure: AdminFailure, from: number): void {
  if (failure.kind !== 'unauthorized' || from !== generation) return;
  drop();
  settingsNote = failure.text;
  tab = 'settings';
  render();
}

// Saved or forgotten settings start over with the new values.
function restart(): void {
  generation += 1;
  const current = generation;
  drop();
  settingsNote = null;
  if (!isComplete(store.get())) {
    tab = 'settings';
    render();
    return;
  }
  const api = adminApi(store.get());
  const failed = (failure: AdminFailure) => onFailure(failure, current);
  const hooks = (id: Tab) => ({
    onFailure: failed,
    openPlayer: (playerId: string, name: string | null) => {
      player?.open(playerId, name);
      scrolls.player = 0;
      go('player');
    },
    onCount: (count: string) => {
      if (current !== generation) return;
      counts[id] = count;
      showCounts();
    },
  });
  const screen = new ReportsScreen(api, hooks('reports'));
  reports = screen;
  issues = new IssuesScreen(api, hooks('issues'));
  player = playerScreen(api, failed);
  tab = 'reports';
  // The first check also loads the list; later ones only say when it has moved on.
  let check = () => screen.refresh().finally(() => {
    check = () => screen.checkSummary();
  });
  poller = new Poller(() => check(), ADMIN.pollIntervalMs, ADMIN.rateLimitWaitMs, timers);
  render();
  poller.start();
}

function go(next: Tab): void {
  scrolls[tab] = window.scrollY;
  tab = next;
  render();
}

// The counts in the menu and the title, without rebuilding the page.
function showCounts(): void {
  const prod = store.get().stage === 'prod';
  const waiting = counts.reports && counts.reports !== '0' ? `(${counts.reports}) ` : '';
  document.title = `${waiting}${prod ? 'PROD: ' : ''}ONE MORE STEP Admin`;
  for (const { id } of MENU) {
    const badge = badges[id];
    if (!badge) continue;
    badge.textContent = counts[id] ?? '';
    badge.hidden = !counts[id] || counts[id] === '0';
  }
}

function sidebar(): HTMLElement {
  const settings = store.get();
  const prod = settings.stage === 'prod';
  badges = {};
  const item = ({ id, label, icon: name }: (typeof MENU)[number]) => {
    const badge = el('span', { className: 'badge' });
    badges[id] = badge;
    const node = button('', () => go(id), 'menu-item');
    node.append(icon(name), el('span', {}, label), badge);
    if (tab === id) node.setAttribute('aria-current', 'page');
    return node;
  };
  let menu: HTMLElement | null = null;
  if (reports) {
    menu = el('nav', { className: 'menu' }, ...MENU.map(item));
    menu.setAttribute('aria-label', 'Sections');
  }
  const inner = el(
    'div',
    { className: 'sidebar-inner' },
    el('div', { className: 'brand' }, el('span', { className: 'brand-mark' }, 'O'), el('strong', {}, 'OMS Admin'), el('span', { className: prod ? 'chip chip-danger' : 'chip chip-neutral' }, ADMIN.stages[settings.stage].label)),
    menu,
    reports ? el('p', { className: 'muted signed' }, `Decisions are recorded as “${settings.actor}”.`) : null,
  );
  return el('aside', { className: 'sidebar' }, inner);
}

function render(): void {
  const settings = store.get();
  const prod = settings.stage === 'prod';
  if (tab === 'issues') issues?.ensureLoaded();
  const screen = tab === 'reports' && reports ? reports.element : tab === 'issues' && issues ? issues.element : tab === 'player' && player ? player.element : settingsScreen(store, settingsNote ?? (isComplete(settings) ? null : 'Enter the key and MAC address to begin.'), restart);
  app.replaceChildren(
    ...(prod ? [el('div', { className: 'prod-banner' }, 'PROD: real players. Every decision is real.')] : []),
    el('div', { className: 'shell' }, sidebar(), el('main', { className: 'main' }, screen)),
  );
  showCounts();
  window.scrollTo(0, scrolls[tab] ?? 0);
}

restart();

// Only the app's own files are cached (public/sw.js).
if ('serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js');
