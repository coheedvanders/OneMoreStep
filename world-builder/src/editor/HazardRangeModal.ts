import type { FloorRange } from '../../../shared/src/levels/climb';
import { el, Modal } from './editorDom';
import { editorModel } from './editorModel';

// The hazards' floor ranges (owner, 2026-10-26), from the toolbox: where the storm cloud
// (punisher) comes at random floors to strike, and where the chaser bees come (their speed
// rises with the floor by itself). A range without an end lasts for good (in an endless
// climb, the random floors too). A climb without storm ranges has the storm from #800,
// as before; without chaser ranges, no bees.

type Kind = 'punisher' | 'chaser';
const LABELS: Record<Kind, { title: string; none: string }> = {
  punisher: { title: 'Storm cloud (punisher)', none: 'No ranges: from #800 on, as before.' },
  chaser: { title: 'Chaser bees', none: 'No ranges: no bees in this climb.' },
};

export class HazardRangeModal {
  private readonly modal: Modal;

  constructor(private readonly edited: () => void) {
    this.modal = new Modal('editor-hazards', () => undefined, 40);
  }

  open(): void {
    this.render();
    this.modal.open();
  }

  destroy(): void {
    this.modal.destroy();
  }

  private set(kind: Kind, ranges: FloorRange[]): void {
    editorModel.setRanges(kind, ranges);
    this.edited();
    this.render();
  }

  private section(kind: Kind): Node[] {
    const ranges = editorModel.climb[kind] ?? [];
    const rows = ranges.map((r, i) => {
      const from = el('input', { type: 'number', value: String(r.from), min: '1' });
      const to = el('input', { type: 'number', value: r.to === undefined ? '' : String(r.to), placeholder: 'for good' });
      const apply = () => {
        const next = ranges.map((x) => ({ ...x }));
        const f = Math.max(1, Math.round(Number(from.value)));
        const t = to.value.trim() === '' ? undefined : Math.max(f, Math.round(Number(to.value)));
        next[i] = t === undefined ? { from: f } : { from: f, to: t };
        this.set(kind, next);
      };
      from.addEventListener('change', apply);
      to.addEventListener('change', apply);
      const remove = el('button', { className: 'danger', textContent: '✕', title: 'Remove this range' });
      remove.addEventListener('click', () => this.set(kind, ranges.filter((_, j) => j !== i)));
      return el('div', { className: 'row' }, 'From #', from, 'to #', to, remove);
    });
    const add = el('button', { className: 'secondary', textContent: '+ Add a range' });
    add.addEventListener('click', () => {
      const last = ranges[ranges.length - 1];
      const start = last ? (last.to ?? last.from) + 1 : 1;
      this.set(kind, [...ranges, { from: start, to: start + 99 }]);
    });
    return [el('h2', {}, LABELS[kind].title), ...(rows.length ? rows : [el('div', { className: 'muted' }, LABELS[kind].none)]), el('div', { className: 'row' }, add)];
  }

  private render(): void {
    this.modal.setContent(
      'Hazard ranges',
      el('div', { className: 'muted' }, 'Leave "to" empty for a range that lasts for good.'),
      ...this.section('punisher'),
      ...this.section('chaser'),
      el('div', { className: 'muted' }, "The bees' speed rises with the floor by itself."),
    );
  }
}
