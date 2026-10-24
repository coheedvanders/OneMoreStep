// Shared DOM pieces for the World Generator (dev only): the run menu's look for its
// cards (owner, 2026-10-24: a cream card with a green edge, brown ink, rounded green
// buttons, checkboxes drawn as the menu's ON/OFF pills), small element helpers, and a
// modal (a card over a shade, closed by its ✕, the shade or Esc) like the run menu.

const CSS = `
.editor-card { box-sizing: border-box; background: #fff6e6; color: #3f2a1a;
  font: 14px/1.4 "Arial Rounded MT Bold", "Nunito", "Trebuchet MS", "Segoe UI", system-ui, sans-serif; user-select: text; -webkit-user-select: text; touch-action: auto; }
.editor-card h1 { font-size: 22px; margin: 0 0 10px; color: #fff6e6; letter-spacing: .03em; text-transform: uppercase;
  -webkit-text-stroke: 5px #3f7a5a; paint-order: stroke fill; }
.editor-card h2 { font-size: 14px; margin: 16px 0 8px; padding-bottom: 4px; color: #3f7a5a; text-transform: uppercase;
  letter-spacing: .05em; border-bottom: 2px solid #e3d3b6; }
.editor-card input, .editor-card select, .editor-card button { font: inherit; }
.editor-card input[type=number], .editor-card input[type=text], .editor-card select {
  background: #f3e6cf; color: #3f2a1a; border: 2px solid #d9c3a0; border-radius: 10px; padding: 4px 8px; }
.editor-card input[type=number] { width: 72px; }
.editor-card input[type=text] { width: 100%; box-sizing: border-box; }
.editor-card input:focus, .editor-card select:focus { outline: none; border-color: #3f7a5a; }
.editor-card input[type=checkbox] { appearance: none; -webkit-appearance: none; position: relative; flex: none; width: 50px; height: 26px;
  margin: 0 4px 0 0; border-radius: 13px; background: #9a9a8c; border: 2px solid #fff6e6; box-shadow: 0 0 0 2px #d9c3a0; cursor: pointer; vertical-align: middle; transition: background .15s; }
.editor-card input[type=checkbox]::after { content: ''; position: absolute; top: 2px; left: 2px; width: 18px; height: 18px; border-radius: 50%;
  background: #fff6e6; transition: left .15s; }
.editor-card input[type=checkbox]:checked { background: #3f7a5a; box-shadow: 0 0 0 2px #3f7a5a; }
.editor-card input[type=checkbox]:checked::after { left: 26px; }
.editor-card input[type=checkbox]:disabled { opacity: .45; cursor: default; }
.editor-card label.row { gap: 8px; margin: 6px 0; cursor: pointer; }
.editor-card .row { display: flex; gap: 6px; align-items: center; margin: 4px 0; flex-wrap: wrap; }
.editor-card .tier { background: #f3e6cf; border: 2px solid #d9c3a0; border-radius: 14px; padding: 6px 10px; margin: 6px 0; }
.editor-card .tier-head { font-weight: 700; }
.editor-card button { background: #3f7a5a; color: #fff; border: 0; border-radius: 16px; padding: 7px 14px; cursor: pointer; font-weight: 700;
  box-shadow: 0 2px 0 rgba(63, 42, 26, .25); }
.editor-card button:hover:not(:disabled) { filter: brightness(1.08); }
.editor-card button.secondary { background: #7a6a55; }
.editor-card button.danger { background: #b5503f; }
.editor-card button:disabled { opacity: .45; cursor: default; }
.editor-card button.armed { background: #f6c945; color: #3f2a1a; }
.editor-card .muted { color: #7a6a55; }
.editor-card .error { color: #c0392b; }
.editor-card .warning { color: #a85d00; }
.editor-card .issues { max-height: 180px; overflow-y: auto; background: #f3e6cf; border-radius: 10px; padding: 4px 8px; }
.editor-card .issues div { cursor: pointer; padding: 1px 0; }
.editor-card .issues div:hover { text-decoration: underline; }
.editor-card .mode-manual { color: #a87b00; font-weight: 700; }
.editor-card .mode-auto { color: #5f7384; font-weight: 700; }

.editor-shade { position: fixed; inset: 0; background: rgba(29, 58, 43, 0.55); }
.editor-card.modal { position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(440px, calc(100vw - 24px));
  max-height: calc(100vh - 32px); overflow-y: auto; padding: 14px 18px 22px; border: 6px solid #3f7a5a; border-radius: 28px;
  box-shadow: 0 8px 0 rgba(63, 42, 26, 0.25); }
.editor-shade:not(.open), .editor-card.modal:not(.open) { display: none; }
.editor-card .modal-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
.editor-card .modal-head h1 { margin: 0; }
.editor-card button.close { background: #7a6a55; border-radius: 50%; width: 38px; height: 38px; padding: 0; font-size: 18px; flex: none; }
body.editor-playing #editor-menu-button { display: none !important; }
#editor-menu-button { position: fixed; top: 12px; left: 12px; z-index: 25; width: 54px; height: 54px; border-radius: 50%; border: 4px solid #fff6e6;
  background: #3f7a5a; color: #fff; font: 700 26px/1 system-ui, sans-serif; cursor: pointer; box-shadow: 0 3px 0 rgba(63, 42, 26, 0.3); }
`;

export function ensureEditorStyle(): void {
  if (document.getElementById('editor-style')) return;
  const style = document.createElement('style');
  style.id = 'editor-style';
  style.textContent = CSS;
  document.head.append(style);
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { className?: string } = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}

export function numberInput(value: number, onChange: (v: number) => void, step = 1): HTMLInputElement {
  const input = el('input', { type: 'number', value: String(Math.round(value)), step: String(step) });
  input.addEventListener('change', () => {
    const v = Number(input.value);
    if (Number.isFinite(v)) onChange(v);
  });
  return input;
}

// A card over a shade. `z` stacks it (the properties modal sits over the menu).
export class Modal {
  readonly card: HTMLDivElement;
  private readonly shade: HTMLDivElement;
  private readonly onKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && this.isOpen) {
      event.stopPropagation();
      this.close();
    }
  };

  constructor(
    id: string,
    private readonly onClose: () => void,
    z: number,
    extraClass = '',
  ) {
    ensureEditorStyle();
    document.getElementById(id)?.remove();
    document.getElementById(`${id}-shade`)?.remove();
    this.shade = el('div', { id: `${id}-shade`, className: `editor-shade ${extraClass}-shade` });
    this.shade.style.zIndex = String(z);
    this.shade.addEventListener('pointerdown', () => this.close());
    this.card = el('div', { id, className: `editor-card modal ${extraClass}` });
    this.card.style.zIndex = String(z + 1);
    document.body.append(this.shade, this.card);
    window.addEventListener('keydown', this.onKey, true);
  }

  get isOpen(): boolean {
    return this.card.classList.contains('open');
  }

  open(): void {
    this.shade.classList.add('open');
    this.card.classList.add('open');
  }

  close(): void {
    if (!this.isOpen) return;
    this.shade.classList.remove('open');
    this.card.classList.remove('open');
    this.onClose();
  }

  // The card's title row (with ✕) and its content.
  setContent(title: string, ...children: (Node | string)[]): void {
    const close = el('button', { className: 'close', textContent: '✕', title: 'Close (Esc)' });
    close.addEventListener('click', () => this.close());
    this.card.replaceChildren(el('div', { className: 'modal-head' }, el('h1', {}, title), close), ...children);
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKey, true);
    this.shade.remove();
    this.card.remove();
  }
}
