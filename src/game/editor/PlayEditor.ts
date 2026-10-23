import Phaser from 'phaser';
import { WORLD_WIDTH } from '../levels/climb';
import { wallCoreWidth } from '../platforms/WallBounceSurface';
import type { ClimbScene } from '../scenes/ClimbScene';
import { editorModel, TOOLS } from './editorModel';

// The World Generator's play editor (dev only; owner, 2026-10-22). While test-playing,
// press E (or Edit) to freeze the run and rearrange the climb where you are: drag
// platforms and trunks in manual ranges, add any type from the toolbox, delete the
// selection, and pan the view. Every edit goes into the World Generator's draft (so
// Esc back to the editor keeps it) and the level is rebuilt in place. E again (or
// Resume) carries on playing from where the pet stands.

const CSS = `
#play-editor { position: fixed; top: 52px; right: 8px; z-index: 20; max-width: 300px; font: 13px/1.35 system-ui, sans-serif; color: #e8f1ea; background: rgba(28, 43, 34, 0.92); border-radius: 10px; padding: 8px 10px; }
#play-editor .row { display: flex; gap: 5px; flex-wrap: wrap; align-items: center; margin: 4px 0; }
#play-editor button { font: inherit; background: #2f4a3b; color: #fff; border: 0; border-radius: 6px; padding: 4px 8px; cursor: pointer; }
#play-editor button.primary { background: #3f7a5a; }
#play-editor button.armed { background: #f6c945; color: #24382c; }
#play-editor button.danger { background: #8a3b3b; }
#play-editor button:disabled { opacity: .45; cursor: default; }
#play-editor .muted { color: #9fb6a8; }
#play-editor .warning { color: #ffc46b; }
#play-editor .error { color: #ff8f8f; }
`;

const SNAP = 5;
const PLATFORM_HIT_ABOVE = 24; // px above a platform's surface that still selects it
const PLATFORM_HIT_BELOW = 30;

type Drag =
  | { type: 'pan'; startY: number; startScroll: number }
  | { type: 'platform'; index: number; dx: number; dy: number; x: number; h: number; moved: boolean }
  | { type: 'wall'; index: number; dx: number; dy: number; x: number; bottom: number; moved: boolean };

export function attachPlayEditor(scene: ClimbScene): void {
  new PlayEditor(scene);
}

class PlayEditor {
  private readonly bar: HTMLDivElement;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly unsubscribe: () => void;
  private drag?: Drag;

  constructor(private readonly scene: ClimbScene) {
    if (!document.getElementById('play-editor-style')) {
      const style = document.createElement('style');
      style.id = 'play-editor-style';
      style.textContent = CSS;
      document.head.append(style);
    }
    document.getElementById('play-editor')?.remove();
    this.bar = document.createElement('div');
    this.bar.id = 'play-editor';
    document.body.append(this.bar);
    this.g = scene.add.graphics().setDepth(7);

    scene.input.on(Phaser.Input.Events.POINTER_DOWN, this.onDown, this);
    scene.input.on(Phaser.Input.Events.POINTER_MOVE, this.onMove, this);
    scene.input.on(Phaser.Input.Events.POINTER_UP, this.onUp, this);
    scene.input.on(Phaser.Input.Events.POINTER_WHEEL, this.onWheel, this);
    scene.input.keyboard?.on('keydown-E', this.toggle, this);
    scene.input.keyboard?.on('keydown-DELETE', this.removeSelected, this);
    scene.input.keyboard?.on('keydown-BACKSPACE', this.removeSelected, this);
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.draw, this);
    this.unsubscribe = editorModel.subscribe(() => this.render());
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
    this.render();
  }

  private destroy(): void {
    this.unsubscribe();
    this.bar.remove();
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.draw, this);
  }

  // ---- toolbar ----

  private render(): void {
    const editing = this.scene.isEditing;
    const button = (text: string, onClick: () => void, className = '', title = '') => {
      const b = document.createElement('button');
      b.textContent = text;
      b.className = className;
      b.title = title;
      b.addEventListener('click', onClick);
      return b;
    };
    const row = (...children: (Node | string)[]) => {
      const r = document.createElement('div');
      r.className = 'row';
      r.append(...children);
      return r;
    };
    const line = (text: string, className = 'muted') => {
      const d = document.createElement('div');
      d.className = className;
      d.textContent = text;
      return d;
    };
    if (!editing) {
      this.bar.replaceChildren(row(button('✎ Edit (E)', () => this.toggle(), 'primary', 'Freeze the run and rearrange the climb here')), line('Esc: back to the World Generator'));
      return;
    }
    const tools = row(
      ...TOOLS.map((t) => {
        const armed = editorModel.tool === t.kind;
        return button(t.label, () => editorModel.setTool(armed ? null : t.kind), armed ? 'armed' : '', t.title);
      }),
    );
    const sel = editorModel.selected;
    const remove = button('Delete', () => this.removeSelected(), 'danger');
    remove.disabled = !sel || (sel.type === 'platform' && !editorModel.isEditable(sel.index));
    const errors = editorModel.issues.filter((i) => i.severity === 'error').length;
    const warnings = editorModel.issues.length - errors;
    const children: Node[] = [
      line('Editing: the run is paused', ''),
      tools,
      row(remove, button('▶ Resume (E)', () => this.toggle(), 'primary')),
      line(editorModel.tool ? 'Click inside a manual range to place it; click the type again to stop.' : 'Drag platforms in manual ranges; drag empty space or scroll to move the view.'),
      line(this.selectionText()),
      line(`${errors} errors · ${warnings} warnings`, errors ? 'error' : 'muted'),
    ];
    if (editorModel.notice) children.push(line(editorModel.notice, 'warning'));
    this.bar.replaceChildren(...children);
  }

  private selectionText(): string {
    const sel = editorModel.selected;
    if (!sel) return 'Nothing selected.';
    if (sel.type === 'wall') return `Trunk ${sel.index + 1} selected.`;
    if (sel.type === 'treat') return 'Treat selected (move it in the World Generator).';
    const p = editorModel.climb.platforms[sel.index];
    if (!p) return 'Nothing selected.';
    const kind = p.kind === 'mover' ? `mover ${p.mover?.axis === 'y' ? '↕' : '↔'}` : p.kind;
    const mode = editorModel.isEditable(sel.index) ? 'manual' : 'auto: regenerate to change';
    return `#${sel.index + 1} ${kind}${p.mushroom ? ' + mushroom' : ''}${p.store ? ' + store' : ''} (${mode})`;
  }

  // ---- editing ----

  private toggle(): void {
    if (this.scene.isEditing) {
      editorModel.setTool(null);
      this.drag = undefined;
      this.scene.setEditing(false);
    } else {
      this.scene.setEditing(true);
      // Rebuild so every platform (movers included) sits at its edited position.
      this.reload();
    }
    this.render();
  }

  private reload(): void {
    this.scene.reloadClimb(structuredClone(editorModel.climb));
  }

  private removeSelected(): void {
    if (!this.scene.isEditing) return;
    const sel = editorModel.selected;
    if (sel?.type === 'platform') editorModel.removePlatform(sel.index);
    else if (sel?.type === 'wall') editorModel.removeWall(sel.index);
    else if (sel?.type === 'treat' && editorModel.isTreatEditable(sel.index)) editorModel.removeTreat(sel.index);
    else return;
    this.reload();
  }

  private worldAt(pointer: Phaser.Input.Pointer): { x: number; y: number; h: number } {
    const p = this.scene.cameras.main.getWorldPoint(pointer.x, pointer.y);
    return { x: p.x, y: p.y, h: this.scene.baseY - p.y };
  }

  private hit(x: number, h: number): { type: 'platform' | 'wall'; index: number } | null {
    const { climb } = editorModel;
    for (let i = climb.platforms.length - 1; i >= 0; i--) {
      const p = climb.platforms[i];
      const above = PLATFORM_HIT_ABOVE + (p.mushroom ? (p.right - p.left) * 0.5 : 0);
      if (x >= p.left - 8 && x <= p.right + 8 && h <= p.h + above && h >= p.h - PLATFORM_HIT_BELOW) return { type: 'platform', index: i };
    }
    for (let i = climb.walls.length - 1; i >= 0; i--) {
      const w = climb.walls[i];
      const core = wallCoreWidth(w.topH - w.bottomH);
      const left = w.faceDir === 1 ? w.faceX - core : w.faceX;
      if (x >= left && x <= left + core && h >= w.bottomH && h <= w.topH) return { type: 'wall', index: i };
    }
    return null;
  }

  private onDown(pointer: Phaser.Input.Pointer): void {
    if (!this.scene.isEditing) return;
    const { x, h } = this.worldAt(pointer);
    const target = this.hit(x, h);
    if (!target && editorModel.tool) {
      if (editorModel.addAt(editorModel.tool, x, h) === null) this.reload();
      return;
    }
    if (!target) {
      this.drag = { type: 'pan', startY: pointer.y, startScroll: this.scene.cameras.main.scrollY };
      return;
    }
    editorModel.select(target);
    if (target.type === 'platform') {
      const p = editorModel.climb.platforms[target.index];
      if (editorModel.isEditable(target.index)) {
        this.drag = { type: 'platform', index: target.index, dx: x - (p.left + p.right) / 2, dy: h - p.h, x: (p.left + p.right) / 2, h: p.h, moved: false };
      }
    } else {
      const w = editorModel.climb.walls[target.index];
      this.drag = { type: 'wall', index: target.index, dx: x - w.faceX, dy: h - w.bottomH, x: w.faceX, bottom: w.bottomH, moved: false };
    }
  }

  private onMove(pointer: Phaser.Input.Pointer): void {
    const drag = this.drag;
    if (!drag || !pointer.isDown || !this.scene.isEditing) return;
    if (drag.type === 'pan') {
      this.scene.cameras.main.scrollY = drag.startScroll - (pointer.y - drag.startY);
      return;
    }
    const { x, h } = this.worldAt(pointer);
    const snap = (v: number) => Math.round(v / SNAP) * SNAP;
    drag.moved = true;
    if (drag.type === 'platform') {
      drag.x = snap(x - drag.dx);
      drag.h = snap(h - drag.dy);
    } else {
      drag.x = snap(x - drag.dx);
      drag.bottom = snap(h - drag.dy);
    }
  }

  private onUp(): void {
    const drag = this.drag;
    this.drag = undefined;
    if (!drag || drag.type === 'pan' || !drag.moved || !this.scene.isEditing) return;
    if (drag.type === 'platform') {
      const p = editorModel.climb.platforms[drag.index];
      const half = (p.right - p.left) / 2;
      const center = Math.min(WORLD_WIDTH - half, Math.max(half, drag.x));
      editorModel.updatePlatform(drag.index, { left: Math.round(center - half), right: Math.round(center + half), h: drag.h });
    } else {
      const w = editorModel.climb.walls[drag.index];
      editorModel.updateWall(drag.index, { faceX: drag.x, bottomH: drag.bottom, topH: drag.bottom + (w.topH - w.bottomH) });
    }
    this.reload();
  }

  private onWheel(_pointer: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number): void {
    if (!this.scene.isEditing) return;
    this.scene.cameras.main.scrollY += dy;
  }

  // The selection, and where a dragged platform or trunk will land.
  private draw(): void {
    const g = this.g;
    g.clear();
    if (!this.scene.isEditing) return;
    const baseY = this.scene.baseY;
    const sel = editorModel.selected;
    if (sel?.type === 'platform') {
      const p = editorModel.climb.platforms[sel.index];
      if (p) g.lineStyle(4, 0xffffff, 1).strokeRect(p.left - 6, baseY - p.h - 6, p.right - p.left + 12, 28);
    } else if (sel?.type === 'wall') {
      const w = editorModel.climb.walls[sel.index];
      if (w) {
        const core = wallCoreWidth(w.topH - w.bottomH);
        const left = w.faceDir === 1 ? w.faceX - core : w.faceX;
        g.lineStyle(4, 0xffffff, 1).strokeRect(left, baseY - w.topH, core, w.topH - w.bottomH);
      }
    }
    const drag = this.drag;
    if (drag?.type === 'platform' && drag.moved) {
      const p = editorModel.climb.platforms[drag.index];
      const w = p.right - p.left;
      g.fillStyle(0xf6c945, 0.55).fillRect(drag.x - w / 2, baseY - drag.h, w, 18);
      g.lineStyle(3, 0xf6c945, 1).strokeRect(drag.x - w / 2, baseY - drag.h, w, 18);
    } else if (drag?.type === 'wall' && drag.moved) {
      const w = editorModel.climb.walls[drag.index];
      const core = wallCoreWidth(w.topH - w.bottomH);
      const left = w.faceDir === 1 ? drag.x - core : drag.x;
      const height = w.topH - w.bottomH;
      g.lineStyle(3, 0xf6c945, 1).strokeRect(left, baseY - drag.bottom - height, core, height);
    }
  }
}
