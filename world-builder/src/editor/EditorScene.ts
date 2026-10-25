import Phaser from 'phaser';
import { SCENE_KEYS } from '../../../game/src/config/sceneKeys';
import { WORLD_WIDTH, type ClimbPlatform } from '../../../shared/src/levels/climb';
import { mushroomCap, mushroomHeight } from '../../../shared/src/levels/reach';
import { reachParamsFromConfig } from '../../../game/src/levels/reachConfig';
import { wallCoreWidth } from '../../../game/src/platforms/WallBounceSurface';
import { fitCamera } from '../../../game/src/ui/coverImage';
import { EditorPanel } from './EditorPanel';
import { setActiveWorld } from '../../../game/src/content/content';
import { editorModel, editorWorld } from './editorModel';
import { attachPlayEditor } from './PlayEditor';
import { loadCheats } from './testCheats';
import { PropertiesModal } from './PropertiesModal';

// World Generator view (dev only, ?editor): the climb drawn as a schematic, scrolled
// vertically. Tier bands behind, the plan's ranges in the left gutter (yellow =
// manual, grey = auto), platforms numbered, problems outlined (red = error, orange =
// warning). World x runs 0–720 as in the game; world y = −height. The view fills the
// screen; the World Generator's menu opens from its ☰ button (EditorPanel), a
// double-click opens a platform's properties (PropertiesModal), and a selected
// platform in a manual range can be resized by dragging its ends, a selected hand-placed
// wallbounce by dragging its top or bottom (owner, 2026-10-24).

const PLATFORM_THICKNESS = 16;
const SNAP = 5;
const TREAT_RADIUS = 14; // drawn size of a treat in the schematic, world px
const EDGE_GRAB_PX = 12; // screen px around a selected platform's end that grabs it for resizing
const MIN_WIDTH = 60;
const MIN_WALL_HEIGHT = 150;
const DOUBLE_CLICK_MS = 350;
// Every platform's number is shown from this zoom up; further out, every 5th.
const NUMBERS_ALL_FROM_ZOOM = 0.12;
// Tier band colours, by the tier's position in the world's list (the last, endless
// tier always gets the final colour).
const TIER_COLORS = [0xd8efcf, 0xc4e6bd, 0xb5ddd2, 0xdbe9f6, 0xe9f0d8, 0xd2e4ef];
const ENDLESS_COLOR = 0xf0e8fb;
const tierColor = (id: string) => {
  const tiers = editorWorld().tiers;
  const i = tiers.findIndex((t) => t.id === id);
  return i === tiers.length - 1 ? ENDLESS_COLOR : TIER_COLORS[Math.max(0, i) % TIER_COLORS.length];
};
const tierName = (id: string) => editorWorld().tiers.find((t) => t.id === id)?.name ?? id;
const KIND_COLOR: Record<ClimbPlatform['kind'], number> = { standard: 0x5fae63, leaf: 0x9fd85a, mover: 0x4ea8de };

type Drag =
  | { type: 'pan'; startY: number; startH: number }
  | { type: 'platform'; index: number; dx: number; dh: number; moved: boolean }
  | { type: 'resize'; index: number; side: -1 | 1; moved: boolean }
  | { type: 'wallResize'; index: number; end: 'top' | 'bottom'; moved: boolean }
  | { type: 'wall'; index: number; dx: number; dh: number; moved: boolean }
  | { type: 'treat'; index: number; dx: number; dh: number; moved: boolean };

export class EditorScene extends Phaser.Scene {
  private g!: Phaser.GameObjects.Graphics;
  private labels: Phaser.GameObjects.Text[] = [];
  private panel!: EditorPanel;
  private props!: PropertiesModal;
  // The last press on something, for double-clicks.
  private lastPress = { at: -Infinity, key: '' };
  private unsubscribe?: () => void;
  private drag?: Drag;
  private dirty = true;

  constructor() {
    super(SCENE_KEYS.editor);
  }

  create(): void {
    document.body.classList.add('editor-mode');
    document.body.classList.remove('editor-playing');
    this.cameras.main.setBackgroundColor('#eef5ef');
    setActiveWorld(editorWorld().id);
    this.g = this.add.graphics();
    this.labels = [];
    this.panel = new EditorPanel({ goTo: (n) => this.goTo(n), playFrom: (n) => this.playFrom(n) });
    this.props = new PropertiesModal({ playFrom: (n) => this.playFrom(n) });
    this.unsubscribe = editorModel.subscribe(() => {
      this.panel.render();
      this.input.setDefaultCursor(editorModel.tool ? 'crosshair' : 'default');
      this.dirty = true;
    });
    if (editorModel.climb.platforms.length === 0) editorModel.generate(false);
    const onLibrary = () => this.panel.render(true);
    window.addEventListener('climbs-changed', onLibrary);

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onDown, this);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this.onMove, this);
    this.input.on(Phaser.Input.Events.POINTER_UP, this.onUp, this);
    this.input.on(Phaser.Input.Events.POINTER_WHEEL, this.onWheel, this);
    this.input.keyboard?.on('keydown', this.onKey, this);

    this.layout();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
      window.removeEventListener('climbs-changed', onLibrary);
      this.unsubscribe?.();
      this.panel.destroy();
      this.props.destroy();
    });
    if (import.meta.env.DEV) (window as unknown as { __editor?: unknown }).__editor = { scene: this, model: editorModel };
  }

  update(): void {
    if (!this.dirty) return;
    this.dirty = false;
    this.draw();
  }

  private layout(): void {
    fitCamera(this);
    this.dirty = true;
  }

  private applyView(): void {
    const cam = this.cameras.main;
    cam.setZoom(editorModel.zoom);
    cam.centerOn(WORLD_WIDTH / 2 - 40, -editorModel.viewH);
  }

  private visibleRange(): [number, number] {
    const half = this.scale.height / 2 / editorModel.zoom;
    return [editorModel.viewH - half - 300, editorModel.viewH + half + 300];
  }

  private draw(): void {
    this.applyView();
    const { climb, issues, selected } = editorModel;
    const p = reachParamsFromConfig();
    const g = this.g.clear();
    const [lo, hi] = this.visibleRange();
    const zoom = editorModel.zoom;
    const px = 1 / zoom; // one screen pixel, in world units
    let label = 0;
    const text = (x: number, y: number, s: string, color = '#24382c', size = 13) => {
      let t = this.labels[label];
      if (!t) {
        t = this.add.text(0, 0, '', { fontFamily: 'system-ui, sans-serif', fontSize: '13px', color });
        this.labels.push(t);
      }
      label++;
      return t.setText(s).setPosition(x, y).setScale(px * (size / 13)).setColor(color).setVisible(true).setOrigin(1, 0.5);
    };

    // Tier bands (from the top of the tier's first platform below to its last).
    const hAt = (n: number) => (n <= 0 ? 0 : (climb.platforms[Math.min(n, climb.platforms.length) - 1]?.h ?? 0));
    for (const tier of climb.plan) {
      const from = hAt(tier.from - 1);
      const to = hAt(tier.to);
      g.fillStyle(tierColor(tier.tier), 1).fillRect(-90, -to, WORLD_WIDTH + 110, to - from);
      if (from < hi && to > lo) text(WORLD_WIDTH + 14, -Math.max(from + 40 * px, Math.min(to - 20 * px, (lo + hi) / 2)), tierName(tier.tier), '#5b7564', 15).setOrigin(0, 0.5);
      // Ranges: a strip in the left gutter.
      for (const range of tier.ranges) {
        const a = hAt(range.from - 1);
        const b = hAt(range.to);
        g.fillStyle(range.mode === 'manual' ? 0xf6c945 : 0x8794a0, range.mode === 'manual' ? 0.9 : 0.55).fillRect(-80, -b, 26, b - a);
        g.lineStyle(px, 0x24382c, 0.4).strokeRect(-80, -b, 26, b - a);
        if (a < hi && b > lo) text(-86, -Math.max(a + 30 * px, Math.min(b, (lo + hi) / 2)), `${range.from}–${range.to}`, '#24382c', 12);
      }
    }
    const peakFrom = hAt(climb.platforms.length);
    g.fillStyle(ENDLESS_COLOR, 1).fillRect(-90, -(peakFrom + 3000), WORLD_WIDTH + 110, 3000);

    // World edges and the base.
    g.lineStyle(2 * px, 0x24382c, 0.5).lineBetween(0, -hi, 0, -Math.min(lo, 0)).lineBetween(WORLD_WIDTH, -hi, WORLD_WIDTH, -Math.min(lo, 0));
    g.fillStyle(0x7a5a3c, 1).fillRect(0, 0, WORLD_WIDTH, 30);

    // Trunks.
    climb.walls.forEach((w, i) => {
      if (w.topH < lo || w.bottomH > hi) return;
      const core = wallCoreWidth(w.topH - w.bottomH);
      const left = w.faceDir === 1 ? w.faceX - core : w.faceX;
      g.fillStyle(0x8b5a3c, 0.85).fillRect(left, -w.topH, core, w.topH - w.bottomH);
      g.lineStyle(3 * px, 0x3d2616, 1).lineBetween(w.faceX, -w.topH, w.faceX, -w.bottomH);
      if (selected?.type === 'wall' && selected.index === i) {
        g.lineStyle(4 * px, 0xffffff, 1).strokeRect(left, -w.topH, core, w.topH - w.bottomH);
        // Resize handles at the top and the bottom (hand-placed ones only).
        if (editorModel.isWallEditable(i)) {
          for (const h of [w.topH, w.bottomH]) {
            g.fillStyle(0xfff6e6, 1).fillRoundedRect(left - 6 * px, -h - 6 * px, core + 12 * px, 12 * px, 4 * px);
            g.lineStyle(3 * px, 0x3f7a5a, 1).strokeRoundedRect(left - 6 * px, -h - 6 * px, core + 12 * px, 12 * px, 4 * px);
          }
        }
      }
    });

    // Platforms.
    const issueBy = new Map<number, 'error' | 'warning'>();
    for (const issue of issues) if (issueBy.get(issue.platform) !== 'error') issueBy.set(issue.platform, issue.severity);
    climb.platforms.forEach((pl, i) => {
      const reachTop = pl.h + (pl.mover?.axis === 'y' ? Math.max(0, pl.mover.range) : 0) + 200;
      const reachBottom = pl.h + (pl.mover?.axis === 'y' ? Math.min(0, pl.mover.range) : 0) - 50;
      if (reachTop < lo || reachBottom > hi) return;
      const w = pl.right - pl.left;
      if (pl.mover) {
        const dx = pl.mover.axis === 'x' ? pl.mover.range : 0;
        const dh = pl.mover.axis === 'y' ? pl.mover.range : 0;
        g.lineStyle(2 * px, KIND_COLOR.mover, 0.8).lineBetween(pl.left + w / 2, -pl.h, pl.left + w / 2 + dx, -(pl.h + dh));
        g.lineStyle(2 * px, KIND_COLOR.mover, 0.6).strokeRect(pl.left + dx, -(pl.h + dh), w, PLATFORM_THICKNESS);
      }
      g.fillStyle(KIND_COLOR[pl.kind], 1).fillRect(pl.left, -pl.h, w, PLATFORM_THICKNESS);
      if (pl.mushroom) {
        const cap = mushroomCap(p, pl, pl.mushroom.at);
        g.fillStyle(0xf28b9b, 1).fillRect(cap.left, -cap.top, cap.right - cap.left, mushroomHeight(p, pl));
      }
      if (pl.store) {
        // The shop stall: a little brown hut with a green roof on the platform.
        const sw = Math.min(w * 0.6, 90);
        const cx = pl.left + w / 2;
        g.fillStyle(0x8a5a32, 1).fillRect(cx - sw / 2, -pl.h - sw * 0.55, sw, sw * 0.55);
        g.fillStyle(0x5fae6e, 1).fillTriangle(cx - sw * 0.65, -pl.h - sw * 0.5, cx + sw * 0.65, -pl.h - sw * 0.5, cx, -pl.h - sw * 0.95);
      }
      if (pl.behavior === 'falling') {
        // Falling: dusty, with cracks.
        g.fillStyle(0xe6d6c2, 0.7).fillRect(pl.left, -pl.h, w, PLATFORM_THICKNESS);
        g.lineStyle(2 * px, 0x6b4429, 1);
        for (const f of [0.3, 0.6, 0.85]) g.lineBetween(pl.left + f * w, -pl.h, pl.left + f * w - 5 * px, -pl.h + PLATFORM_THICKNESS);
      } else if (pl.behavior === 'fading') {
        // Fading: half see-through, with a dashed outline.
        g.fillStyle(0xffffff, 0.55).fillRect(pl.left, -pl.h, w, PLATFORM_THICKNESS);
        g.lineStyle(2 * px, 0x7a8fa6, 1);
        for (let x = pl.left; x < pl.right; x += 12 * px) g.lineBetween(x, -pl.h - 2 * px, Math.min(pl.right, x + 6 * px), -pl.h - 2 * px);
      }
      const issue = issueBy.get(i + 1);
      if (issue) g.lineStyle(4 * px, issue === 'error' ? 0xe53935 : 0xf39c12, 1).strokeRect(pl.left - 3 * px, -pl.h - 3 * px, w + 6 * px, PLATFORM_THICKNESS + 6 * px);
      if (selected?.type === 'platform' && selected.index === i) {
        g.lineStyle(4 * px, 0x111111, 1).strokeRect(pl.left - 6 * px, -pl.h - 6 * px, w + 12 * px, PLATFORM_THICKNESS + 12 * px);
        // Resize handles at both ends (manual ranges only).
        if (editorModel.isEditable(i)) {
          for (const x of [pl.left, pl.right]) {
            g.fillStyle(0xfff6e6, 1).fillRoundedRect(x - 6 * px, -pl.h - 10 * px, 12 * px, PLATFORM_THICKNESS + 20 * px, 4 * px);
            g.lineStyle(3 * px, 0x3f7a5a, 1).strokeRoundedRect(x - 6 * px, -pl.h - 10 * px, 12 * px, PLATFORM_THICKNESS + 20 * px, 4 * px);
          }
        }
      }
      if (zoom >= NUMBERS_ALL_FROM_ZOOM || (i + 1) % 5 === 0) text(pl.left - 6 * px, -pl.h + PLATFORM_THICKNESS / 2, `#${i + 1}`, editorModel.isEditable(i) ? '#7a5b00' : '#24382c', 13);
    });

    // Treats: a biscuit dot (hand-placed ones outlined darker).
    (climb.treats ?? []).forEach((t, i) => {
      if (t.h < lo || t.h > hi) return;
      const r = Math.max(TREAT_RADIUS, 5 * px);
      g.fillStyle(0xf2c27b, 1).fillCircle(t.x, -t.h, r);
      g.lineStyle(2 * px, editorModel.isTreatEditable(i) ? 0x7a5b00 : 0x9a6430, 1).strokeCircle(t.x, -t.h, r);
      if (selected?.type === 'treat' && selected.index === i) g.lineStyle(3 * px, 0x111111, 1).strokeCircle(t.x, -t.h, r + 5 * px);
    });

    for (let i = label; i < this.labels.length; i++) this.labels[i].setVisible(false);
  }

  // ---- interaction ----

  private worldAt(pointer: Phaser.Input.Pointer): { x: number; h: number } {
    const point = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    return { x: point.x, h: -point.y };
  }

  private hit(x: number, h: number): { type: 'platform' | 'wall' | 'treat'; index: number } | null {
    const { climb } = editorModel;
    const pad = 8 / editorModel.zoom;
    const treats = climb.treats ?? [];
    for (let i = treats.length - 1; i >= 0; i--) {
      const r = Math.max(TREAT_RADIUS, 5 / editorModel.zoom) + pad;
      if ((treats[i].x - x) ** 2 + (treats[i].h - h) ** 2 <= r * r) return { type: 'treat', index: i };
    }
    for (let i = climb.platforms.length - 1; i >= 0; i--) {
      const pl = climb.platforms[i];
      const top = pl.h + (pl.mushroom ? (pl.right - pl.left) * 0.5 : 0);
      if (x >= pl.left - pad && x <= pl.right + pad && h <= top + pad && h >= pl.h - PLATFORM_THICKNESS - pad) return { type: 'platform', index: i };
    }
    for (let i = climb.walls.length - 1; i >= 0; i--) {
      const w = climb.walls[i];
      const core = wallCoreWidth(w.topH - w.bottomH);
      const left = w.faceDir === 1 ? w.faceX - core : w.faceX;
      if (x >= left && x <= left + core && h >= w.bottomH && h <= w.topH) return { type: 'wall', index: i };
    }
    return null;
  }

  // The end of the selected platform under the pointer (a manual range's), for resizing.
  private edgeAt(x: number, h: number): { index: number; side: -1 | 1 } | null {
    const sel = editorModel.selected;
    if (sel?.type !== 'platform' || !editorModel.isEditable(sel.index)) return null;
    const pl = editorModel.climb.platforms[sel.index];
    const grab = EDGE_GRAB_PX / editorModel.zoom;
    if (!pl || h > pl.h + grab || h < pl.h - PLATFORM_THICKNESS - grab) return null;
    if (Math.abs(x - pl.left) <= grab) return { index: sel.index, side: -1 };
    if (Math.abs(x - pl.right) <= grab) return { index: sel.index, side: 1 };
    return null;
  }

  // The top or bottom end of the selected wallbounce (a hand-placed one), for resizing.
  private wallEdgeAt(x: number, h: number): { index: number; end: 'top' | 'bottom' } | null {
    const sel = editorModel.selected;
    if (sel?.type !== 'wall' || !editorModel.isWallEditable(sel.index)) return null;
    const w = editorModel.climb.walls[sel.index];
    if (!w) return null;
    const grab = EDGE_GRAB_PX / editorModel.zoom;
    const core = wallCoreWidth(w.topH - w.bottomH);
    const left = w.faceDir === 1 ? w.faceX - core : w.faceX;
    if (x < left - grab || x > left + core + grab) return null;
    if (Math.abs(h - w.topH) <= grab) return { index: sel.index, end: 'top' };
    if (Math.abs(h - w.bottomH) <= grab) return { index: sel.index, end: 'bottom' };
    return null;
  }

  private onDown(pointer: Phaser.Input.Pointer): void {
    const { x, h } = this.worldAt(pointer);
    const edge = this.edgeAt(x, h);
    if (edge) {
      this.drag = { type: 'resize', index: edge.index, side: edge.side, moved: false };
      return;
    }
    const wallEdge = this.wallEdgeAt(x, h);
    if (wallEdge) {
      this.drag = { type: 'wallResize', index: wallEdge.index, end: wallEdge.end, moved: false };
      return;
    }
    const target = this.hit(x, h);
    // A double-click on something opens its properties.
    const key = target ? `${target.type}:${target.index}` : '';
    const double = !!target && key === this.lastPress.key && pointer.downTime - this.lastPress.at < DOUBLE_CLICK_MS;
    this.lastPress = { at: target && !double ? pointer.downTime : -Infinity, key };
    if (target && double) {
      editorModel.select(target);
      this.props.open();
      return;
    }
    if (!target && editorModel.tool) {
      editorModel.addAt(editorModel.tool, x, h);
      return;
    }
    if (!target) {
      this.drag = { type: 'pan', startY: pointer.y, startH: editorModel.viewH };
      return;
    }
    editorModel.select(target);
    if (target.type === 'platform') {
      const pl = editorModel.climb.platforms[target.index];
      if (editorModel.isEditable(target.index)) this.drag = { type: 'platform', index: target.index, dx: x - (pl.left + pl.right) / 2, dh: h - pl.h, moved: false };
    } else if (target.type === 'treat') {
      const t = editorModel.climb.treats![target.index];
      if (editorModel.isTreatEditable(target.index)) this.drag = { type: 'treat', index: target.index, dx: x - t.x, dh: h - t.h, moved: false };
    } else {
      const w = editorModel.climb.walls[target.index];
      this.drag = { type: 'wall', index: target.index, dx: x - w.faceX, dh: h - w.bottomH, moved: false };
    }
  }

  private onMove(pointer: Phaser.Input.Pointer): void {
    const drag = this.drag;
    if (!drag || !pointer.isDown) {
      // Over a selected platform's end: the resize cursor.
      if (!drag) {
        const { x, h } = this.worldAt(pointer);
        this.input.setDefaultCursor(this.edgeAt(x, h) ? 'ew-resize' : this.wallEdgeAt(x, h) ? 'ns-resize' : editorModel.tool ? 'crosshair' : 'default');
      }
      return;
    }
    if (drag.type === 'pan') {
      editorModel.viewH = drag.startH + (pointer.y - drag.startY) / editorModel.zoom;
      this.dirty = true;
      return;
    }
    const { x, h } = this.worldAt(pointer);
    const snap = (v: number) => Math.round(v / SNAP) * SNAP;
    drag.moved = true;
    if (drag.type === 'resize') {
      // Drag one end; the other stays. Never under MIN_WIDTH, never outside the world.
      const pl = editorModel.climb.platforms[drag.index];
      const edgeX = Math.min(WORLD_WIDTH, Math.max(0, snap(x)));
      const patch = drag.side < 0 ? { left: Math.min(edgeX, pl.right - MIN_WIDTH) } : { right: Math.max(edgeX, pl.left + MIN_WIDTH) };
      editorModel.updatePlatform(drag.index, patch, false);
    } else if (drag.type === 'wallResize') {
      // Drag the top or the bottom; the other end stays. Never under MIN_WALL_HEIGHT.
      const w = editorModel.climb.walls[drag.index];
      const patch = drag.end === 'top' ? { topH: Math.max(snap(h), w.bottomH + MIN_WALL_HEIGHT) } : { bottomH: Math.min(snap(h), w.topH - MIN_WALL_HEIGHT) };
      editorModel.updateWall(drag.index, patch, false);
    } else if (drag.type === 'platform') {
      const pl = editorModel.climb.platforms[drag.index];
      const half = (pl.right - pl.left) / 2;
      const center = Math.min(WORLD_WIDTH - half, Math.max(half, snap(x - drag.dx)));
      editorModel.updatePlatform(drag.index, { left: Math.round(center - half), right: Math.round(center + half), h: snap(h - drag.dh) }, false);
    } else if (drag.type === 'treat') {
      editorModel.updateTreat(drag.index, { x: snap(x - drag.dx), h: snap(h - drag.dh) }, false);
    } else {
      const w = editorModel.climb.walls[drag.index];
      const bottom = snap(h - drag.dh);
      editorModel.updateWall(drag.index, { faceX: snap(x - drag.dx), bottomH: bottom, topH: bottom + (w.topH - w.bottomH) }, false);
    }
  }

  private onUp(): void {
    const drag = this.drag;
    this.drag = undefined;
    if (drag?.type === 'pan') editorModel.rememberView(editorModel.viewH, editorModel.zoom);
    else if (drag?.moved) {
      if (drag.type === 'platform') editorModel.settle(drag.index);
      editorModel.recheck();
      editorModel.changed();
    }
  }

  private onWheel(pointer: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number): void {
    const event = pointer.event as WheelEvent;
    if (event.ctrlKey || event.metaKey) {
      editorModel.zoom = Math.min(1.5, Math.max(0.06, editorModel.zoom * (1 - dy * 0.0015)));
      event.preventDefault();
    } else {
      editorModel.viewH -= (dy / editorModel.zoom) * 0.8;
    }
    editorModel.rememberView(editorModel.viewH, editorModel.zoom);
    this.dirty = true;
  }

  private onKey(event: KeyboardEvent): void {
    // Typing in the menu or a properties modal isn't for the view.
    if ((event.target as HTMLElement | null)?.closest?.('.editor-card')) return;
    const sel = editorModel.selected;
    const step = event.shiftKey ? SNAP * 4 : SNAP;
    const screen = this.scale.height / editorModel.zoom;
    const nudge = (dx: number, dh: number) => {
      if (sel?.type === 'platform') {
        const pl = editorModel.climb.platforms[sel.index];
        editorModel.updatePlatform(sel.index, { left: pl.left + dx, right: pl.right + dx, h: pl.h + dh });
      } else if (sel?.type === 'wall') {
        const w = editorModel.climb.walls[sel.index];
        editorModel.updateWall(sel.index, { faceX: w.faceX + dx, bottomH: w.bottomH + dh, topH: w.topH + dh });
      } else if (sel?.type === 'treat') {
        const t = editorModel.climb.treats![sel.index];
        editorModel.updateTreat(sel.index, { x: t.x + dx, h: t.h + dh });
      }
    };
    switch (event.key) {
      case 'Escape':
        if (editorModel.tool) editorModel.setTool(null);
        return;
      case 'Delete':
      case 'Backspace':
        if (sel?.type === 'platform') editorModel.removePlatform(sel.index);
        else if (sel?.type === 'wall') editorModel.removeWall(sel.index);
        else if (sel?.type === 'treat' && editorModel.isTreatEditable(sel.index)) editorModel.removeTreat(sel.index);
        return;
      case 'ArrowLeft': return nudge(-step, 0);
      case 'ArrowRight': return nudge(step, 0);
      case 'ArrowUp': return nudge(0, step);
      case 'ArrowDown': return nudge(0, -step);
      case 'PageUp': editorModel.viewH += screen * 0.8; break;
      case 'PageDown': editorModel.viewH -= screen * 0.8; break;
      case 'Home': editorModel.viewH = 400; break;
      case 'End': editorModel.viewH = editorModel.climb.platforms.at(-1)?.h ?? 0; break;
      case '+': case '=': editorModel.zoom = Math.min(1.5, editorModel.zoom * 1.25); break;
      case '-': editorModel.zoom = Math.max(0.06, editorModel.zoom / 1.25); break;
      default: return;
    }
    editorModel.rememberView(editorModel.viewH, editorModel.zoom);
    this.dirty = true;
  }

  goTo(n: number): void {
    const pl = editorModel.climb.platforms[n - 1];
    if (!pl) return;
    editorModel.viewH = pl.h;
    editorModel.rememberView(pl.h, editorModel.zoom);
    editorModel.select({ type: 'platform', index: n - 1 });
  }

  playFrom(n: number): void {
    document.body.classList.add('editor-playing');
    editorModel.setTool(null);
    this.scene.start(SCENE_KEYS.climb, { climb: structuredClone(editorModel.climb), startAt: n, playtest: true, attach: attachPlayEditor, cheats: loadCheats() });
  }
}
