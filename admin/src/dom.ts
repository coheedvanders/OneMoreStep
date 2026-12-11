// Every piece of the page is built here, and text goes in as text nodes only, so player text
// can never become HTML.

type Child = Node | string | null | undefined | false;

interface Props {
  className?: string;
  onClick?: () => void;
  type?: string;
  disabled?: boolean;
  title?: string;
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (props.className) node.className = props.className;
  if (props.onClick) node.addEventListener('click', props.onClick);
  if (props.type) node.setAttribute('type', props.type);
  if (props.disabled) node.setAttribute('disabled', '');
  if (props.title) node.title = props.title;
  node.append(...children.filter((child): child is Node | string => child !== null && child !== undefined && child !== false));
  return node;
}

export function button(text: string, onClick: () => void, className = ''): HTMLButtonElement {
  return el('button', { type: 'button', onClick, className }, text);
}

export function textInput(type: 'text' | 'password', value: string, label: string): HTMLInputElement {
  const input = el('input', { type });
  input.value = value;
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.setAttribute('aria-label', label);
  // Keep password managers and autofill from storing these elsewhere.
  input.setAttribute('autocapitalize', 'off');
  input.setAttribute('data-1p-ignore', '');
  input.setAttribute('data-lpignore', 'true');
  return input;
}

export function field(label: string, control: HTMLElement, note?: string): HTMLElement {
  return el('label', { className: 'field' }, el('span', { className: 'field-label' }, label), control, note ? el('span', { className: 'muted' }, note) : null);
}

export function formatDate(date: Date | null | undefined): string {
  if (!date || Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString();
}

// "3 days ago": how long something has been waiting, at a glance. The full date goes beside it.
export function formatAgo(date: Date | null | undefined, now: Date = new Date()): string {
  if (!date || Number.isNaN(date.getTime())) return '—';
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60_000);
  const words = (count: number, unit: string) => `${count} ${unit}${count === 1 ? '' : 's'} ago`;
  if (minutes < 1) return 'just now';
  if (minutes < 60) return words(minutes, 'minute');
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return words(hours, 'hour');
  const days = Math.floor(hours / 24);
  if (days < 30) return words(days, 'day');
  if (days < 365) return words(Math.floor(days / 30), 'month');
  return words(Math.floor(days / 365), 'year');
}
