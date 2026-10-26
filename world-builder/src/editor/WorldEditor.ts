import { allWorlds, assetPaths, assetUrl, GAME } from '../../../game/src/content/content';
import { validateWorld, WORLD_PLATFORM_KEYS } from '../../../shared/src/content/schema';
import { el, Modal } from './editorDom';
import { platformSurface, sheetFrames, type Pixels } from './measure';

// The world editor (owner, 2026-10-26): makes a new world or changes one, saved as
// game/content/worlds/<uniqueName>/world.json (version 2, the owner's structure). Its
// name and description, its stages (title, background, floors), and every asset: pick
// an image from assets/ and its frames, box and walkable top are measured from its
// transparency (first guesses: check them). Names and descriptions of the platforms,
// ambients, dangers and store items are the atlas's pages. A new world starts as a copy
// of an existing one, so it is complete before its own art is picked. The file is
// checked with the game's own validator before it is saved; saving reloads the page.

type Obj = Record<string, unknown>;
const RAW_WORLDS = import.meta.glob<Obj>('../../../game/content/worlds/*/world.json', { eager: true, import: 'default' });
const SAFE_NAME = /^[a-z0-9][a-z0-9-]{0,39}$/;

function rawWorld(id: string): Obj | null {
  for (const [key, raw] of Object.entries(RAW_WORLDS)) if (key.endsWith(`/worlds/${id}/world.json`)) return structuredClone(raw);
  return null;
}

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isBoxList = (v: unknown) => Array.isArray(v) && v.length > 0 && v.every((b) => Array.isArray(b) && b.length === 4);

// An image's pixels (cached: the sheets are large).
const pixelCache = new Map<string, Promise<Pixels>>();
function pixelsOf(path: string): Promise<Pixels> {
  let p = pixelCache.get(path);
  if (!p) {
    p = new Promise<Pixels>((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
        ctx.drawImage(img, 0, 0);
        resolve(ctx.getImageData(0, 0, canvas.width, canvas.height));
      };
      img.onerror = () => reject(new Error(`could not load assets/${path}`));
      img.src = assetUrl(path);
    });
    pixelCache.set(path, p);
  }
  return p;
}

// Measure an asset entry from its image: frames for a sheet, the box for a single image,
// and the walkable top and surface for a platform. Fields it doesn't know stay as they
// are (edit them by hand).
async function measureEntry(entry: Obj): Promise<string> {
  const px = await pixelsOf(entry.image as string);
  const notes: string[] = [];
  if (Array.isArray(entry.frames)) {
    const old = entry.frames as number[][];
    const shared = old.length > 1 && old.every((b) => b[1] === old[0][1] && b[3] === old[0][3]);
    const frames = sheetFrames(px, { shareRows: shared });
    if (frames.length) {
      entry.frames = frames;
      notes.push(`${frames.length} frames`);
    } else notes.push('no frames found');
  }
  if (Array.isArray(entry.bbox) && 'walkableTop' in entry) {
    const s = platformSurface(px);
    if (s) {
      entry.bbox = s.bbox;
      entry.walkableTop = s.walkableTop;
      entry.surfaceX = s.surfaceX;
      notes.push(`walkable top ${s.walkableTop}`);
    }
  } else if (Array.isArray(entry.bbox) || Array.isArray(entry.box)) {
    const s = platformSurface(px);
    if (s) {
      if (Array.isArray(entry.bbox)) entry.bbox = s.bbox;
      else entry.box = s.bbox;
      notes.push('box');
    }
  }
  return `${px.width} × ${px.height}: ${notes.join(', ') || 'nothing to measure'}`;
}

export class WorldEditor {
  private readonly modal: Modal;
  private w: Obj = {};
  private isNew = false;
  private status = '';

  constructor() {
    this.modal = new Modal('editor-world', () => undefined, 44, 'world-editor');
    this.modal.card.style.width = 'min(680px, calc(100vw - 24px))';
  }

  // Change a world.
  open(id: string): void {
    const raw = rawWorld(id);
    if (!raw) return;
    this.w = raw;
    this.isNew = false;
    this.status = '';
    this.render();
    this.modal.open();
  }

  // A new world, starting as a copy of `from` (the start world by default).
  openNew(from: string = GAME.startWorld): void {
    const raw = rawWorld(from);
    if (!raw) return;
    const order = Math.max(0, ...allWorlds().map((w) => w.order)) + 1;
    this.w = { ...raw, uniqueName: '', name: '', description: 'Please add here', order };
    this.isNew = true;
    this.status = `A copy of ${String(raw.name)}: pick this world's own art below.`;
    this.render();
    this.modal.open();
  }

  destroy(): void {
    this.modal.destroy();
  }

  // ---- Inputs ----

  private text(o: Obj, key: string, area = false): HTMLElement {
    const input = area ? el('textarea', { value: String(o[key] ?? ''), rows: 3 }) : el('input', { type: 'text', value: String(o[key] ?? '') });
    if (area) Object.assign(input.style, { width: '100%', boxSizing: 'border-box', background: '#f3e6cf', border: '2px solid #d9c3a0', borderRadius: '10px', padding: '4px 8px', font: 'inherit' });
    input.addEventListener('change', () => (o[key] = (input as HTMLInputElement).value));
    return input;
  }

  private num(o: Obj, key: string, optional = false): HTMLInputElement {
    const input = el('input', { type: 'number', value: o[key] === undefined ? '' : String(o[key]), step: 'any' });
    input.addEventListener('change', () => {
      if (input.value.trim() === '' && optional) delete o[key];
      else if (Number.isFinite(Number(input.value))) o[key] = Number(input.value);
    });
    return input;
  }

  private assetSelect(o: Obj, key: string, filter: (p: string) => boolean, measure: boolean): HTMLElement {
    const select = el('select');
    select.style.maxWidth = '100%';
    const current = String(o[key] ?? '');
    const paths = assetPaths().filter((p) => filter(p) || p === current);
    const groups = new Map<string, string[]>();
    for (const p of paths) {
      const dir = p.slice(0, p.lastIndexOf('/'));
      groups.set(dir, [...(groups.get(dir) ?? []), p]);
    }
    for (const [dir, list] of groups) {
      const group = el('optgroup', { label: dir });
      for (const p of list) group.append(el('option', { value: p, textContent: p.slice(dir.length + 1), selected: p === current }));
      select.append(group);
    }
    select.addEventListener('change', async () => {
      o[key] = select.value;
      if (!measure) return;
      this.status = `Measuring ${select.value}…`;
      this.render();
      try {
        this.status = `${select.value}: ${await measureEntry(o)}`;
      } catch (e) {
        this.status = String(e);
      }
      this.render();
    });
    return select;
  }

  // An asset entry: its image (measured when picked), its frame count, and its other
  // values as plain fields.
  private asset(title: string, entry: Obj, filter: (p: string) => boolean = (p) => /\.png$/.test(p)): Node[] {
    const remeasure = el('button', { className: 'secondary', textContent: '↻ Measure', title: 'Measure the frames and box again from the image' });
    remeasure.addEventListener('click', async () => {
      try {
        this.status = `${String(entry.image)}: ${await measureEntry(entry)}`;
      } catch (e) {
        this.status = String(e);
      }
      this.render();
    });
    const fields: Node[] = [];
    for (const [key, value] of Object.entries(entry)) {
      if (['image', 'name', 'description'].includes(key) || isBoxList(value) || isObj(value)) continue;
      if (typeof value === 'number') fields.push(el('label', { className: 'row' }, key, this.num(entry, key)));
      else if (typeof value === 'boolean') {
        const box = el('input', { type: 'checkbox', checked: value });
        box.addEventListener('change', () => (entry[key] = box.checked));
        fields.push(el('label', { className: 'row' }, box, key));
      } else if (Array.isArray(value) && value.every((v) => typeof v === 'number')) {
        const input = el('input', { type: 'text', value: value.join(', ') });
        input.style.width = '150px';
        input.addEventListener('change', () => (entry[key] = input.value.split(',').map((v) => Number(v.trim())).filter((v) => Number.isFinite(v))));
        fields.push(el('label', { className: 'row' }, key, input));
      } else if (typeof value === 'string') {
        const input = el('input', { type: 'text', value });
        input.style.width = '110px';
        input.addEventListener('change', () => (entry[key] = input.value));
        fields.push(el('label', { className: 'row' }, key, input));
      }
    }
    const frames = Array.isArray(entry.frames) ? `${(entry.frames as unknown[]).length} frames` : Array.isArray(entry.bbox) ? `box ${(entry.bbox as number[]).join(', ')}` : Array.isArray(entry.box) ? `box ${(entry.box as number[]).join(', ')}` : '';
    return [
      el('div', { className: 'row' }, el('strong', {}, title), el('span', { className: 'muted' }, frames)),
      el('div', { className: 'row' }, this.assetSelect(entry, 'image', filter, true), remeasure),
      el('div', { className: 'row' }, ...fields),
    ];
  }

  // A name and description (an atlas page entry).
  private info(o: Obj): Node[] {
    return [el('label', {}, 'Name', this.text(o, 'name')), el('label', {}, 'Description', this.text(o, 'description', true))];
  }

  private block(...children: (Node | string)[]): HTMLDivElement {
    return el('div', { className: 'tier' }, ...children);
  }

  // ---- Sections ----

  private identity(): Node[] {
    const w = this.w;
    const id = el('input', { type: 'text', value: String(w.uniqueName ?? ''), disabled: !this.isNew, placeholder: 'e.g. the-frost-falls' });
    id.addEventListener('change', () => (w.uniqueName = id.value.trim().toLowerCase()));
    return [
      el('h2', {}, 'World'),
      el('label', {}, 'Unique name (its folder; lowercase letters, digits and dashes)', id),
      el('label', {}, 'Name', this.text(w, 'name')),
      el('label', {}, 'Description', this.text(w, 'description', true)),
      el('div', { className: 'row' }, 'Order', this.num(w, 'order'), 'Opens at platform', this.num(w, 'unlockPlatform', true), el('span', { className: 'muted' }, '(empty: the previous world\'s Peak)')),
    ];
  }

  private stages(): Node[] {
    const stages = (this.w.stages as Obj[]).slice().sort((a, b) => (a.index as number) - (b.index as number));
    const rows = stages.map((s, i) => {
      const last = i === stages.length - 1;
      const remove = el('button', { className: 'danger', textContent: '✕', title: 'Remove this stage', disabled: stages.length <= 2 });
      remove.addEventListener('click', () => {
        this.w.stages = stages.filter((x) => x !== s).map((x, j) => ({ ...x, index: j + 1 }));
        this.render();
      });
      return this.block(
        el('div', { className: 'row' }, el('strong', {}, `${i + 1}.`), this.text(s, 'title'), remove),
        el('div', { className: 'row' }, 'Background', this.assetSelect(s, 'bg_asset', (p) => /\.(jpe?g|png|webp)$/.test(p) && /background/.test(p), false)),
        last
          ? el('div', { className: 'muted' }, 'The last stage is endless.')
          : el('div', { className: 'row' }, 'Floors', this.num(s, 'floors', true), 'Hand-made intro', this.num(s, 'intro', true), 'Blend from', this.num(s, 'start', true)),
      );
    });
    const add = el('button', { className: 'secondary', textContent: '+ Add a stage' });
    add.addEventListener('click', () => {
      const last = stages[stages.length - 1];
      const n = stages.length + 1;
      const fresh: Obj = { id: `stage-${n}`, title: `Stage ${n}`, index: n, bg_asset: last.bg_asset };
      // The new stage goes last (endless); the old last one gets a length.
      this.w.stages = [...stages.map((s, i) => (i === stages.length - 1 ? { floors: 200, intro: 15, ...s } : s)), fresh];
      this.render();
    });
    return [
      el('h2', {}, 'Stages'),
      el('div', { className: 'muted' }, "Saved climbs plan by stage: keep a stage's id when climbs use it."),
      ...rows,
      el('div', { className: 'row' }, add),
    ];
  }

  private platforms(): Node[] {
    const pl = this.w.platform as Obj;
    const nodes: Node[] = [el('h2', {}, 'Platforms')];
    for (const key of WORLD_PLATFORM_KEYS) {
      const entry = pl[key];
      if (!isObj(entry)) continue;
      nodes.push(this.block(...this.asset(key, entry), ...this.info(entry)));
    }
    return nodes;
  }

  private ambients(): Node[] {
    const nodes: Node[] = [el('h2', {}, 'Interactive ambients'), el('div', { className: 'muted' }, 'Only the first of each plays for now.')];
    for (const key of ['falling', 'floating']) {
      for (const entry of (this.w[key] as Obj[]) ?? []) {
        nodes.push(this.block(...this.asset(`${key}: main`, entry.main_asset as Obj), ...this.asset(`${key}: collide`, entry.collide_asset as Obj), ...this.info(entry)));
      }
    }
    return nodes;
  }

  private dangers(): Node[] {
    const nodes: Node[] = [el('h2', {}, 'Dangers'), el('div', { className: 'muted' }, "The wall pusher's art and words are with the platforms (pusher-blocker).")];
    for (const key of ['punisher', 'chaser']) {
      for (const entry of (this.w[key] as Obj[]) ?? []) nodes.push(this.block(...this.asset(key, entry.main_asset as Obj), ...this.info(entry)));
    }
    return nodes;
  }

  private effects(): Node[] {
    const fx = this.w.effects as Obj;
    return [el('h2', {}, 'Effects'), ...Object.entries(fx).filter(([, v]) => isObj(v)).map(([key, v]) => this.block(...this.asset(key, v as Obj)))];
  }

  private atlas(): Node[] {
    if (!isObj(this.w.atlas)) return [];
    return [el('h2', {}, 'Atlas book'), el('div', { className: 'muted' }, 'open: the frames played to open it (closing plays them back); display: the frame shown at the top of the atlas climb.'), this.block(...this.asset('atlas', this.w.atlas))];
  }

  private store(): Node[] {
    const store = this.w.store;
    if (!isObj(store)) return [];
    const items = (store.items as Obj[]).map((item) =>
      this.block(el('div', { className: 'row' }, el('strong', {}, String(item.id)), 'Price', this.num(item, 'price'), 'Amount', this.num(item, 'amount')), ...this.info(item)),
    );
    return [el('h2', {}, 'Store'), el('label', {}, 'Title', this.text(store, 'title')), ...items];
  }

  // ---- Save ----

  private async save(): Promise<void> {
    const w = this.w;
    const id = String(w.uniqueName ?? '');
    const fail = (message: string) => {
      this.status = message;
      this.render();
    };
    if (!SAFE_NAME.test(id)) return fail('The unique name must be lowercase letters, digits and dashes.');
    if (this.isNew && allWorlds().some((x) => x.id === id)) return fail(`A world "${id}" already exists.`);
    if (!String(w.name ?? '').trim()) return fail('Give the world a name.');
    if (allWorlds().some((x) => x.id !== id && x.order === w.order)) return fail(`Another world already has order ${String(w.order)}.`);
    const orders = [...allWorlds().filter((x) => x.id !== id), { id, order: w.order as number }];
    const start = orders.find((o) => o.id === GAME.startWorld);
    if (start && orders.some((o) => o.id !== start.id && o.order <= start.order)) return fail('The start world must keep the lowest order.');
    try {
      validateWorld(structuredClone(w), `content/worlds/${id}/world.json`);
    } catch (e) {
      return fail(e instanceof Error ? e.message : String(e));
    }
    this.status = 'Saving…';
    this.render();
    try {
      const res = await fetch('/__worlds/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(w) });
      const out = (await res.json()) as { ok: boolean; message?: string; path?: string };
      this.status = out.ok ? `Saved ${out.path}. The page reloads with it.` : `Not saved: ${out.message}`;
    } catch (e) {
      this.status = `Not saved: ${String(e)}`;
    }
    this.render();
  }

  private render(): void {
    const save = el('button', { textContent: this.isNew ? 'Create world' : 'Save world' });
    save.addEventListener('click', () => void this.save());
    const status = el('div', { className: 'muted' }, this.status);
    this.modal.setContent(
      this.isNew ? 'New world' : `Edit ${String(this.w.name)}`,
      status,
      ...this.identity(),
      ...this.stages(),
      ...this.platforms(),
      ...this.ambients(),
      ...this.dangers(),
      ...this.effects(),
      ...this.atlas(),
      ...this.store(),
      el('h2', {}, 'Save'),
      el('div', { className: 'muted' }, `game/content/worlds/${String(this.w.uniqueName || '…')}/world.json. The colour tints by floor are kept as they are.`),
      el('div', { className: 'row' }, save),
      el('div', { className: 'muted' }, this.status),
    );
  }
}
