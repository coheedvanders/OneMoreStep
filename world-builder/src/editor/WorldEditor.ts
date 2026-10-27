import { allWorlds, assetPaths, assetUrl, GAME } from '../../../game/src/content/content';
import { STAGE_DANGERS, STAGE_PLATFORMS, validateWorld, WORLD_PLATFORM_KEYS } from '../../../shared/src/content/schema';
import { el, Modal } from './editorDom';
import { platformSurface, sheetFrames, type Pixels } from './measure';
import { PLACEMENT } from '../../../shared/src/config/placementConfig';
import { STORM_CLOUD } from '../../../game/src/config/platformConfig';

// The floor each listable type starts at by the usual rules (placementConfig.ts, the
// storm's STORM_CLOUD.from; the bees only come where a climb's Hazard ranges put them).
function usualStart(kind: string): number {
  const r = PLACEMENT.rules;
  const unlock = (...kinds: string[]) => Math.min(...r.unlocks.filter((u) => kinds.includes(u.kind)).map((u) => u.from));
  switch (kind) {
    case 'moving':
      return unlock('moverX', 'moverY');
    case 'bouncy':
      return unlock('mushroom');
    case 'temporary':
      return unlock('leaf');
    case 'wallbounce':
      return r.gates.fromFloor;
    case 'falling':
      return r.hazards.falling.from;
    case 'fading':
      return r.hazards.fading.from;
    case 'punisher':
      return STORM_CLOUD.from;
    case 'pusher-blocker':
      return r.pushers.from;
    default:
      return Infinity;
  }
}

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

// A picked asset's look (owner, 2026-10-27): its first frame (or its measured box), or
// the whole image, on a checkerboard so transparency shows. Drawn once the image loads.
const imageCache = new Map<string, Promise<HTMLImageElement>>();
function imageOf(path: string): Promise<HTMLImageElement> {
  let p = imageCache.get(path);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`could not load assets/${path}`));
      img.src = assetUrl(path);
    });
    imageCache.set(path, p);
  }
  return p;
}

const PREVIEW = { height: 84, maxWidth: 260 };

function preview(entry: Obj, imageKey = 'image'): HTMLCanvasElement {
  const canvas = el('canvas', { className: 'asset-preview', title: String(entry[imageKey] ?? '') });
  canvas.width = PREVIEW.height;
  canvas.height = PREVIEW.height;
  const path = entry[imageKey];
  if (typeof path !== 'string' || !path) return canvas;
  const rect = (Array.isArray(entry.frames) && Array.isArray(entry.frames[0]) ? entry.frames[0] : Array.isArray(entry.bbox) ? entry.bbox : Array.isArray(entry.box) ? entry.box : null) as number[] | null;
  void imageOf(path)
    .then((img) => {
      const [x0, y0, x1, y1] = rect ?? [0, 0, img.naturalWidth, img.naturalHeight];
      const w = Math.max(1, x1 - x0);
      const h = Math.max(1, y1 - y0);
      const scale = Math.min(PREVIEW.height / h, PREVIEW.maxWidth / w);
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      canvas.getContext('2d')?.drawImage(img, x0, y0, w, h, 0, 0, canvas.width, canvas.height);
    })
    .catch(() => (canvas.title = `Missing: assets/${path}`));
  return canvas;
}

const STYLE = `
.world-editor .asset-preview { display: block; max-width: 100%; border-radius: 10px; border: 2px solid #d9c3a0; margin: 4px 0;
  background: repeating-conic-gradient(#efe2c9 0% 25%, #fff6e6 0% 50%) 0 0 / 16px 16px; }
.world-editor .tier.stage { position: relative; padding-right: 44px; }
.world-editor .tier.stage button.stage-remove { position: absolute; top: 6px; right: 6px; width: 28px; height: 28px; padding: 0; border-radius: 50%;
  background: #a69a8a; color: #fff; font-size: 14px; line-height: 28px; }
.world-editor .chips button { padding: 3px 10px; border-radius: 12px; font-size: 13px; background: #d9cbb4; color: #6b5a45; box-shadow: none; }
.world-editor .chips button.on { background: #3f7a5a; color: #fff; }
.world-editor .chips button:disabled { opacity: 1; background: #b9cdbf; color: #3f2a1a; }
.world-editor .chips .label { min-width: 70px; color: #7a6a55; }
`;

function ensureStyle(): void {
  if (document.getElementById('world-editor-style')) return;
  document.head.append(el('style', { id: 'world-editor-style', textContent: STYLE }));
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
    ensureStyle();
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
      // The preview follows the pick.
      if (!measure) return this.render();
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
      preview(entry),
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
    // Each stage's floors by its default size (Generate may split a climb evenly instead).
    let next = 1;
    const bounds = stages.map((s, i) => {
      const from = next;
      const to = i === stages.length - 1 ? Infinity : from + (typeof s.floors === 'number' ? s.floors : 200) - 1;
      next = to + 1;
      return { from, to };
    });
    const rows = stages.map((s, i) => {
      const last = i === stages.length - 1;
      // Top right, grey (owner, 2026-10-27).
      const remove = el('button', { className: 'stage-remove', textContent: '✕', title: 'Remove this stage', disabled: stages.length <= 2 });
      remove.addEventListener('click', () => {
        this.w.stages = stages.filter((x) => x !== s).map((x, j) => ({ ...x, index: j + 1 }));
        this.render();
      });
      const block = this.block(
        remove,
        el('div', { className: 'row' }, el('strong', {}, `${i + 1}.`), this.text(s, 'title')),
        el('div', { className: 'row' }, 'Background', this.assetSelect(s, 'bg_asset', (p) => /\.(jpe?g|png|webp)$/.test(p) && /background/.test(p), false)),
        preview(s, 'bg_asset'),
        last
          ? el('div', { className: 'muted' }, 'The last stage is endless.')
          : el('div', { className: 'row' }, 'Floors', this.num(s, 'floors', true), 'Hand-made intro', this.num(s, 'intro', true), 'Blend from', this.num(s, 'start', true)),
        this.chips(s, bounds[i], 'platforms', STAGE_PLATFORMS, (k) => this.platformLabel(k), 'Platforms', ['Standard', 'Store']),
        this.chips(s, bounds[i], 'dangers', STAGE_DANGERS, (k) => this.dangerLabel(k), 'Dangers'),
      );
      block.classList.add('stage');
      return block;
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
      el('div', { className: 'muted' }, 'Each stage lists the platforms and dangers that can be generated in it (green: can come, from the floor shown). They start as the usual rules give them (leaves #30, falling #100, the storm #800 …). Turning one on in a stage before its usual floor brings it from the stage\'s first floor; turning one off keeps it out of the stage. Bees come only where a climb\'s Hazard ranges put them, unless a stage turns them on; a climb\'s Hazard ranges decide their danger by themselves. Hand-placed platforms are always kept.'),
      ...rows,
      el('div', { className: 'row' }, add),
    ];
  }

  // A stage's list of what can be generated there (owner, 2026-10-27; the game's rules in
  // shared/src/levels/stageAllow.ts). Without a list the chips show what the usual rules
  // bring into the stage's floors; the file keeps a list only while it differs from that.
  private chips<K extends string>(s: Obj, stage: { from: number; to: number }, key: string, kinds: readonly K[], label: (k: K) => string, title: string, always: string[] = []): HTMLElement {
    const list = Array.isArray(s[key]) ? (s[key] as K[]) : null;
    const usual = (k: K) => Number.isFinite(usualStart(k)) && usualStart(k) <= stage.to;
    const on = (k: K) => (list ? list.includes(k) : usual(k));
    const row = el('div', { className: 'row chips' }, el('span', { className: 'label' }, title));
    for (const name of always) row.append(el('button', { textContent: name, disabled: true, title: 'Always generated' }));
    for (const k of kinds) {
      // Where it starts in this stage: its usual floor if that is inside, else the stage's first.
      const start = usual(k) ? Math.max(stage.from, usualStart(k)) : stage.from;
      const b = el('button', {
        className: on(k) ? 'on' : '',
        textContent: on(k) && start > stage.from ? `${label(k)} #${start}` : label(k),
        title: on(k) ? `Can be generated here from #${start} (click to leave it out)` : `Left out here (click to bring it from #${start})`,
      });
      b.addEventListener('click', () => {
        const chosen = kinds.filter((x) => (x === k ? !on(x) : on(x)));
        if (kinds.every((x) => chosen.includes(x) === usual(x))) delete s[key];
        else s[key] = chosen;
        this.render();
      });
      row.append(b);
    }
    return row;
  }

  private platformLabel(k: (typeof STAGE_PLATFORMS)[number]): string {
    if (k === 'falling') return 'Falling';
    if (k === 'fading') return 'Fading';
    const entry = (this.w.platform as Obj | undefined)?.[k];
    return isObj(entry) && typeof entry.name === 'string' && entry.name ? entry.name : k;
  }

  private dangerLabel(k: (typeof STAGE_DANGERS)[number]): string {
    const entry = k === 'pusher-blocker' ? (this.w.platform as Obj | undefined)?.[k] : ((this.w[k] as Obj[] | undefined) ?? [])[0];
    const fallback = { punisher: 'Storm cloud', chaser: 'Chaser', 'pusher-blocker': 'Wall pusher' }[k];
    return isObj(entry) && typeof entry.name === 'string' && entry.name ? entry.name : fallback;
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
      // The platforms before the stages (owner, 2026-10-27), whose lists name them.
      ...this.platforms(),
      ...this.stages(),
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
