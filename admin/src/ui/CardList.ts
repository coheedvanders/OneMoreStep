// A list of cards loaded a page at a time, with a search box and filters over the loaded ones.
// The API has no search, so the list says when there are more it hasn't looked at.
import { button, el } from '../dom.ts';
import { alertBox, type Tone } from './parts.ts';

export interface Entry {
  tags: string[];
  words: string;
}

const ENTRIES = new WeakMap<Element, Entry>();

export function entryOf(tags: string[], words: (string | null | undefined)[]): Entry {
  return { tags, words: words.filter(Boolean).join(' ').toLowerCase() };
}

// What a card can be found by. A card calls this again when it changes.
export function describe(card: Element, tags: string[], ...words: (string | null | undefined)[]): void {
  ENTRIES.set(card, entryOf(tags, words));
}

export function matches(entry: Entry, query: string, tag: string): boolean {
  return (!tag || entry.tags.includes(tag)) && entry.words.includes(query.trim().toLowerCase());
}

export interface Choice {
  value: string;
  label: string;
}

// A row of options with one chosen, as the library's tab list.
export function segmented(label: string, choices: Choice[], start: string, onChange: (value: string) => void): HTMLElement {
  const box = el('div', { className: 'segmented' });
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', label);
  const buttons = choices.map((choice) => {
    const node = button(choice.label, () => {
      for (const other of buttons) other.setAttribute('aria-pressed', String(other === node));
      onChange(choice.value);
    });
    node.setAttribute('aria-pressed', String(choice.value === start));
    return node;
  });
  box.append(...buttons);
  return box;
}

export interface CardListOptions {
  searchLabel: string;
  // Controls before the search box.
  controls?: HTMLElement[];
  filters?: Choice[];
  onMore: () => void;
}

export class CardList {
  readonly element = el('div');
  private readonly search = el('input', { type: 'search', className: 'search' });
  private readonly messageBox = el('div');
  private readonly listBox = el('div');
  private readonly noteBox = el('p', { className: 'empty' });
  private readonly moreBox = el('div', { className: 'more' });
  private readonly onMore: () => void;
  private emptyText = '';
  private tag = '';
  private loaded = false;
  private hasMore = false;

  constructor({ searchLabel, controls = [], filters, onMore }: CardListOptions) {
    this.onMore = onMore;
    this.search.placeholder = searchLabel;
    this.search.setAttribute('aria-label', searchLabel);
    this.search.autocomplete = 'off';
    this.search.addEventListener('input', () => this.apply());
    const chosen = filters
      ? segmented('Filter', filters, '', (value) => {
          this.tag = value;
          this.apply();
        })
      : null;
    this.element.append(el('div', { className: 'toolbar' }, ...controls, chosen, this.search), this.messageBox, this.listBox, this.noteBox, this.moreBox);
  }

  // A list is on its way: nothing to say about it yet.
  loading(): void {
    this.loaded = false;
    this.moreBox.replaceChildren();
    this.noteBox.textContent = 'Loading…';
  }

  show(first: boolean, cards: HTMLElement[], hasMore: boolean, emptyText: string): void {
    if (first) {
      this.say('');
      this.listBox.replaceChildren();
    }
    this.listBox.append(...cards);
    this.loaded = true;
    this.hasMore = hasMore;
    this.emptyText = emptyText;
    this.apply();
  }

  // The page didn't come: say why, and keep what was there.
  fail(text: string): void {
    this.say(text, 'danger');
    if (!this.loaded) this.noteBox.textContent = '';
    this.renderMore();
  }

  say(text: string, tone: Tone = 'info'): void {
    this.messageBox.replaceChildren(...(text ? [alertBox(tone, text)] : []));
  }

  // How many cards have this tag, with a + while more are still to load.
  count(tag: string): string {
    const found = [...this.listBox.children].filter((card) => ENTRIES.get(card)?.tags.includes(tag)).length;
    return this.hasMore ? `${found}+` : String(found);
  }

  apply(): void {
    if (!this.loaded) return;
    const query = this.search.value;
    const cards = [...this.listBox.children] as HTMLElement[];
    for (const card of cards) {
      const entry = ENTRIES.get(card);
      card.hidden = !!entry && !matches(entry, query, this.tag);
    }
    const shown = cards.filter((card) => !card.hidden).length;
    const filtered = !!query.trim() || !!this.tag;
    const found = shown === 0 ? 'No loaded ones match.' : `Showing ${shown} of ${cards.length} loaded.`;
    this.noteBox.textContent = cards.length === 0 ? this.emptyText : filtered ? `${found}${this.hasMore ? ' Load more to look further.' : ''}` : '';
    this.renderMore();
  }

  private renderMore(): void {
    this.moreBox.replaceChildren(...(this.hasMore ? [button('Load more', this.onMore)] : []));
  }
}
