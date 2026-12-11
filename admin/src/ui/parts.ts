// The pieces the screens share, in the manner of ui.migslab.com: page header, chips, alerts,
// confirm dialog, copyable IDs. All text goes in as text nodes (dom.ts).
import { button, el, formatAgo, formatDate } from '../dom.ts';
import { icon } from '../icons.ts';

export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export function pageHeader(title: string, description: string, ...actions: HTMLElement[]): HTMLElement {
  return el(
    'header',
    { className: 'page-head' },
    el('div', {}, el('h1', {}, title), el('p', { className: 'muted' }, description)),
    actions.length ? el('div', { className: 'row' }, ...actions) : null,
  );
}

export function refreshButton(onClick: () => void): HTMLButtonElement {
  const node = button('Refresh', onClick);
  node.prepend(icon('refresh'));
  return node;
}

export function chip(text: string, tone: Tone = 'neutral'): HTMLElement {
  return el('span', { className: `chip chip-${tone}` }, text);
}

export function alertBox(tone: Tone, ...children: (Node | string)[]): HTMLElement {
  return el('div', { className: `alert alert-${tone}` }, ...children);
}

export function ago(date: Date | null | undefined): HTMLElement {
  return el('span', { title: formatDate(date) }, formatAgo(date));
}

// A player's first letter in a coloured circle, so the same name is easy to spot again.
export function avatar(name: string | null | undefined): HTMLElement {
  const letters = [...(name ?? '')];
  const colour = letters.reduce((sum, letter) => sum + (letter.codePointAt(0) ?? 0), 0) % 8;
  const node = el('span', { className: `avatar avatar-${colour + 1}` }, (letters[0] ?? '?').toUpperCase());
  node.setAttribute('aria-hidden', 'true');
  return node;
}

function copyable(value: string): HTMLElement {
  const copy = button(
    'Copy',
    () => {
      const done = (text: string) => {
        copy.textContent = text;
        window.setTimeout(() => (copy.textContent = 'Copy'), 1500);
      };
      void navigator.clipboard.writeText(value).then(
        () => done('Copied'),
        () => done('Select it to copy'),
      );
    },
    'ghost small',
  );
  return el('span', { className: 'copyable' }, el('span', { className: 'mono' }, value), copy);
}

export type DetailRow = [label: string, value: string | Node, copy?: 'copy'];

// IDs and dates, folded away until they're needed.
export function details(summary: string, rows: DetailRow[]): HTMLElement {
  return el(
    'details',
    { className: 'details' },
    el('summary', {}, summary),
    el('dl', { className: 'facts' }, ...rows.flatMap(([label, value, copy]) => [el('dt', {}, label), el('dd', {}, copy && typeof value === 'string' && value ? copyable(value) : value)])),
  );
}

export interface Confirmation {
  title: string;
  body: (Node | string)[];
  confirm: string;
  danger?: boolean;
  onConfirm: () => void;
}

// Asks before an action. It lives inside `host`, so it goes when the screen does, and it opens
// on Cancel, so a stray Enter does nothing.
export function confirmDialog(host: HTMLElement, { title, body, confirm, danger, onConfirm }: Confirmation): void {
  const dialog = el('dialog', { className: 'dialog' });
  const cancel = button('Cancel', () => dialog.close(), 'ghost');
  cancel.autofocus = true;
  const accept = button(
    confirm,
    () => {
      dialog.close();
      onConfirm();
    },
    danger ? 'danger' : 'primary',
  );
  dialog.append(el('h2', {}, title), el('div', { className: 'dialog-body' }, ...body), el('div', { className: 'dialog-footer' }, cancel, accept));
  dialog.addEventListener('close', () => dialog.remove());
  host.append(dialog);
  dialog.showModal();
}
