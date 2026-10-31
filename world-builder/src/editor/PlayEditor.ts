import Phaser from 'phaser';
import { WORLD_WIDTH } from '../../../shared/src/levels/climb';
import { wallCoreWidth, wallShape } from '../../../game/src/platforms/WallBounceSurface';
import { anchorWallAt, freeWallAt, reanchorWall, wallCentre } from '../../../shared/src/levels/wallAnchor';
import type { ClimbWall } from '../../../shared/src/levels/climb';
import type { ClimbScene } from '../../../game/src/scenes/ClimbScene';
import { ensureHudFont, hudText } from '../../../game/src/ui/hudFont';
import { TREATS } from '../../../game/src/config/abilityConfig';
import { placementRules, reachParamsFromConfig } from '../../../game/src/levels/reachConfig';
import { mushroomHeight, mushroomWidth } from '../../../shared/src/levels/reach';
import { anywhereAt, dangerBox, dangerSpot, isPusher, type ClimbDanger, type DangerKind, type DangerSide, type PlatformDangerKind, type PusherDanger } from '../../../shared/src/levels/dangers';
import { EditorPanel } from './EditorPanel';
import { runBusy, showToast } from './editorDom';
import { JumpLog } from './JumpLog';
import { bounceAt, BOUNCE_WIDTH, DANGER_NAMES, DANGER_TOOLS, FALL_LINE_NAMES, FALL_TOOLS, WALL_BURY, editorModel, editorWorld, TOOLS, TYPE_NAMES, typeNameOf, type GenerateSetup, type TypeName } from './editorModel';
import { PropertiesModal } from './PropertiesModal';
import { RangeModal } from './RangeModal';
import { loadCheats } from './testCheats';
import { BUILDER_SCENE } from './builderKeys';
import { WorldEditor } from './WorldEditor';

// The World Generator's play editor (dev only; owner, 2026-10-22, revised 2026-10-24: a
// live edit, "I am like god here"). While test-playing, the toolbox is always shown:
// drag platforms and wallbounces in manual ranges (or their ends, to resize them), add
// any type from the toolbox, delete the selection, double-click for the properties
// modal, or put the pet on a platform (Jump here). There is no pausing: an edit freezes
// the run only for the instant the level is rebuilt. Scrolling (wheel) or dragging empty
// space looks around while the run carries on (the pet can't fall out meanwhile, and the
// platforms are built as the view goes up); Back to pet follows it again. EDITOR (or
// Esc) opens the World Generator's menu over the live preview. Every edit goes into the
// World Generator's draft and the level is rebuilt in place. The toolbox folds away to
// one button (remembered). Since 2026-10-26 the live editor is the World Builder's only
// view (owner: the schematic view went): ☰ MENU at the top of the toolbox opens the
// menu; the toolbox has side anchors, free text and the dangers too.

// In the run menu's look (owner, 2026-10-24), like the World Generator's panel.
const CSS = `
#play-editor { position: fixed; top: 52px; right: 8px; z-index: 20; max-width: 310px; font: 13px/1.35 "Arial Rounded MT Bold", "Nunito", "Trebuchet MS", "Segoe UI", system-ui, sans-serif; color: #3f2a1a;
  background: rgba(255, 246, 230, 0.96); border: 4px solid #3f7a5a; border-radius: 18px; padding: 8px 10px; box-shadow: 0 4px 0 rgba(63, 42, 26, .2); }
#play-editor .row { display: flex; gap: 5px; flex-wrap: wrap; align-items: center; margin: 4px 0; }
#play-editor button { font: inherit; font-weight: 700; background: #3f7a5a; color: #fff; border: 0; border-radius: 14px; padding: 5px 10px; cursor: pointer;
  box-shadow: 0 2px 0 rgba(63, 42, 26, .25); }
#play-editor button.primary { background: #3f7a5a; }
#play-editor button.secondary { background: #7a6a55; }
#play-editor button.armed { background: #f6c945; color: #3f2a1a; }
#play-editor button.danger { background: #b5503f; }
#play-editor button.menu { background: #f6c945; color: #3f2a1a; font-size: 15px; padding: 7px 16px; border: 3px solid #3f7a5a; }
#play-editor button:disabled { opacity: .45; cursor: default; }
#play-editor .muted { color: #7a6a55; }
#play-editor .warning { color: #a85d00; }
#play-editor .error { color: #c0392b; }
#play-editor .replace { background: #f3e6cf; border: 2px solid #d9c3a0; border-radius: 12px; padding: 4px 6px; }
`;

const SNAP = 5;
const OPEN_KEY = 'one-more-step:play-editor-open';
const LOG_KEY = 'one-more-step:play-editor-jump-log';
// The playable area's edges (owner, 2026-10-27: "I need to see the left and right edge"):
// a line on each and a shade over what lies outside, where nothing can be placed.
const EDGE = { line: 0xff6b5a, lineWidth: 4, shade: 0x1d3a2b, shadeAlpha: 0.35 };
// Shift + click measures between two platforms (owner, 2026-10-27).
const MEASURE = { color: 0xf6c945 };
// The floor readout while scrolling: shown this long after the last scroll, then fading.
const FLOORS_READOUT = { size: 64, holdMs: 900, fadeMs: 500 };
const PLATFORM_HIT_ABOVE = 24; // px above a platform's surface that still selects it
const PLATFORM_HIT_BELOW = 30;
const EDGE_GRAB = 16; // px around a selected platform's end (or a wallbounce's) that grabs it for resizing
const MIN_WIDTH = 60;
const MIN_WALL_HEIGHT = 150;
const DOUBLE_CLICK_MS = 350;
const TREAT_HIT = TREATS.size / 2 + 6; // px from a treat's centre that selects it
const PAN_START = 8; // screen px a press on empty space must move before it looks around
const BOUNCE_DROP = 40; // px above or below a platform's top that still drops a bounce on it
// The falling lines (owner, 2026-10-30): drawn across the whole width, dashed, with a label at
// the left; a click this close to one (px up or down) picks it.
const FALL_LINE = { start: 0xff6b5a, stop: 0x6fcf73, width: 5, dash: 28, gap: 14, hit: 14, labelSize: 22 };
// The Replace button's names for the platform types (as the toolbox names them).
const REPLACE_LABELS: Record<TypeName, string> = { standard: 'Standard', mover: 'Mover', temporary: 'Temporary', store: 'Store', 'side anchor': 'Side anchor' };

// A field being typed in (the world editor, the properties): the game's keys leave it alone.
function typingIn(target: EventTarget | null): boolean {
  const node = target as HTMLElement | null;
  return !!node && (node.tagName === 'INPUT' || node.tagName === 'TEXTAREA' || node.tagName === 'SELECT' || node.isContentEditable);
}

function loadOpen(key = OPEN_KEY): boolean {
  try {
    return localStorage.getItem(key) !== '0';
  } catch {
    return true;
  }
}

function saveOpen(key: string, on: boolean): void {
  try {
    localStorage.setItem(key, on ? '1' : '0');
  } catch {
    // Blocked storage: the choice lasts this page.
  }
}

// How far apart two platforms are (their walkable tops as saved: a mover's at the start
// of its path): the sideways gap between their nearest ends (negative: they overlap by
// that much), the rise from the first's top to the second's, and the straight line from
// top centre to top centre.
export function platformDistance(a: { left: number; right: number; h: number }, b: { left: number; right: number; h: number }): { gap: number; rise: number; centres: number } {
  const gap = Math.max(b.left - a.right, a.left - b.right);
  const rise = b.h - a.h;
  const centres = Math.hypot((b.left + b.right) / 2 - (a.left + a.right) / 2, rise);
  return { gap: Math.round(gap), rise: Math.round(rise), centres: Math.round(centres) };
}

// What Shift + click measures: a platform, or a wallbounce (by its bottom; owner,
// 2026-10-28: "for wallbounce type it measures horizontal and vertical gap from the bottom").
type Measured = { type: 'platform' | 'wall'; index: number };
const measuredName = (m: Measured) => (m.type === 'platform' ? `#${m.index + 1}` : `Wallbounce ${m.index + 1} (bottom)`);
const measuredExists = (m: Measured) => (m.type === 'platform' ? m.index < editorModel.climb.platforms.length : m.index < editorModel.climb.walls.length);
const sameItem = (a: Measured | null | undefined, b: Measured | null | undefined) => !!a && !!b && a.type === b.type && a.index === b.index;

type Drag =
  | { type: 'pan'; startY: number; startScroll: number; looking: boolean }
  | { type: 'bounce'; index: number; dx: number; dy: number; x: number; h: number; moved: boolean }
  | { type: 'bounceResize'; index: number; width: number; moved: boolean }
  | { type: 'danger'; index: number; dx: number; dy: number; x: number; h: number; moved: boolean }
  | { type: 'fallLine'; index: number; dy: number; h: number; moved: boolean }
  | { type: 'platform'; index: number; dx: number; dy: number; x: number; h: number; moved: boolean }
  | { type: 'resize'; index: number; side: -1 | 1; left: number; right: number; moved: boolean }
  | { type: 'wall'; index: number; dx: number; dy: number; x: number; bottom: number; moved: boolean }
  | { type: 'wallResize'; index: number; end: 'top' | 'bottom'; bottom: number; top: number; moved: boolean }
  | { type: 'text'; index: number; dx: number; dy: number; x: number; h: number; moved: boolean }
  | { type: 'treat'; index: number; dx: number; dy: number; x: number; h: number; moved: boolean };

export function attachPlayEditor(scene: ClimbScene): void {
  new PlayEditor(scene);
}

class PlayEditor {
  private readonly bar: HTMLDivElement;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly unsubscribe: () => void;
  private readonly props: PropertiesModal;
  private readonly panel: EditorPanel;
  private readonly range = new RangeModal();
  private readonly worldEditor: WorldEditor;
  private drag?: Drag;
  // The run is frozen only for a drag in progress (its rebuild comes on release).
  private frozenForDrag = false;
  private lastPress = { at: -Infinity, key: '' };
  private backButton?: HTMLButtonElement;
  private shownFloor = -1;
  // The toolbox shown (or folded to its toggle).
  private open = loadOpen();
  // "FLOORS 120-128" while scrolling (the floors in view), and when it last changed.
  private readonly floorsText: Phaser.GameObjects.BitmapText;
  private floorsAt = -Infinity;
  // The climb the level was built from: a Generate (or another climb) rebuilds it.
  private built = { climb: editorModel.climb, platforms: editorModel.climb.platforms, walls: editorModel.climb.walls };
  // The Replace row is open for the selected platform (owner, 2026-10-27).
  private replacing = false;
  // Shift + click: a second platform (or wallbounce, owner 2026-10-28) measured against the
  // selected one (owner, 2026-10-27).
  private second: Measured | null = null;
  private measureLabels: Phaser.GameObjects.Text[] = [];
  // The falling lines' labels (FALLING START / FALLING STOP), reused.
  private fallLabels: Phaser.GameObjects.Text[] = [];
  // The toolbox's measurement line, kept so a drag updates it live (owner, 2026-10-28).
  private measureLine: HTMLElement | null = null;
  // The jump log (owner, 2026-10-27), shown or hidden (remembered).
  private readonly jumpLog: JumpLog;
  private readonly reach = reachParamsFromConfig();
  private logOpen = loadOpen(LOG_KEY);
  // A Generate is about to restart the test-play (the old level isn't rebuilt first).
  private restarting = false;
  // Typing in a field: the game's keyboard is off, so letters (A, W, S, D, X…) reach the
  // field instead of moving the pet or being swallowed by the game's key capture.
  // Checked on focus changes and every frame (a field hidden with its modal may not blur).
  // Also while an editor card is open (owner, 2026-10-28: the world editor "cannot scroll
  // back down"): the game's keys (Space, Up) would take the keys that scroll the card.
  private readonly syncKeyboard = () => {
    const keyboard = this.scene.input.keyboard;
    const typing = typingIn(document.activeElement) || !!document.querySelector('.editor-card.modal.open');
    if (!keyboard || keyboard.manager.enabled !== typing) return;
    keyboard.manager.enabled = !typing;
    keyboard.resetKeys();
  };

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
    this.worldEditor = new WorldEditor();
    this.props = new PropertiesModal({
      edited: () => this.live(() => this.reload()),
      jumpHere: (n) => this.jumpTo(n),
      closed: () => this.render(),
    });
    // The World Generator's menu, over the live preview (EDITOR or Esc).
    this.panel = new EditorPanel(
      {
        goTo: (n) => this.lookAt(n),
        playFrom: (n) => this.scene.scene.restart({ ...this.scene.playData, climb: structuredClone(editorModel.climb), startAt: n, cheats: loadCheats() }),
        toWorlds: () => this.scene.scene.start(BUILDER_SCENE),
        editWorld: () => {
          this.panel.close();
          this.worldEditor.open(editorWorld().id);
        },
        cheatsChanged: () => this.scene.setCheats(loadCheats()),
        // A new pet: the test-play starts again with it, from the floor the pet stands on.
        petChanged: () => this.scene.scene.restart({ ...this.scene.playData, climb: structuredClone(editorModel.climb), startAt: this.scene.standingFloor, cheats: loadCheats() }),
        generate: (setup) => this.generate(setup),
      },
    );
    scene.openEditor = () => (this.panel.isOpen ? this.panel.close() : this.panel.open());
    ensureHudFont(scene);
    this.floorsText = hudText(scene, '', FLOORS_READOUT.size, '#fff6e6').setOrigin(0.5).setScrollFactor(0).setDepth(160).setAlpha(0);

    scene.input.on(Phaser.Input.Events.POINTER_DOWN, this.onDown, this);
    scene.input.on(Phaser.Input.Events.POINTER_MOVE, this.onMove, this);
    scene.input.on(Phaser.Input.Events.POINTER_UP, this.onUp, this);
    scene.input.on(Phaser.Input.Events.POINTER_WHEEL, this.onWheel, this);
    scene.input.keyboard?.on('keydown-DELETE', this.removeSelected, this);
    scene.input.keyboard?.on('keydown-BACKSPACE', this.removeSelected, this);
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.draw, this);
    this.unsubscribe = editorModel.subscribe(() => this.onModel());
    this.jumpLog = new JumpLog(scene);
    this.jumpLog.setVisible(this.logOpen);
    // Shift picks the second platform here, so it isn't the skill key (X still is).
    scene.setShiftIsSkill(false);
    document.addEventListener('focusin', this.syncKeyboard);
    document.addEventListener('focusout', this.syncKeyboard);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
    this.render();
  }

  private destroy(): void {
    this.unsubscribe();
    document.removeEventListener('focusin', this.syncKeyboard);
    document.removeEventListener('focusout', this.syncKeyboard);
    if (this.scene.input.keyboard) this.scene.input.keyboard.manager.enabled = true;
    this.jumpLog.destroy();
    this.props.destroy();
    this.panel.destroy();
    this.range.destroy();
    this.worldEditor.destroy();
    this.bar.remove();
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.draw, this);
  }

  // The World Generator's model changed: a new climb (Generate, another saved climb)
  // rebuilds the level; another world starts the test-play again.
  private onModel(): void {
    // A Generate restarts the test-play on the new climb itself.
    if (this.restarting) return;
    this.render();
    // The menu shows the climb as it is now (its seed, size, Play from the selection).
    if (this.panel.isOpen) this.panel.render();
    const { climb } = editorModel;
    if (climb === this.built.climb && climb.platforms === this.built.platforms && climb.walls === this.built.walls) return;
    this.built = { climb, platforms: climb.platforms, walls: climb.walls };
    if (climb.world !== this.scene.playData.climb?.world) {
      this.scene.scene.restart({ ...this.scene.playData, climb: structuredClone(climb), startAt: 0, cheats: loadCheats() });
      return;
    }
    this.live(() => this.reload());
  }

  // ---- toolbar ----

  private render(): void {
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
    const toggle = button(this.open ? '▾ Hide tools' : '▸ Show tools', () => this.toggleOpen(), 'secondary', 'Show or hide the toolbox');
    // The menu (owner, 2026-10-26: a clearer button than the old EDITOR one).
    const menu = button('☰ MENU', () => this.scene.openEditor(), 'menu', 'The World Generator menu: climb, Generate, save, pet, helpers (Esc)');
    // The test-play from its start again (owner, 2026-10-27: it was a DEV button over the preview).
    const restart = button('↺ Restart', () => this.scene.restartTestPlay(), 'secondary', 'Start the test-play again from where it began (R)');
    this.shownFloor = this.scene.standingFloor;
    this.backButton = button(`⤓ Back to pet #${this.shownFloor}`, () => this.backToPet(), '', 'The view follows the pet again');
    if (!this.open) {
      // Folded: still the way back to the pet while looking around.
      this.bar.replaceChildren(row(menu, restart, toggle, ...(this.scene.isLooking ? [this.backButton] : [])));
      return;
    }
    const tools = row(
      ...TOOLS.map((t) => {
        const armed = editorModel.tool === t.kind;
        const b = button(t.label, () => editorModel.setTool(armed ? null : t.kind), armed ? 'armed' : '', t.title);
        // Falling stop only once a Falling start is placed (owner, 2026-10-30).
        if (t.kind === 'fallStop' && !editorModel.hasFallStart) b.disabled = true;
        return b;
      }),
      button('⇅ Range generate', () => this.range.open(), 'secondary', 'Generate a range of floors afresh (past the end, the climb grows)'),
      button('📏 Jump log', () => this.toggleLog(), this.logOpen ? 'armed' : 'secondary', 'Show or hide the log of each jump: from which floor, how high and how far across'),
    );
    const sel = editorModel.selected;
    const remove = button('Delete', () => this.removeSelected(), 'danger');
    remove.disabled = !sel || (sel.type === 'platform' && !editorModel.isEditable(sel.index));
    const jump = button('⤒ Jump here', () => sel?.type === 'platform' && this.jumpTo(sel.index + 1), '', 'Put the pet on the selected platform');
    jump.disabled = sel?.type !== 'platform';
    // Replace (owner, 2026-10-27): another type where the selected platform stands.
    const platform = sel?.type === 'platform' ? editorModel.climb.platforms[sel.index] : undefined;
    if (!platform) this.replacing = false;
    const replace = button('⇄ Replace', () => {
      this.replacing = !this.replacing;
      this.render();
    }, this.replacing ? 'armed' : '', 'Make the selected platform another type, keeping its place and floor');
    replace.disabled = !platform;
    const children: Node[] = [
      row(menu, restart, toggle),
      line('Live: drag platforms (or their ends), treats and texts, scroll to look around, double-click for properties.', ''),
      tools,
      row(remove, replace, jump, this.backButton),
      line(
        editorModel.tool === 'mushroom'
          ? 'Click a platform (standard or mover) to put the bounce on; click Bounce again to stop.'
          : editorModel.tool === 'fallStart' || editorModel.tool === 'fallStop'
            ? 'Click the height where the line goes (across the whole width); click the type again to stop.'
            : editorModel.tool && editorModel.tool in DANGER_TOOLS
              ? editorModel.tool === 'pusher'
                ? 'Click anywhere: the pusher goes in the nearer wall at that height.'
                : 'Click a platform: near its left or right end puts the danger beside that end, the middle above it.'
              : editorModel.tool
                ? 'Click where it goes; click the type again to stop.'
                : 'Pick a type, then click where it goes.',
      ),
      line(this.selectionText()),
      (this.measureLine = line(this.measureText(), this.second ? 'warning' : 'muted')),
      ...(this.pair() ? [line('Hold Ctrl (⌘ on a Mac) and drag either one or its ends: both stay selected and the numbers follow.')] : []),
    ];
    if (platform && sel?.type === 'platform' && this.replacing) {
      const current = typeNameOf(platform);
      const choices = row(
        line('Replace with', ''),
        ...TYPE_NAMES.map((t) => {
          const b = button(REPLACE_LABELS[t], () => this.replaceWith(sel.index, t), t === current ? 'armed' : '', `Make #${sel.index + 1} a ${t} platform`);
          b.disabled = t === current;
          return b;
        }),
      );
      choices.classList.add('replace');
      children.splice(4, 0, choices);
    }
    if (editorModel.notice) children.push(line(editorModel.notice, 'warning'));
    // Nothing reaches the repo until Save to repo (owner, 2026-10-27).
    if (editorModel.unsaved) children.push(line('● Not saved to the repo yet: ☰ MENU › Save to repo.', 'warning'));
    this.bar.replaceChildren(...children);
  }

  // The measurement between the selected platform (or wallbounce) and the second one, or
  // how to make one.
  private measureText(): string {
    const pair = this.pair();
    if (!pair) return 'Shift + click a second platform or wallbounce to measure between them.';
    const [a, b] = pair;
    const d = platformDistance(this.liveRect(a), this.liveRect(b));
    const sideways = d.gap >= 0 ? `${d.gap} px apart sideways` : `overlapping ${-d.gap} px sideways`;
    return `${measuredName(a)} → ${measuredName(b)}: ${sideways}, ${d.rise >= 0 ? `${d.rise} px up` : `${-d.rise} px down`}, ${d.centres} px centre to centre.`;
  }

  // A measured platform as saved, or where the drag in progress puts it (the measurement
  // follows a drag live, owner 2026-10-28); a wallbounce as its solid trunk across and its
  // bottom (`h`), with its top for the outline.
  private liveRect(item: Measured): { left: number; right: number; h: number; top?: number } {
    const d = this.drag;
    if (item.type === 'wall') {
      const w = this.liveWall(item.index);
      const core = wallCoreWidth(w.topH - w.bottomH);
      const left = w.faceDir === 1 ? w.faceX - core : w.faceX;
      return { left, right: left + core, h: w.bottomH, top: w.topH };
    }
    const p = editorModel.climb.platforms[item.index];
    if (d?.type === 'platform' && d.index === item.index && d.moved) {
      const half = (p.right - p.left) / 2;
      return { left: d.x - half, right: d.x + half, h: d.h };
    }
    if (d?.type === 'resize' && d.index === item.index && d.moved) return { left: d.left, right: d.right, h: p.h };
    return p;
  }

  // A wallbounce as saved, or where the drag in progress puts it: on the side nearer its
  // face, buried by how far in the face is (a move), or its side and bury kept (a resize),
  // as the model will store it (owner, 2026-10-28).
  private liveWall(index: number): ClimbWall {
    const w = editorModel.climb.walls[index];
    const d = this.drag;
    const corePer = wallShape().corePerHeight;
    // (One set anywhere, owner 2026-10-31: free, its middle following the drag.)
    if (d?.type === 'wall' && d.index === index && d.moved && w.anywhere) return freeWallAt({ ...w, bottomH: d.bottom, topH: d.bottom + (w.topH - w.bottomH) }, this.dragWallCentre(w, d.x), corePer);
    if (d?.type === 'wall' && d.index === index && d.moved) return anchorWallAt({ ...w, bottomH: d.bottom, topH: d.bottom + (w.topH - w.bottomH) }, d.x, corePer, WALL_BURY);
    if (d?.type === 'wallResize' && d.index === index && d.moved && w.anywhere) return freeWallAt({ ...w, bottomH: d.bottom, topH: d.top }, wallCentre(w, corePer * (w.topH - w.bottomH)), corePer);
    if (d?.type === 'wallResize' && d.index === index && d.moved) return reanchorWall({ ...w, bottomH: d.bottom, topH: d.top }, w, corePer, WALL_BURY);
    return w;
  }

  // Where a dragged anywhere trunk's middle is, from its face's dragged place `faceX`.
  private dragWallCentre(w: ClimbWall, faceX: number): number {
    return wallCentre({ faceX, faceDir: w.faceDir }, wallShape().corePerHeight * (w.topH - w.bottomH));
  }

  // The two measured (the selected one first), when both still exist.
  private pair(): [Measured, Measured] | null {
    const sel = editorModel.selected;
    if (!this.second || (sel?.type !== 'platform' && sel?.type !== 'wall')) return null;
    const first: Measured = { type: sel.type, index: sel.index };
    if (sameItem(first, this.second) || !measuredExists(first) || !measuredExists(this.second)) return null;
    return [first, this.second];
  }

  private toggleLog(): void {
    this.logOpen = !this.logOpen;
    saveOpen(LOG_KEY, this.logOpen);
    this.jumpLog.setVisible(this.logOpen);
    this.render();
  }

  private selectionText(): string {
    const sel = editorModel.selected;
    if (!sel) return 'Nothing selected (click a platform, treat, text, wallbounce or falling line).';
    if (sel.type === 'fallLine') {
      const l = editorModel.climb.fallLines?.[sel.index];
      return l ? `${FALL_LINE_NAMES[l.kind]} line at height ${l.h} (drag it up or down; double-click for its properties).` : 'Nothing selected.';
    }
    if (sel.type === 'wall') return `Wallbounce ${sel.index + 1} selected${editorModel.climb.walls[sel.index]?.anywhere ? ', anywhere (drag it anywhere)' : ''}.`;
    if (sel.type === 'treat') return 'Treat selected.';
    if (sel.type === 'text') return `Text "${editorModel.climb.texts?.[sel.index]?.text ?? ''}" selected.`;
    if (sel.type === 'danger') {
      const d = editorModel.climb.dangers?.[sel.index];
      if (!d) return 'Nothing selected.';
      if (isPusher(d)) {
        const trigger = d.trigger.on === 'visible' ? `${d.trigger.seconds} s on screen` : d.trigger.on === 'passed' ? 'passed' : d.trigger.on === 'touched' ? 'a platform under its arm touched' : 'its base touched';
        return `${DANGER_NAMES[d.kind]} in the ${d.side} wall at height ${d.h}; triggered when ${trigger} (double-click to change; drag it up, down or to the other wall).`;
      }
      const trigger = d.trigger.on === 'visible' ? `${d.trigger.seconds} s on screen` : d.trigger.on === 'passed' ? 'passed' : d.trigger.on === 'touched' ? 'its platform touched' : 'touched while on its platform';
      return `${DANGER_NAMES[d.kind]} by #${d.platform}, ${d.side === 'anywhere' ? `anywhere (at ${d.x}, height ${d.h})` : d.side === 'above' ? 'above it' : `on its ${d.side}`}; triggered when ${trigger} (double-click to change; ${d.side === 'anywhere' ? 'drag it anywhere' : 'drag it to another platform or side'}).`;
    }
    if (sel.type === 'bounce') {
      const p = editorModel.climb.platforms[sel.index];
      if (!p?.mushroom) return 'Nothing selected.';
      const width = Math.round(mushroomWidth(this.reach, p, p.mushroom));
      return `Bounce on #${sel.index + 1}, ${Math.round(p.mushroom.at * 100)}% along it, ${width} px wide (drag it along or onto another platform; drag its sides to resize).`;
    }
    const p = editorModel.climb.platforms[sel.index];
    if (!p) return 'Nothing selected.';
    const type = typeNameOf(p);
    const kind = type === 'mover' ? `mover ${p.mover?.axis === 'y' ? '↕' : '↔'}${p.mushroom ? ' + bounce' : ''}` : type;
    return `#${sel.index + 1} ${kind}${p.behavior ? ` (${p.behavior})` : ''}`;
  }

  // ---- editing ----

  private toggleOpen(): void {
    this.open = !this.open;
    // Hiding the tools puts the armed type down (owner, 2026-10-27): a click on the
    // preview then never adds one unseen.
    if (!this.open && editorModel.tool) editorModel.setTool(null);
    try {
      localStorage.setItem(OPEN_KEY, this.open ? '1' : '0');
    } catch {
      // Blocked storage: the choice lasts this page.
    }
    this.render();
  }

  // Replace: the platform becomes another type where it stands (its height and number).
  private replaceWith(index: number, type: TypeName): void {
    this.replacing = false;
    this.live(() => {
      editorModel.replaceType(index, type);
      this.reload();
    });
  }

  // Generate from the menu (owner, 2026-10-27: it seemed not to update the platforms, and
  // there was no sign it had finished): a busy card while the climb is made, then the
  // test-play starts afresh on the new climb from the floor of the same number (a fresh
  // scene, so nothing of the old layout is left), and a prompt says it is done.
  private async generate(setup: GenerateSetup): Promise<void> {
    const total = setup.floors.reduce((a, b) => a + b, 0);
    this.restarting = true;
    try {
      await runBusy(`Generating ${total} floors…`, () => editorModel.generateClimb(setup, true));
    } catch (error) {
      this.restarting = false;
      showToast(`Generate failed: ${error instanceof Error ? error.message : String(error)}`, true, 6000);
      return;
    }
    this.panel.close();
    const { climb } = editorModel;
    const startAt = Math.min(this.scene.standingFloor, climb.platforms.length);
    showToast(`✓ Generated ${climb.platforms.length} floors for ${climb.name} (seed ${climb.seed}). The preview shows them; they reach the repo when you press Save to repo.`, false, 6000);
    this.scene.scene.restart({ ...this.scene.playData, climb: structuredClone(climb), startAt, cheats: loadCheats() });
  }

  // Back to pet: the view follows the pet again.
  private backToPet(): void {
    this.scene.setLooking(false);
    this.render();
  }

  // Jump here: the pet on platform n at once.
  private jumpTo(n: number): void {
    this.live(() => {
      if (!this.scene.teleportTo(n)) editorModel.notice = `#${n} isn't built yet.`;
    });
  }

  // From the menu's Go to # and its problem list: look at floor n.
  private lookAt(n: number): void {
    const p = editorModel.climb.platforms[n - 1];
    if (!p) return;
    this.scene.setLooking(true);
    editorModel.select({ type: 'platform', index: n - 1 });
    const cam = this.scene.cameras.main;
    cam.scrollY = this.scene.baseY - p.h - this.scene.scale.height * 0.55;
    this.showFloors();
  }

  // An edit: the run freezes just for it (the level is rebuilt), then carries on.
  private live(edit: () => void): void {
    const wasRunning = !this.scene.isEditing;
    if (wasRunning) this.scene.setEditing(true);
    edit();
    if (wasRunning) this.scene.setEditing(false);
    this.render();
  }

  private reload(): void {
    this.scene.reloadClimb(structuredClone(editorModel.climb));
  }

  private removeSelected(): void {
    // Backspace while typing in a modal edits the field, not the climb.
    if ((document.activeElement as HTMLElement | null)?.closest?.('.editor-card')) return;
    const sel = editorModel.selected;
    const canRemove = sel?.type === 'platform' ? editorModel.isEditable(sel.index) : sel?.type === 'bounce' || sel?.type === 'danger' || sel?.type === 'fallLine' || sel?.type === 'wall' || sel?.type === 'text' || (sel?.type === 'treat' && editorModel.isTreatEditable(sel.index));
    if (!sel || !canRemove) return;
    this.live(() => {
      if (sel.type === 'platform') editorModel.removePlatform(sel.index);
      else if (sel.type === 'bounce') editorModel.removeBounce(sel.index);
      else if (sel.type === 'danger') editorModel.removeDanger(sel.index);
      else if (sel.type === 'fallLine') editorModel.removeFallLine(sel.index);
      else if (sel.type === 'wall') editorModel.removeWall(sel.index);
      else if (sel.type === 'text') editorModel.removeText(sel.index);
      else editorModel.removeTreat(sel.index);
      this.reload();
    });
  }

  private worldAt(pointer: Phaser.Input.Pointer): { x: number; y: number; h: number } {
    const p = this.scene.cameras.main.getWorldPoint(pointer.x, pointer.y);
    return { x: p.x, y: p.y, h: this.scene.baseY - p.y };
  }

  // A text's box (its angle ignored: close enough to pick it).
  private textBox(i: number): { left: number; right: number; bottom: number; top: number } | null {
    const t = editorModel.climb.texts?.[i];
    if (!t) return null;
    const w = Math.max(40, t.text.length * t.size * 0.55);
    return { left: t.x - w / 2, right: t.x + w / 2, bottom: t.h - t.size * 0.6, top: t.h + t.size * 0.6 };
  }

  // A bounce's box in the view: its cap's width (half its host's), from the host's top to a
  // little over the cap (owner, 2026-10-28: picked on its own, before its platform).
  // `size`: the bounce's own size to draw (a dragged or resized one), else the platform's.
  private bounceBox(p: { left: number; right: number; h: number; mushroom?: { at: number; width?: number } }, at = p.mushroom?.at ?? 0.5, center?: number, size: { width?: number } | undefined = p.mushroom): { left: number; right: number; bottom: number; top: number } {
    const cap = mushroomWidth(this.reach, p, size);
    const x = center ?? p.left + at * (p.right - p.left);
    return { left: x - cap / 2, right: x + cap / 2, bottom: p.h + 6, top: p.h + mushroomHeight(this.reach, p, size) + cap * 0.2 };
  }

  // A side of the selected bounce under the pointer, for resizing it (owner, 2026-10-28).
  private bounceEdgeAt(x: number, h: number): number | null {
    const sel = editorModel.selected;
    if (sel?.type !== 'bounce') return null;
    const p = editorModel.climb.platforms[sel.index];
    if (!p?.mushroom) return null;
    const b = this.bounceBox(p);
    if (h < b.bottom - EDGE_GRAB || h > b.top + EDGE_GRAB) return null;
    return Math.abs(x - b.left) <= EDGE_GRAB || Math.abs(x - b.right) <= EDGE_GRAB ? sel.index : null;
  }

  // The platform (or the bounce on it) under the pointer.
  private platformUnder(x: number, h: number): number | null {
    const t = this.hit(x, h);
    return t?.type === 'platform' || t?.type === 'bounce' ? t.index : null;
  }

  // The platform a bounce dropped (or placed) at (x, h) goes on: the nearest top within reach.
  private bounceHostAt(x: number, h: number): number | null {
    let best: number | null = null;
    let bestDh = Infinity;
    editorModel.climb.platforms.forEach((p, i) => {
      const dh = Math.abs(h - p.h);
      if (x >= p.left && x <= p.right && dh <= BOUNCE_DROP && dh < bestDh) {
        best = i;
        bestDh = dh;
      }
    });
    return best;
  }

  // A danger's idle box (as the game places it), by its place in the list.
  private dangerBoxOf(d: ClimbDanger): { left: number; right: number; bottomH: number; topH: number } | null {
    return dangerBox(d, isPusher(d) ? undefined : editorModel.climb.platforms[d.platform - 1]);
  }

  // Where a pusher dragged to (x, h) would go: the nearer wall, at that height (snapped).
  private pusherAt(d: PusherDanger, x: number, h: number): PusherDanger {
    return { ...d, side: x < WORLD_WIDTH / 2 ? 'left' : 'right', h: Math.round(h / SNAP) * SNAP };
  }

  // A pusher's arm fully out (its own length, owner 2026-10-31), drawn faintly.
  private drawPusherReach(g: Phaser.GameObjects.Graphics, d: PusherDanger, baseY: number, color: number): void {
    const r = placementRules(editorWorld()).pushers;
    const left = d.side === 'left' ? 0 : WORLD_WIDTH - r.armLength;
    g.fillStyle(color, 0.18).fillRect(left, baseY - d.h - r.halfBand, r.armLength, r.halfBand * 2);
    g.lineStyle(2, color, 0.7).strokeRect(left, baseY - d.h - r.halfBand, r.armLength, r.halfBand * 2);
  }

  // The platform a danger dropped (or placed) at (x, h) waits by: the one under the
  // pointer, else the nearest whose top is within 300 px (one below the pointer preferred:
  // dangers wait above and beside their platforms).
  private dangerHostAt(x: number, h: number): number | null {
    let best: number | null = null;
    let bestD = Infinity;
    editorModel.climb.platforms.forEach((p, i) => {
      if (Math.abs(h - p.h) > 300) return;
      const across = x < p.left ? p.left - x : x > p.right ? x - p.right : 0;
      const up = h - p.h;
      const d = across + (up >= -PLATFORM_HIT_BELOW ? Math.max(0, up - PLATFORM_HIT_ABOVE) : -up * 3);
      if (d < bestD) {
        best = i;
        bestD = d;
      }
    });
    return best;
  }

  // The side of platform p a cloud or bees at x take: beside an end when near it, else above.
  private dangerSideAt(kind: DangerKind, p: { left: number; right: number }, x: number): DangerSide {
    const w = p.right - p.left;
    if (kind === 'pusher-blocker') return x < WORLD_WIDTH / 2 ? 'left' : 'right';
    return x < p.left + w * 0.2 ? 'left' : x > p.right - w * 0.2 ? 'right' : 'above';
  }

  private hit(x: number, h: number): { type: 'platform' | 'wall' | 'text' | 'treat' | 'bounce' | 'danger' | 'fallLine'; index: number } | null {
    const { climb } = editorModel;
    // Dangers first: they wait over and beside platforms (owner, 2026-10-28).
    const dangers = climb.dangers ?? [];
    for (let i = dangers.length - 1; i >= 0; i--) {
      const b = this.dangerBoxOf(dangers[i]);
      if (b && x >= b.left && x <= b.right && h >= b.bottomH && h <= b.topH) return { type: 'danger', index: i };
    }
    for (let i = (climb.texts?.length ?? 0) - 1; i >= 0; i--) {
      const b = this.textBox(i);
      if (b && x >= b.left && x <= b.right && h >= b.bottom && h <= b.top) return { type: 'text', index: i };
    }
    // Treats are small and float just above platforms, so they are picked first.
    const treats = climb.treats ?? [];
    for (let i = treats.length - 1; i >= 0; i--) {
      if (Math.hypot(x - treats[i].x, h - treats[i].h) <= TREAT_HIT) return { type: 'treat', index: i };
    }
    for (let i = climb.platforms.length - 1; i >= 0; i--) {
      const p = climb.platforms[i];
      if (!p.mushroom) continue;
      const b = this.bounceBox(p);
      if (x >= b.left && x <= b.right && h >= b.bottom && h <= b.top) return { type: 'bounce', index: i };
    }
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
    // The falling lines last: they cross everything, so whatever sits on one is picked first.
    const lines = climb.fallLines ?? [];
    for (let i = 0; i < lines.length; i++) if (Math.abs(h - lines[i].h) <= FALL_LINE.hit) return { type: 'fallLine', index: i };
    return null;
  }

  // The end of the selected platform under the pointer (a manual range's), for resizing.
  // With Ctrl held while measuring, the second platform's ends too (owner, 2026-10-28).
  private edgeAt(x: number, h: number, ctrl = false): { index: number; side: -1 | 1 } | null {
    const sel = editorModel.selected;
    const pair = ctrl ? this.pair() : null;
    const indices = pair ? pair.filter((m) => m.type === 'platform').map((m) => m.index) : sel?.type === 'platform' ? [sel.index] : [];
    for (const index of indices) {
      const p = editorModel.climb.platforms[index];
      if (!p || !editorModel.isEditable(index) || h > p.h + EDGE_GRAB || h < p.h - PLATFORM_HIT_BELOW) continue;
      if (Math.abs(x - p.left) <= EDGE_GRAB) return { index, side: -1 };
      if (Math.abs(x - p.right) <= EDGE_GRAB) return { index, side: 1 };
    }
    return null;
  }

  // With Ctrl held while measuring, a measured wallbounce's ends too.
  private wallEdgeAt(x: number, h: number, ctrl = false): { index: number; end: 'top' | 'bottom' } | null {
    const sel = editorModel.selected;
    const pair = ctrl ? this.pair() : null;
    const indices = pair ? pair.filter((m) => m.type === 'wall').map((m) => m.index) : sel?.type === 'wall' ? [sel.index] : [];
    for (const index of indices) {
      const w = editorModel.climb.walls[index];
      if (!w || !editorModel.isWallEditable(index)) continue;
      const core = wallCoreWidth(w.topH - w.bottomH);
      const left = w.faceDir === 1 ? w.faceX - core : w.faceX;
      if (x < left - EDGE_GRAB || x > left + core + EDGE_GRAB) continue;
      if (Math.abs(h - w.topH) <= EDGE_GRAB) return { index, end: 'top' };
      if (Math.abs(h - w.bottomH) <= EDGE_GRAB) return { index, end: 'bottom' };
    }
    return null;
  }

  private freezeForDrag(): void {
    if (this.scene.isEditing) return;
    this.frozenForDrag = true;
    this.scene.setEditing(true);
  }

  private onDown(pointer: Phaser.Input.Pointer): void {
    // A touch on the control buttons is play, not editing.
    if (this.scene.touchHit(pointer.x, pointer.y)) return;
    const { x, h } = this.worldAt(pointer);
    const event = pointer.event as MouseEvent | undefined;
    const ctrl = !!(event?.ctrlKey || event?.metaKey);
    // A pusher (owner, 2026-10-31): anywhere, in the nearer wall at the height clicked.
    const tool = editorModel.tool;
    if (tool === 'pusher') {
      this.second = null;
      this.live(() => {
        editorModel.addAt(tool, x, Math.round(h / SNAP) * SNAP);
        this.reload();
      });
      return;
    }
    // A cloud or bees (owner, 2026-10-28): by the platform clicked, on the side clicked.
    if (tool === 'storm' || tool === 'bees') {
      const host = this.dangerHostAt(x, h);
      if (host === null) {
        editorModel.addAt(tool, x, h);
        this.render();
        return;
      }
      const kind = DANGER_TOOLS[tool] as PlatformDangerKind;
      this.second = null;
      this.live(() => {
        editorModel.placeDanger(kind, host, this.dangerSideAt(kind, editorModel.climb.platforms[host], x));
        this.reload();
      });
      return;
    }
    // A falling line (owner, 2026-10-30): across the whole width at the height clicked.
    if (tool === 'fallStart' || tool === 'fallStop') {
      this.second = null;
      this.live(() => {
        if (editorModel.placeFallLine(FALL_TOOLS[tool], Math.round(h / SNAP) * SNAP) === null) this.reload();
      });
      return;
    }
    // Bounce (owner, 2026-10-28): an object of its own, put on the platform clicked.
    if (editorModel.tool === 'mushroom') {
      const host = this.bounceHostAt(x, h) ?? this.platformUnder(x, h);
      if (host === null) {
        editorModel.addAt('mushroom', x, h);
        this.render();
        return;
      }
      const p = editorModel.climb.platforms[host];
      this.second = null;
      this.live(() => {
        if (editorModel.placeBounce(host, (x - p.left) / (p.right - p.left)) === null) this.reload();
      });
      return;
    }
    const bounceEdge = this.bounceEdgeAt(x, h);
    if (bounceEdge !== null) {
      const p = editorModel.climb.platforms[bounceEdge];
      this.freezeForDrag();
      this.drag = { type: 'bounceResize', index: bounceEdge, width: mushroomWidth(this.reach, p, p.mushroom), moved: false };
      return;
    }
    const edge = this.edgeAt(x, h, ctrl);
    if (edge) {
      const p = editorModel.climb.platforms[edge.index];
      this.freezeForDrag();
      this.drag = { type: 'resize', index: edge.index, side: edge.side, left: p.left, right: p.right, moved: false };
      return;
    }
    const wallEdge = this.wallEdgeAt(x, h, ctrl);
    if (wallEdge) {
      const w = editorModel.climb.walls[wallEdge.index];
      this.freezeForDrag();
      this.drag = { type: 'wallResize', index: wallEdge.index, end: wallEdge.end, bottom: w.bottomH, top: w.topH, moved: false };
      return;
    }
    const target = this.hit(x, h);
    // A double-click on something opens its properties (the run carries on).
    const key = target ? `${target.type}:${target.index}` : '';
    const double = !!target && key === this.lastPress.key && pointer.downTime - this.lastPress.at < DOUBLE_CLICK_MS;
    this.lastPress = { at: target && !double ? pointer.downTime : -Infinity, key };
    if (target && double) {
      this.second = null;
      editorModel.select(target);
      this.props.open();
      return;
    }
    // Shift + click on another platform or wallbounce: measure it against the selected one
    // (two at most; a new one replaces the second).
    const shift = !!event?.shiftKey;
    const sel = editorModel.selected;
    if (shift && (target?.type === 'platform' || target?.type === 'wall') && (sel?.type === 'platform' || sel?.type === 'wall') && !sameItem(sel as Measured, target as Measured)) {
      this.second = { type: target.type, index: target.index };
      this.render();
      return;
    }
    // Ctrl (or ⌘) held on either measured one keeps both selected while it is dragged, and
    // the measurement follows (owner, 2026-10-28).
    const pair = this.pair();
    const keepPair = ctrl && !!pair && !!target && pair.some((m) => sameItem(m, target as Measured));
    if (!keepPair) this.second = null;
    if (!target && editorModel.tool) {
      const tool = editorModel.tool;
      this.live(() => {
        if (editorModel.addAt(tool, x, h) === null) this.reload();
      });
      return;
    }
    if (!target) {
      // A click on empty space puts the selection down (owner, 2026-10-27); dragging it
      // looks around (the run carries on).
      // Only a real drag looks around: a plain click left the view behind the pet (owner,
      // 2026-10-28: "the pet is not being followed during the live edit").
      if (editorModel.selected) editorModel.select(null);
      this.drag = { type: 'pan', startY: pointer.y, startScroll: this.scene.cameras.main.scrollY, looking: false };
      this.render();
      return;
    }
    if (!keepPair) editorModel.select(target);
    if (target.type === 'danger') {
      this.freezeForDrag();
      // One set anywhere is held where it was grabbed; the others follow the pointer.
      const d = editorModel.climb.dangers?.[target.index];
      const spot = d && !isPusher(d) && d.side === 'anywhere' ? dangerSpot(d, editorModel.climb.platforms[d.platform - 1]) : null;
      this.drag = { type: 'danger', index: target.index, dx: spot ? x - spot.x : 0, dy: spot ? h - spot.h : 0, x, h, moved: false };
      return;
    }
    if (target.type === 'fallLine') {
      const l = editorModel.climb.fallLines![target.index];
      this.freezeForDrag();
      this.drag = { type: 'fallLine', index: target.index, dy: h - l.h, h: l.h, moved: false };
      return;
    }
    if (target.type === 'bounce') {
      const p = editorModel.climb.platforms[target.index];
      const bx = p.left + (p.mushroom?.at ?? 0.5) * (p.right - p.left);
      this.freezeForDrag();
      this.drag = { type: 'bounce', index: target.index, dx: x - bx, dy: h - p.h, x: bx, h: p.h, moved: false };
      return;
    }
    if (target.type === 'text') {
      const t = editorModel.climb.texts![target.index];
      this.freezeForDrag();
      this.drag = { type: 'text', index: target.index, dx: x - t.x, dy: h - t.h, x: t.x, h: t.h, moved: false };
      return;
    }
    // A treat moves like a text (owner, 2026-10-27).
    if (target.type === 'treat') {
      const t = editorModel.climb.treats![target.index];
      if (!editorModel.isTreatEditable(target.index)) return;
      this.freezeForDrag();
      this.drag = { type: 'treat', index: target.index, dx: x - t.x, dy: h - t.h, x: t.x, h: t.h, moved: false };
      return;
    }
    if (target.type === 'platform') {
      const p = editorModel.climb.platforms[target.index];
      if (!editorModel.isEditable(target.index)) return;
      this.freezeForDrag();
      this.drag = { type: 'platform', index: target.index, dx: x - (p.left + p.right) / 2, dy: h - p.h, x: (p.left + p.right) / 2, h: p.h, moved: false };
    } else {
      const w = editorModel.climb.walls[target.index];
      this.freezeForDrag();
      this.drag = { type: 'wall', index: target.index, dx: x - w.faceX, dy: h - w.bottomH, x: w.faceX, bottom: w.bottomH, moved: false };
    }
  }

  private onMove(pointer: Phaser.Input.Pointer): void {
    const drag = this.drag;
    if (!drag || !pointer.isDown) return;
    if (drag.type === 'pan') {
      if (!drag.looking) {
        if (Math.abs(pointer.y - drag.startY) < PAN_START) return;
        drag.looking = true;
        this.scene.setLooking(true);
        drag.startY = pointer.y;
        drag.startScroll = this.scene.cameras.main.scrollY;
        this.render();
      }
      this.scene.cameras.main.scrollY = drag.startScroll - (pointer.y - drag.startY);
      this.showFloors();
      return;
    }
    const { x, h } = this.worldAt(pointer);
    const snap = (v: number) => Math.round(v / SNAP) * SNAP;
    drag.moved = true;
    if (drag.type === 'resize') {
      const edgeX = Math.min(WORLD_WIDTH, Math.max(0, snap(x)));
      if (drag.side < 0) drag.left = Math.min(edgeX, drag.right - MIN_WIDTH);
      else drag.right = Math.max(edgeX, drag.left + MIN_WIDTH);
    } else if (drag.type === 'wallResize') {
      if (drag.end === 'top') drag.top = Math.max(snap(h), drag.bottom + MIN_WALL_HEIGHT);
      else drag.bottom = Math.min(snap(h), drag.top - MIN_WALL_HEIGHT);
    } else if (drag.type === 'platform') {
      // Kept inside the playable area (owner, 2026-10-27: it could be dragged outside).
      const p = editorModel.climb.platforms[drag.index];
      const half = (p.right - p.left) / 2;
      drag.x = Math.min(WORLD_WIDTH - half, Math.max(half, snap(x - drag.dx)));
      drag.h = snap(h - drag.dy);
    } else if (drag.type === 'bounceResize') {
      // Both sides move together: the bounce stays centred where it stands.
      const p = editorModel.climb.platforms[drag.index];
      const center = p.left + (p.mushroom?.at ?? 0.5) * (p.right - p.left);
      drag.width = Math.min(BOUNCE_WIDTH[1], Math.max(BOUNCE_WIDTH[0], Math.round(Math.abs(x - center)) * 2));
    } else if (drag.type === 'danger') {
      drag.x = Math.round(x - drag.dx);
      drag.h = Math.round(h - drag.dy);
    } else if (drag.type === 'fallLine') {
      drag.h = snap(h - drag.dy);
    } else if (drag.type === 'bounce') {
      drag.x = Math.min(WORLD_WIDTH, Math.max(0, Math.round(x - drag.dx)));
      drag.h = Math.round(h - drag.dy);
    } else if (drag.type === 'text' || drag.type === 'treat') {
      drag.x = Math.min(WORLD_WIDTH - 20, Math.max(20, snap(x - drag.dx)));
      drag.h = snap(h - drag.dy);
    } else {
      drag.x = Math.min(WORLD_WIDTH, Math.max(0, snap(x - drag.dx)));
      drag.bottom = snap(h - drag.dy);
    }
  }

  private onUp(): void {
    const drag = this.drag;
    this.drag = undefined;
    if (drag && drag.type !== 'pan' && drag.moved) this.drop(drag);
    if (this.frozenForDrag) {
      this.frozenForDrag = false;
      this.scene.setEditing(false);
    }
    this.render();
  }

  private drop(drag: Exclude<Drag, { type: 'pan' }>): void {
    // The measured pair, to keep across a renumbering (a platform moved past another).
    const pair = this.pair();
    const pairRefs = pair?.map((m) => (m.type === 'platform' ? editorModel.climb.platforms[m.index] : null));
    if (drag.type === 'danger') {
      // By the platform nearest the drop, on the side it was dropped.
      const d = editorModel.climb.dangers?.[drag.index];
      const host = this.dangerHostAt(drag.x, drag.h);
      if (d && isPusher(d)) {
        const to = this.pusherAt(d, drag.x, drag.h);
        editorModel.updateDanger(drag.index, { h: to.h, side: to.side });
      } else if (d && d.side === 'anywhere') {
        // Anywhere (owner, 2026-10-31): just where it was dropped, of the platform nearest.
        editorModel.updateDanger(drag.index, { platform: host === null ? d.platform : host + 1, x: drag.x, h: drag.h });
      } else if (d && host !== null) editorModel.updateDanger(drag.index, { platform: host + 1, side: this.dangerSideAt(d.kind, editorModel.climb.platforms[host], drag.x) });
    } else if (drag.type === 'bounceResize') {
      editorModel.resizeBounce(drag.index, drag.width);
    } else if (drag.type === 'fallLine') {
      // Refused (it stays) where it would break the start, stop order.
      editorModel.updateFallLine(drag.index, drag.h);
    } else if (drag.type === 'bounce') {
      // Onto the platform under it (its own or another); anywhere else it stays put.
      const host = this.bounceHostAt(drag.x, drag.h);
      if (host === null) {
        editorModel.notice = 'Drop the bounce on a platform (standard or mover).';
        editorModel.select({ type: 'bounce', index: drag.index });
      } else {
        const p = editorModel.climb.platforms[host];
        editorModel.moveBounce(drag.index, host, (drag.x - p.left) / (p.right - p.left));
      }
    } else if (drag.type === 'resize') {
      editorModel.updatePlatform(drag.index, { left: drag.left, right: drag.right });
    } else if (drag.type === 'wallResize') {
      editorModel.updateWall(drag.index, { bottomH: drag.bottom, topH: drag.top });
    } else if (drag.type === 'text') {
      editorModel.updateText(drag.index, { x: drag.x, h: drag.h });
    } else if (drag.type === 'treat') {
      editorModel.updateTreat(drag.index, { x: drag.x, h: drag.h });
    } else if (drag.type === 'platform') {
      const p = editorModel.climb.platforms[drag.index];
      const half = (p.right - p.left) / 2;
      const center = Math.min(WORLD_WIDTH - half, Math.max(half, drag.x));
      // A side anchor goes to the edge it is dropped nearer (and stays flush with it).
      const anchor = p.anchor ? (center < WORLD_WIDTH / 2 ? 'left' : 'right') : undefined;
      const moved = editorModel.updatePlatform(drag.index, { left: Math.round(center - half), right: Math.round(center + half), h: drag.h, ...(anchor ? { anchor } : {}) });
      // Both measured stay selected, a platform under its new number.
      if (pair && pairRefs) {
        const [first, second] = pair.map((m, k): Measured => (m.type === 'wall' ? m : { type: 'platform', index: m.index === drag.index ? moved : editorModel.climb.platforms.indexOf(pairRefs[k]!) }));
        editorModel.select(first);
        this.second = second;
      }
    } else {
      const w = editorModel.climb.walls[drag.index];
      const to = { bottomH: drag.bottom, topH: drag.bottom + (w.topH - w.bottomH) };
      editorModel.updateWall(drag.index, w.anywhere ? { ...to, centreX: this.dragWallCentre(w, drag.x) } : { ...to, faceX: drag.x });
    }
    this.reload();
  }

  // The playable area's left and right edges, with the outside shaded.
  private drawEdges(): void {
    const g = this.g;
    const view = this.scene.cameras.main.worldView;
    const top = view.y - 200;
    const height = view.height + 400;
    g.fillStyle(EDGE.shade, EDGE.shadeAlpha);
    if (view.x < 0) g.fillRect(view.x - 10, top, -view.x + 10, height);
    if (view.right > WORLD_WIDTH) g.fillRect(WORLD_WIDTH, top, view.right - WORLD_WIDTH + 10, height);
    g.lineStyle(EDGE.lineWidth, EDGE.line, 0.9);
    g.lineBetween(EDGE.lineWidth / 2, top, EDGE.lineWidth / 2, top + height);
    g.lineBetween(WORLD_WIDTH - EDGE.lineWidth / 2, top, WORLD_WIDTH - EDGE.lineWidth / 2, top + height);
  }

  // The falling lines (owner, 2026-10-30): dashed across the playable area, red for a start,
  // green for a stop, named at the left (the toolbox sits at the right); the selected one outlined, a dragged one where it
  // will go (grey if the order would refuse it).
  private drawFallLines(): void {
    const g = this.g;
    const baseY = this.scene.baseY;
    const view = this.scene.cameras.main.worldView;
    const lines = editorModel.climb.fallLines ?? [];
    const sel = editorModel.selected;
    const dashed = (y: number, color: number, width: number) => {
      g.lineStyle(width, color, 1);
      for (let x = 0; x < WORLD_WIDTH; x += FALL_LINE.dash + FALL_LINE.gap) g.lineBetween(x, y, Math.min(WORLD_WIDTH, x + FALL_LINE.dash), y);
    };
    lines.forEach((l, i) => {
      const y = baseY - l.h;
      let label = this.fallLabels[i];
      if (!label) {
        label = this.scene.add.text(0, 0, '', { fontFamily: 'Arial, sans-serif', fontStyle: 'bold', fontSize: `${FALL_LINE.labelSize}px`, color: '#fff6e6', padding: { x: 6, y: 3 } }).setDepth(8).setOrigin(0, 1);
        this.fallLabels[i] = label;
      }
      const color = FALL_LINE[l.kind];
      label.setVisible(y > view.y - 40 && y < view.bottom + 40).setText(FALL_LINE_NAMES[l.kind].toUpperCase()).setBackgroundColor(`#${color.toString(16).padStart(6, '0')}`).setPosition(10, y - 6);
      if (!label.visible) return;
      if (sel?.type === 'fallLine' && sel.index === i) g.fillStyle(0xffffff, 0.35).fillRect(0, y - FALL_LINE.hit, WORLD_WIDTH, FALL_LINE.hit * 2);
      dashed(y, color, FALL_LINE.width);
    });
    for (let i = lines.length; i < this.fallLabels.length; i++) this.fallLabels[i].setVisible(false);
    const drag = this.drag;
    if (drag?.type === 'fallLine' && drag.moved && lines[drag.index]) {
      const moved = lines.map((l, i) => (i === drag.index ? { ...l, h: drag.h } : l));
      dashed(baseY - drag.h, editorModel.fallLinesProblem(moved) ? 0x8a8a8a : 0xf6c945, 3);
    }
  }

  // Shift + click's measurement in the world: the second platform outlined, a line from top
  // centre to top centre, and the sideways gap and the rise drawn as an L with their numbers.
  private drawMeasure(): void {
    const pair = this.pair();
    if (!pair) {
      for (const t of this.measureLabels) t.setVisible(false);
      return;
    }
    const g = this.g;
    const baseY = this.scene.baseY;
    const a = this.liveRect(pair[0]);
    const b = this.liveRect(pair[1]);
    const d = platformDistance(a, b);
    // The second outlined: a platform's top, or a wallbounce's whole trunk (measured from
    // its bottom, marked).
    if (b.top === undefined) g.lineStyle(4, MEASURE.color, 1).strokeRect(b.left - 6, baseY - b.h - 6, b.right - b.left + 12, 28);
    else {
      g.lineStyle(4, MEASURE.color, 1).strokeRect(b.left - 6, baseY - b.top - 6, b.right - b.left + 12, b.top - b.h + 12);
      g.lineStyle(6, MEASURE.color, 1).lineBetween(b.left - 6, baseY - b.h, b.right + 6, baseY - b.h);
    }
    if (a.top !== undefined) g.lineStyle(6, MEASURE.color, 1).lineBetween(a.left - 6, baseY - a.h, a.right + 6, baseY - a.h);
    const ax = (a.left + a.right) / 2;
    const bx = (b.left + b.right) / 2;
    g.lineStyle(2, MEASURE.color, 0.9).lineBetween(ax, baseY - a.h, bx, baseY - b.h);
    // The L: across at the first's height between their nearest ends, then up to the second.
    const fromX = b.left >= a.right ? a.right : b.right <= a.left ? a.left : bx;
    const toX = b.left >= a.right ? b.left : b.right <= a.left ? b.right : bx;
    g.lineStyle(3, MEASURE.color, 1).lineBetween(fromX, baseY - a.h, toX, baseY - a.h).lineBetween(toX, baseY - a.h, toX, baseY - b.h);
    if (this.measureLabels.length === 0) {
      const style = { fontFamily: 'Arial, sans-serif', fontStyle: 'bold', fontSize: '22px', color: '#3f2a1a', backgroundColor: 'rgba(246, 201, 69, 0.95)', padding: { x: 6, y: 3 } };
      this.measureLabels = [this.scene.add.text(0, 0, '', style).setDepth(8).setOrigin(0.5), this.scene.add.text(0, 0, '', style).setDepth(8).setOrigin(0, 0.5)];
    }
    const [across, up] = this.measureLabels;
    across.setVisible(true).setText(d.gap >= 0 ? `↔ ${d.gap}` : `overlap ${-d.gap}`).setPosition((fromX + toX) / 2, baseY - a.h + 22);
    up.setVisible(true).setText(`↕ ${d.rise}`).setPosition(toX + 10, baseY - (a.h + b.h) / 2);
  }

  // Scrolling looks around while the run carries on (Back to pet follows it again).
  private onWheel(_pointer: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number): void {
    if (!this.scene.isLooking) {
      this.scene.setLooking(true);
      this.render();
    }
    this.scene.cameras.main.scrollY += dy;
    this.showFloors();
  }

  // Which floors are in view, big in the middle of the screen while scrolling.
  private showFloors(): void {
    const floors = this.scene.floorsInView();
    // (The HUD font has letters, digits and a few signs, no #.)
    const text = floors ? (floors.from === floors.to ? `FLOOR ${floors.from}` : `FLOORS ${floors.from}-${floors.to}`) : '';
    const { width, height } = this.scene.scale;
    this.floorsText.setText(text).setPosition(width / 2, height * 0.45);
    this.floorsAt = this.scene.time.now;
  }

  // The selection, its resize handles, and where a dragged thing will land.
  private draw(): void {
    this.syncKeyboard();
    this.jumpLog.update();
    // Playing again (a jump) while looking around: the view follows the pet again.
    if (this.scene.isLooking && this.drag?.type !== 'pan' && this.scene.playPet.events.jumped) this.backToPet();
    // The measurement's numbers follow a drag (owner, 2026-10-28).
    if (this.measureLine && this.second) {
      const text = this.measureText();
      if (this.measureLine.textContent !== text) this.measureLine.textContent = text;
    }
    const g = this.g;
    g.clear();
    this.drawEdges();
    this.drawFallLines();
    this.drawMeasure();
    // The floor readout fades out a moment after the last scroll.
    const since = this.scene.time.now - this.floorsAt;
    this.floorsText.setAlpha(since < FLOORS_READOUT.holdMs ? 1 : Math.max(0, 1 - (since - FLOORS_READOUT.holdMs) / FLOORS_READOUT.fadeMs));
    // Keep Back to pet naming the floor the pet stands on.
    if (this.backButton && this.scene.standingFloor !== this.shownFloor) {
      this.shownFloor = this.scene.standingFloor;
      this.backButton.textContent = `⤓ Back to pet #${this.shownFloor}`;
    }
    const baseY = this.scene.baseY;
    const handle = (x: number, y: number, w: number, h: number) => {
      g.fillStyle(0xfff6e6, 1).fillRoundedRect(x, y, w, h, 5);
      g.lineStyle(3, 0x3f7a5a, 1).strokeRoundedRect(x, y, w, h, 5);
    };
    const sel = editorModel.selected;
    if (sel?.type === 'platform') {
      const p = editorModel.climb.platforms[sel.index];
      if (p) {
        g.lineStyle(4, 0xffffff, 1).strokeRect(p.left - 6, baseY - p.h - 6, p.right - p.left + 12, 28);
        // Resize handles at both ends (manual ranges only).
        if (editorModel.isEditable(sel.index)) for (const x of [p.left, p.right]) handle(x - 7, baseY - p.h - 12, 14, 40);
      }
    } else if (sel?.type === 'danger') {
      const d = editorModel.climb.dangers?.[sel.index];
      const b = d && this.dangerBoxOf(d);
      const p = d && !isPusher(d) ? editorModel.climb.platforms[d.platform - 1] : undefined;
      if (b && d && isPusher(d)) {
        g.lineStyle(4, 0xffffff, 1).strokeRect(b.left - 4, baseY - b.topH - 4, b.right - b.left + 8, b.topH - b.bottomH + 8);
        this.drawPusherReach(g, d, baseY, 0xffffff);
      } else if (b && p) {
        g.lineStyle(4, 0xffffff, 1).strokeRect(b.left - 4, baseY - b.topH - 4, b.right - b.left + 8, b.topH - b.bottomH + 8);
        g.lineStyle(2, 0xffffff, 0.8).lineBetween((b.left + b.right) / 2, baseY - (b.topH + b.bottomH) / 2, (p.left + p.right) / 2, baseY - p.h);
      }
    } else if (sel?.type === 'bounce') {
      const p = editorModel.climb.platforms[sel.index];
      if (p?.mushroom) {
        const b = this.bounceBox(p);
        g.lineStyle(4, 0xffffff, 1).strokeRect(b.left, baseY - b.top, b.right - b.left, b.top - b.bottom);
        // Resize handles at both sides.
        for (const x of [b.left, b.right]) handle(x - 7, baseY - (b.top + b.bottom) / 2 - 20, 14, 40);
      }
    } else if (sel?.type === 'treat') {
      const t = editorModel.climb.treats?.[sel.index];
      if (t) g.lineStyle(4, 0xffffff, 1).strokeCircle(t.x, baseY - t.h, TREAT_HIT);
    } else if (sel?.type === 'text') {
      const b = this.textBox(sel.index);
      if (b) g.lineStyle(4, 0xffffff, 1).strokeRect(b.left, baseY - b.top, b.right - b.left, b.top - b.bottom);
    } else if (sel?.type === 'wall') {
      const w = editorModel.climb.walls[sel.index];
      if (w) {
        const core = wallCoreWidth(w.topH - w.bottomH);
        const left = w.faceDir === 1 ? w.faceX - core : w.faceX;
        g.lineStyle(4, 0xffffff, 1).strokeRect(left, baseY - w.topH, core, w.topH - w.bottomH);
        // Resize handles at the top and the bottom (hand-placed ones only).
        if (editorModel.isWallEditable(sel.index)) for (const h of [w.topH, w.bottomH]) handle(left - 6, baseY - h - 7, core + 12, 14);
      }
    }
    const drag = this.drag;
    if (drag?.type === 'resize' && drag.moved) {
      const p = editorModel.climb.platforms[drag.index];
      g.fillStyle(0xf6c945, 0.55).fillRect(drag.left, baseY - p.h, drag.right - drag.left, 18);
      g.lineStyle(3, 0xf6c945, 1).strokeRect(drag.left, baseY - p.h, drag.right - drag.left, 18);
    } else if (drag?.type === 'wallResize' && drag.moved) {
      const w = this.liveWall(drag.index);
      const core = wallCoreWidth(w.topH - w.bottomH);
      const left = w.faceDir === 1 ? w.faceX - core : w.faceX;
      g.lineStyle(3, 0xf6c945, 1).strokeRect(left, baseY - w.topH, core, w.topH - w.bottomH);
    } else if (drag?.type === 'platform' && drag.moved) {
      const p = editorModel.climb.platforms[drag.index];
      const w = p.right - p.left;
      g.fillStyle(0xf6c945, 0.55).fillRect(drag.x - w / 2, baseY - drag.h, w, 18);
      g.lineStyle(3, 0xf6c945, 1).strokeRect(drag.x - w / 2, baseY - drag.h, w, 18);
    } else if (drag?.type === 'text' && drag.moved) {
      const b = this.textBox(drag.index);
      const t = editorModel.climb.texts?.[drag.index];
      if (b && t) g.lineStyle(3, 0xf6c945, 1).strokeRect(drag.x - (b.right - b.left) / 2, baseY - drag.h - (b.top - b.bottom) / 2, b.right - b.left, b.top - b.bottom);
    } else if (drag?.type === 'danger' && drag.moved) {
      // Where it would wait: by the nearest platform, on that side.
      const d = editorModel.climb.dangers?.[drag.index];
      const host = this.dangerHostAt(drag.x, drag.h);
      // (Anywhere: of the nearest platform, else the one it has.)
      const own = d && !isPusher(d) && d.side === 'anywhere' ? editorModel.climb.platforms[d.platform - 1] : null;
      const p = host === null ? own : editorModel.climb.platforms[host];
      if (d && isPusher(d)) {
        // In the nearer wall at the pointer's height.
        const to = this.pusherAt(d, drag.x, drag.h);
        const b = dangerBox(to, undefined)!;
        g.fillStyle(0xf6c945, 0.35).fillRect(b.left, baseY - b.topH, b.right - b.left, b.topH - b.bottomH);
        g.lineStyle(3, 0xf6c945, 1).strokeRect(b.left, baseY - b.topH, b.right - b.left, b.topH - b.bottomH);
        this.drawPusherReach(g, to, baseY, 0xf6c945);
      } else if (d && p) {
        const b = dangerBox(d.side === 'anywhere' ? anywhereAt(d, drag.x, drag.h) : { ...d, side: this.dangerSideAt(d.kind, p, drag.x) }, p)!;
        g.fillStyle(0xf6c945, 0.35).fillRect(b.left, baseY - b.topH, b.right - b.left, b.topH - b.bottomH);
        g.lineStyle(3, 0xf6c945, 1).strokeRect(b.left, baseY - b.topH, b.right - b.left, b.topH - b.bottomH);
        g.lineStyle(3, 0xf6c945, 1).strokeRect(p.left - 6, baseY - p.h - 6, p.right - p.left + 12, 28);
      }
    } else if (drag?.type === 'bounceResize' && drag.moved) {
      const p = editorModel.climb.platforms[drag.index];
      const b = this.bounceBox(p, undefined, undefined, { width: drag.width });
      g.fillStyle(0xf6c945, 0.4).fillRect(b.left, baseY - b.top, b.right - b.left, b.top - b.bottom);
      g.lineStyle(3, 0xf6c945, 1).strokeRect(b.left, baseY - b.top, b.right - b.left, b.top - b.bottom);
    } else if (drag?.type === 'bounce' && drag.moved) {
      // Where it would go: on the platform under it (green), or nowhere (red: it stays).
      const host = this.bounceHostAt(drag.x, drag.h);
      const p = host === null ? null : editorModel.climb.platforms[host];
      const ok = !!p && host !== null && editorModel.bounceHostProblem(host) === null && (host === drag.index || !p.mushroom);
      const source = editorModel.climb.platforms[drag.index];
      const on = p ?? { left: source.left, right: source.right, h: drag.h };
      const b = this.bounceBox(on, p ? bounceAt((drag.x - on.left) / (on.right - on.left)) : 0.5, p ? undefined : drag.x, source.mushroom?.width ? source.mushroom : undefined);
      const color = ok ? 0x6fcf73 : 0xff6b5a;
      g.fillStyle(color, 0.4).fillRect(b.left, baseY - b.top, b.right - b.left, b.top - b.bottom);
      g.lineStyle(3, color, 1).strokeRect(b.left, baseY - b.top, b.right - b.left, b.top - b.bottom);
      if (p) g.lineStyle(3, color, 1).strokeRect(p.left - 6, baseY - p.h - 6, p.right - p.left + 12, 28);
    } else if (drag?.type === 'treat' && drag.moved) {
      g.fillStyle(0xf6c945, 0.45).fillCircle(drag.x, baseY - drag.h, TREAT_HIT);
      g.lineStyle(3, 0xf6c945, 1).strokeCircle(drag.x, baseY - drag.h, TREAT_HIT);
    } else if (drag?.type === 'wall' && drag.moved) {
      // Where it lands: on the side nearer its face, buried by how far in the face is.
      const w = this.liveWall(drag.index);
      const core = wallCoreWidth(w.topH - w.bottomH);
      const left = w.faceDir === 1 ? w.faceX - core : w.faceX;
      g.fillStyle(0xf6c945, 0.3).fillRect(left, baseY - w.topH, core, w.topH - w.bottomH);
      g.lineStyle(3, 0xf6c945, 1).strokeRect(left, baseY - w.topH, core, w.topH - w.bottomH);
    }
  }
}
