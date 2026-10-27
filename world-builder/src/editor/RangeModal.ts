import { el, Modal, numberInput, runBusy, showToast } from './editorDom';
import { editorModel } from './editorModel';

// Range generate (owner, 2026-10-25): pick a range of floors and generate it afresh, in
// the World Generator view or while test-playing. A range past the last platform makes
// the climb longer (e.g. 1001–1100 on a climb of 1000).

export class RangeModal {
  private readonly modal: Modal;
  private from = 1;
  private to = 100;

  constructor() {
    this.modal = new Modal('editor-range', () => undefined, 40);
  }

  open(): void {
    // Starts with the next hundred after the climb's end, the usual case for growing it.
    const length = editorModel.climb.platforms.length;
    this.from = length + 1;
    this.to = length + 100;
    this.render();
    this.modal.open();
  }

  destroy(): void {
    this.modal.destroy();
  }

  private render(message = ''): void {
    const length = editorModel.climb.platforms.length;
    const from = numberInput(this.from, (v) => (this.from = v));
    const to = numberInput(this.to, (v) => (this.to = v));
    const go = el('button', { textContent: 'Generate range' });
    go.addEventListener('click', () => {
      this.from = Number(from.value);
      this.to = Number(to.value);
      const [a, b] = [this.from, this.to];
      void runBusy(`Generating floors #${a}–#${b}…`, () => editorModel.generateRange(a, b)).then((problem) => {
        if (problem) return this.render(problem);
        this.modal.close();
        showToast(`✓ Generated floors #${a}–#${b}`);
      });
    });
    this.modal.setContent(
      'Range generate',
      el('div', { className: 'row' }, 'From #', from, 'to #', to),
      el('div', { className: 'muted' }, `The climb has ${length} platforms. The floors in the range are made afresh and those above move with it; a range past #${length} makes the climb longer.`),
      ...(message ? [el('div', { className: 'error' }, message)] : []),
      el('div', { className: 'row' }, go),
    );
  }
}
