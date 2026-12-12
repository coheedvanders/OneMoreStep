import { ADS } from '../config/adConfig';
import { PHRASES, phraseText, withWords } from '../custom/phrases';
import type Phaser from 'phaser';
import { CUSTOM_CLIMBS } from '../config/customClimbConfig';
import { OPENING } from '../config/openingConfig';
import type { Rect, WorldContent } from '../../../shared/src/content/schema';
import { WORLD_WIDTH, type Climb } from '../../../shared/src/levels/climb';
import { mushroomWidth, type ReachParams } from '../../../shared/src/levels/reach';
import { DANGER_TRIGGERS, dangerSpot, isPusher, pusherArmLength, type DangerKind } from '../../../shared/src/levels/dangers';
import { PLACEMENT } from '../../../shared/src/config/placementConfig';
import { wallBury, wallSide } from '../../../shared/src/levels/wallAnchor';
import type { FallLineKind } from '../../../shared/src/levels/fallLines';
import { adsEnabled, showBanner } from '../ads/ads';
import { assetUrl } from '../content/content';
import { splitFloors, totalFloors } from '../custom/makeClimb';
import { HOME } from '../config/homeConfig';
import { noteTour, tourSeen } from '../state/homeStore';
import { panelGuide } from './panelGuide';
import { duplicateDanger, duplicatePlatform, duplicateWall, snapBranch, addBranch, addDanger, addPlatform, applyGap, addPusher, addWall, layoutKey, moveDanger, movePlatform, moveWall, platformDistance, platformWords, setWords, removeDanger, removePlatform, removeWall, resizePlatform, resizeTravel, setBehavior, setKind, canBehave, setTrunk, setDanger, addFallLine, moveFallLine, removeFallLine, toggleMushroom, turnMover, type NewPlatform } from '../custom/editClimb';
import type { ClimbScene } from '../scenes/ClimbScene';
import { el } from './OnlinePanel';

// The maker's builder (owner, 2026-12-11: "they should be able to edit the build"), laid over the
// climb as it plays, with the pet, its controls and unlimited mana and double jumps (owner,
// 2026-12-12): pick a piece and tap the sky to add it, drag a piece to move it, tap one to remove
// or change it, swipe to look around. Its pieces are unseen handles over the game's own. Reaching
// the top in TRY IT is what lets the climb be created. Look TEMPORARY.

export interface BuilderOptions {
  // The running climb the builder is laid over (owner, 2026-12-12: "the testing is live").
  scene: ClimbScene;
  // Ask the floors at once (a draft with no layout yet).
  askFirst?: boolean;
  world: WorldContent;
  // Null until the floors have been asked and a layout generated.
  climb: Climb | null;
  // The world's stages, in order, and the draft's floors and treats in each (the treats are only
  // carried along: the game scatters a challenge's own).
  stageNames: string[];
  floors: number[];
  treats: number[];
  // A new layout with these floors and treats per stage.
  generate(floors: number[], treats: number[]): Climb;
  // Nothing but a first ledge, to build from.
  empty(): Climb;
  // The layout was changed by hand before this visit.
  edited: boolean;
  reachParams: ReachParams;
  // The layout that last reached the top in TRY IT.
  clearedKey?: string;
  treatIcon: string | null;
  onChange(climb: Climb): void;
  onTry(climb: Climb): void;
  onDone(): void;
}

type FallTool = 'fallStart' | 'fallStop';
type Tool = NewPlatform | 'branch' | 'mushroom' | 'wall' | 'ruler' | 'text' | FallTool | DangerKind;
type Measured = { type: 'platform' | 'wall'; index: number };
type Picked = { type: 'platform' | 'wall' | 'danger' | 'line' | 'mushroom'; index: number };

const FALL_TOOLS: Record<FallTool, FallLineKind> = { fallStart: 'start', fallStop: 'stop' };
const isFallTool = (tool: string | null): tool is FallTool => tool === 'fallStart' || tool === 'fallStop';
const PIECES: readonly Tool[] = ['standard', 'mover', 'leaf', 'branch', 'mushroom', 'wall'];
// The ruler comes after the dangers.
const DANGER_KINDS: readonly DangerKind[] = ['punisher', 'chaser', 'pusher-blocker'];
const isDanger = (tool: Tool | null): tool is DangerKind => !!tool && (DANGER_KINDS as readonly string[]).includes(tool);
// Room above the highest piece, world px.
const SKY = 500;

const STYLE = `
.climb-builder { position: fixed; inset: 0; z-index: 60; display: flex; justify-content: center; pointer-events: none; touch-action: none;
  font: 700 16px/1.25 ${OPENING.text.fontFamily}; color: #3f2a1a; -webkit-user-select: none; user-select: none; }
.climb-builder .cb-card { box-sizing: border-box; width: min(600px, 100vw); height: 100%; display: flex; flex-direction: column; }
.climb-builder .cb-top { display: flex; flex-direction: column; background: #fff6e6; padding-top: env(safe-area-inset-top, 0px); border-radius: 0 0 18px 18px; touch-action: auto; }
.climb-builder .cb-top, .climb-builder .cb-item, .climb-builder .cb-cog, .climb-builder .cb-words, .climb-builder .cb-pick, .climb-builder .cb-sheet, .climb-builder .cb-apply, .climb-builder .cb-jump { pointer-events: auto; }
.climb-builder button { font: inherit; border: 0; border-radius: 16px; min-height: 40px; padding: 6px 12px; background: #e3d3b6; color: #3f2a1a; cursor: pointer; }
.climb-builder button:disabled { opacity: 0.4; }
.climb-builder .cb-head { display: flex; gap: 6px; padding: 8px; align-items: stretch; }
.climb-builder .cb-head button { white-space: nowrap; padding: 6px 9px; }
.climb-builder .cb-head button.cb-help { padding: 0; width: 40px; }
.climb-builder .cb-head .cb-done { background: #3f7a5a; color: #fff; }
.climb-builder .cb-head .cb-try { flex: 1; background: #46a566; color: #fff; font-size: 19px; }
.climb-builder .cb-hint { padding: 4px 10px 6px; text-align: center; font-size: 14px; color: #7a6a55; min-height: 20px; }
.climb-builder .cb-hint.good { color: #2f7d4a; }
.climb-builder .cb-hint.bad { color: #b4472f; }
.climb-builder .cb-view { position: relative; flex: 1; min-height: 0; overflow: hidden; }
.climb-builder .cb-stage { position: absolute; }
/* The game draws the pieces; a handle shows its art only while it is dragged. */
.climb-builder .cb-item:not(.cb-danger) > .cb-art { opacity: 0; }
.climb-builder .cb-item.moving > .cb-art { opacity: 0.75; }
.climb-builder .cb-item { position: absolute; background-repeat: no-repeat; touch-action: none; }
/* A finger's reach around a platform, which is only as tall as its top strip. */
.climb-builder .cb-item.cb-plat::before { content: ''; position: absolute; inset: -18px -8px -8px; }
.climb-builder .cb-item.on { outline: 4px solid #e9a82b; outline-offset: 2px; border-radius: 10px; z-index: 5; }
.climb-builder .cb-item.measured { outline: 4px solid #2f7fd0; outline-offset: 2px; border-radius: 10px; }
.climb-builder .cb-rule { position: absolute; height: 4px; transform-origin: 0 50%; background: repeating-linear-gradient(90deg, #2f7fd0 0 10px, #fff 10px 16px); pointer-events: none; z-index: 6; }
.climb-builder .cb-rule-label { position: absolute; transform: translate(-50%, -50%); padding: 3px 10px; border-radius: 12px; background: #2f7fd0; color: #fff; font-size: 14px; white-space: nowrap; pointer-events: none; z-index: 6; }
.climb-builder button.cb-fold { margin: 0 6px 6px; min-height: 34px; padding: 2px; font-size: 13px; background: #f0e4cc; }
.climb-builder button.cb-fold.on { background: #fff7d6; box-shadow: inset 0 0 0 3px #e9a82b; }
.climb-builder button.cb-apply { position: absolute; top: 8px; left: 50%; transform: translateX(-50%); z-index: 8; background: #2f7fd0; color: #fff; font-size: 18px; padding: 6px 28px; box-shadow: 0 3px 10px rgba(0, 0, 0, 0.3); white-space: nowrap; }
.climb-builder .cb-help-line { position: absolute; top: 8px; left: 50%; transform: translateX(-50%); z-index: 8; padding: 8px 16px; border-radius: 18px; background: #2f7fd0; color: #fff; font-size: 15px; white-space: nowrap; box-shadow: 0 3px 10px rgba(0, 0, 0, 0.3); pointer-events: none; }
.climb-builder button.cb-words { position: absolute; transform: translate(-50%, -50%); min-height: 0; padding: 3px 8px; border-radius: 10px; background: rgba(29, 58, 43, 0.72); color: #fff6e6; font-size: 12px; white-space: nowrap; z-index: 5; }
.climb-builder .cb-phrases { max-height: 46vh; overflow-y: auto; display: flex; flex-direction: column; gap: 6px; }
.climb-builder .cb-phrases button { min-height: 40px; font-size: 14px; }
.climb-builder .cb-phrases button.on { box-shadow: inset 0 0 0 3px #e9a82b; background: #fff7d6; }
.climb-builder button.cb-cog { position: absolute; width: 44px; height: 44px; min-height: 0; padding: 0; border-radius: 50%; background: #fff6e6; border: 3px solid #e9a82b; font-size: 22px; line-height: 1; z-index: 6; box-shadow: 0 3px 8px rgba(0, 0, 0, 0.3); }
.climb-builder .cb-props { display: grid; grid-template-columns: auto 1fr; gap: 6px 10px; align-items: center; text-align: left; }
.climb-builder .cb-props > span { color: #7a6a55; font-size: 14px; }
.climb-builder .cb-props .cb-row { gap: 6px; flex-wrap: wrap; }
.climb-builder .cb-props .cb-row:has(> button:nth-child(4)) { display: grid; grid-template-columns: 1fr 1fr; }
.climb-builder .cb-props .cb-row button { min-width: 0; min-height: 44px; padding: 4px 6px; font-size: 14px; }
.climb-builder .cb-props .cb-row b { min-width: 52px; text-align: center; }
.climb-builder .cb-item.broken { opacity: 0.55; }
.climb-builder .cb-line { display: flex; align-items: center; justify-content: center; --line: #d9533c; }
.climb-builder .cb-line.stop { --line: #2f8f55; }
.climb-builder .cb-line::before { content: ''; position: absolute; left: 0; right: 0; top: 50%; border-top: 4px dashed var(--line); }
.climb-builder .cb-line span { position: relative; padding: 1px 8px; border-radius: 10px; background: var(--line); color: #fff; font-size: 11px; font-weight: 800; pointer-events: none; }
.climb-builder .cb-tools i.cb-line-icon::before { content: ''; position: absolute; left: 2px; right: 2px; top: 13px; border-top: 4px dashed #d9533c; }
.climb-builder .cb-tools i.cb-line-icon.stop::before { border-top-color: #2f8f55; }
.climb-builder .cb-socket { position: absolute; top: 0; box-sizing: border-box; background: #8d8576; border: 2px solid #5b5246; border-radius: 6px; pointer-events: none; }
.climb-builder .cb-item.broken::after { content: '⚠️'; position: absolute; right: -4px; top: -4px; font-size: 16px; }
.climb-builder .cb-art { position: absolute; background-repeat: no-repeat; pointer-events: none; }
.climb-builder .cb-tag { position: absolute; left: 50%; bottom: -2px; transform: translateX(-50%); font-size: 10px; color: #fff; background: rgba(29, 58, 43, 0.7); border-radius: 8px; padding: 0 5px; white-space: nowrap; pointer-events: none; }
/* ⋯ at the right, under the pieces' fold; a tap opens the others beside it (owner, 2026-12-12). */
.climb-builder .cb-jumps { position: absolute; right: 8px; top: 6px; z-index: 6; display: flex; gap: 8px; }
.climb-builder .cb-jump { width: 44px; height: 44px; min-height: 0; border-radius: 50%; background: rgba(255, 246, 230, 0.92); border: 3px solid #3f7a5a; font-size: 22px; padding: 0; z-index: 6; }
.climb-builder .cb-pick { position: absolute; left: 0; right: 0; top: 0; z-index: 7; display: flex; gap: 8px; padding: 6px 8px; justify-content: center; background: rgba(253, 233, 174, 0.96); }
.climb-builder .cb-pick button { flex: 1; background: #fff; min-width: 0; padding: 4px 6px; font-size: 14px; }
.climb-builder .cb-pick button.cb-jumphere { background: #2f7fd0; color: #fff; white-space: nowrap; flex: none; }
.climb-builder .cb-pick button.cb-remove { background: #b4472f; color: #fff; }
/* One line, scrolled up and down (owner, 2026-12-12). */
.climb-builder .cb-tools { flex: none; max-height: 62px; scroll-snap-type: y mandatory; overflow-y: auto; overscroll-behavior: contain; touch-action: pan-y; display: grid; grid-template-columns: repeat(5, 1fr); grid-auto-rows: max-content; gap: 4px; padding: 0 6px 6px; }
.climb-builder .cb-tools button.danger-tool { background: #f6d9cc; }
.climb-builder .cb-tools button.danger-tool.on { background: #fff7d6; }
.climb-builder .cb-tools button { scroll-snap-align: start; min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 4px 0; min-height: 56px; font-size: 12px; border: 3px solid transparent; }
.climb-builder .cb-tools button.on { border-color: #e9a82b; background: #fff7d6; }
.climb-builder .cb-tools i { position: relative; display: block; width: 40px; height: 30px; font-style: normal; }
.climb-builder .cb-info { display: flex; gap: 8px; padding: 0 8px; }
.climb-builder .cb-info button { flex: 1; font-size: 15px; display: flex; align-items: center; justify-content: center; gap: 6px; }
.climb-builder .cb-info img { width: 24px; height: 24px; }
.climb-builder .cb-help { flex: none; width: 48px; border-radius: 50%; background: #e9a82b; color: #fff; font-size: 22px; padding: 0; }
.climb-builder .cb-sheet { position: absolute; inset: 0; z-index: 10; display: flex; align-items: center; justify-content: center; background: rgba(16, 38, 27, 0.7); padding: 12px; }
.climb-builder .cb-box { box-sizing: border-box; width: 100%; max-height: 100%; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; padding: 14px; border-radius: 22px; background: #fff6e6; border: 5px solid #3f7a5a; text-align: center; touch-action: pan-y; }
.climb-builder .cb-box h3 { margin: 0; font-size: 22px; color: #3f7a5a; }
.climb-builder .cb-row { display: flex; gap: 8px; align-items: center; justify-content: center; }
.climb-builder .cb-row > button { flex: 1; }
.climb-builder input { box-sizing: border-box; width: 100%; min-width: 0; min-height: 48px; font: inherit; text-align: center; border: 3px solid #e3d3b6; border-radius: 12px; background: #fff; color: inherit; user-select: text; -webkit-user-select: text; }
.climb-builder input.cb-count { width: 130px; font-size: 32px; }
.climb-builder button.on-size { background: #fff7d6; box-shadow: inset 0 0 0 4px #e9a82b; }
.climb-builder button.cb-size { display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 2px; min-height: 104px; }
.climb-builder button.cb-size svg { width: 48px; height: 56px; }
.climb-builder button.cb-hold { touch-action: none; }
.climb-builder button.cb-go { background: #46a566; color: #fff; font-size: 22px; min-height: 58px; }
.climb-builder .cb-small { font-size: 13px; color: #7a6a55; }
.climb-builder .cb-small.bad { color: #b4472f; }
.climb-builder .cb-table { display: grid; grid-template-columns: 1.4fr 1fr; gap: 6px; align-items: center; }
`;

// The images' own sizes, read once.
const sizes = new Map<string, Promise<{ url: string; width: number; height: number }>>();
function picture(path: string) {
  let found = sizes.get(path);
  if (!found) {
    const url = assetUrl(path);
    found = new Promise((done) => {
      const image = new Image();
      image.onload = () => done({ url, width: image.naturalWidth, height: image.naturalHeight });
      image.onerror = () => done({ url, width: 1, height: 1 });
      image.src = url;
    });
    sizes.set(path, found);
  }
  return found;
}

type Art = { url: string; width: number; height: number; box: Rect };

// A box of source pixels drawn `width` css px wide.
function crop(art: Art, width: number): HTMLElement {
  const [x0, y0, x1, y1] = art.box;
  const k = width / (x1 - x0);
  const node = el('div', 'cb-art');
  node.style.cssText = `width:${width}px;height:${(y1 - y0) * k}px;background-image:url("${art.url}");background-size:${art.width * k}px ${art.height * k}px;background-position:${-x0 * k}px ${-y0 * k}px;`;
  return node;
}

// A tower of 1 to 3 platforms, a picture of each size.
const tower = (steps: number) =>
  `<svg viewBox="0 0 48 56">${Array.from({ length: steps * 2 - 1 }, (_, i) => `<rect x="${i % 2 ? 20 : 6}" y="${48 - i * 10}" width="22" height="7" rx="3.5" fill="#46a566"/>`).join('')}</svg>`;

// Pressed once on a tap; held, again and again until let go.
function held(button: HTMLButtonElement, step: () => void): void {
  let timer = 0;
  const stop = () => window.clearTimeout(timer);
  const again = (wait: number) => {
    timer = window.setTimeout(() => {
      if (!button.isConnected) return;
      step();
      again(CUSTOM_CLIMBS.builder.holdEveryMs);
    }, wait);
  };
  button.classList.add('cb-hold');
  button.addEventListener('pointerdown', (e) => {
    stop();
    button.setPointerCapture(e.pointerId);
    step();
    again(CUSTOM_CLIMBS.builder.holdAfterMs);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) button.addEventListener(type, stop);
  // A long press must not open the phone's menu.
  button.addEventListener('contextmenu', (e) => e.preventDefault());
}

// The toolbox stays folded or open from one visit to the next.
let piecesFolded = false;
// And keeps its place in the list.
let piecesScroll = 0;

export function openClimbBuilder(options: BuilderOptions): () => void {
  const copy = CUSTOM_CLIMBS.copy.builder;
  const { world } = options;
  const art = world.platforms;
  let climb: Climb = options.climb ?? { version: 1, world: world.id, id: 'custom', name: '', seed: 0, plan: [], platforms: [], walls: [] };
  let made = !!options.climb;
  let floorRows = [...options.floors];
  let treatRows = [...options.treats];
  // Changed by hand since the layout was generated.
  let changed = false;
  let folded = piecesFolded;
  let endTour: (() => void) | null = null;
  const history: Climb[] = [];
  let tool: Tool | null = null;
  let picked: Picked | null = null;
  // The ruler's two: platforms, or trunks (measured from their bottom).
  let measured: Measured[] = [];
  let dragged = false;
  // When a press last picked a piece.
  let pickedAt = 0;
  let closed = false;
  let warning = '';

  if (!document.getElementById('builder-style')) {
    const style = el('style', '', STYLE);
    style.id = 'builder-style';
    document.head.append(style);
  }
  const root = el('div', 'climb-builder');
  const card = el('div', 'cb-card');
  // The banner above the menus (owner, 2026-12-12), away from the pieces and the climb.
  const menus = el('div', 'cb-top');
  if (adsEnabled) menus.style.paddingTop = `calc(${ADS.bannerRoomPx}px + env(safe-area-inset-top, 0px))`;
  showBanner('top');
  const head = el('div', 'cb-head');
  const done = el('button', 'cb-done', copy.done);
  const tryIt = el('button', 'cb-try', copy.tryIt);
  const undo = el('button', '', copy.undo);
  undo.setAttribute('aria-label', copy.undoLabel);
  const help = el('button', 'cb-help', CUSTOM_CLIMBS.copy.guideButton);
  help.setAttribute('aria-label', CUSTOM_CLIMBS.copy.guideLabel);
  head.append(done, tryIt, undo, help);
  const info = el('div', 'cb-info');
  const floorsButton = el('button');
  info.append(floorsButton);
  const hint = el('div', 'cb-hint');
  const view = el('div', 'cb-view');
  const stage = el('div', 'cb-stage');
  const toTop = el('button', 'cb-jump', '⤒');
  toTop.setAttribute('aria-label', copy.toTop);
  const toBottom = el('button', 'cb-jump', '⤓');
  toBottom.setAttribute('aria-label', copy.toBottom);
  const reset = el('button', 'cb-jump', '↺');
  reset.setAttribute('aria-label', copy.reset);
  const more = el('button', 'cb-jump', '⋯');
  more.setAttribute('aria-label', copy.more);
  const jumps = el('div', 'cb-jumps');
  let jumpsOpen = false;
  const showJumps = () => {
    for (const button of [toTop, toBottom, reset]) button.style.display = jumpsOpen ? '' : 'none';
  };
  jumps.append(toTop, toBottom, reset, more);
  showJumps();
  more.addEventListener('click', () => {
    jumpsOpen = !jumpsOpen;
    showJumps();
  });
  const pickBar = el('div', 'cb-pick');
  // The ruler's two platforms can give their gap to the floors above.
  const apply = el('button', 'cb-apply', copy.apply);
  // The ruler says what to do next.
  const helpLine = el('div', 'cb-help-line');
  view.append(stage, jumps, pickBar, apply, helpLine);
  const fold = el('button', 'cb-fold');
  const toolBar = el('div', 'cb-tools');
  menus.append(head, info, hint, toolBar, fold);
  card.append(menus, view);
  root.append(card);
  document.body.append(root);
  // The game underneath must not get these touches.
  for (const type of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'wheel'] as const) root.addEventListener(type, (e) => e.stopPropagation());

  let arts: (Record<'standard' | 'mover' | 'leaf' | 'mushroom' | 'wall' | 'anchor', Art> & Partial<Record<DangerKind, Art>>) | null = null;
  // The dangers this world has art for.
  const dangerArt: Partial<Record<DangerKind, { image: string; box: Rect }>> = {
    punisher: world.storm && { image: world.storm.image, box: world.storm.frames[0] },
    chaser: world.chaser && { image: world.chaser.image, box: world.chaser.frames[0] },
    'pusher-blocker': world.pusher?.arm,
  };
  const dangersHere = DANGER_KINDS.filter((kind) => dangerArt[kind]);
  let top = 0;
  const { scene } = options;
  // Screen px per world px: the running game's.
  const scale = () => (scene.cameras.main.zoom * scene.game.canvas.getBoundingClientRect().width) / scene.scale.width;
  const core = () => options.reachParams.trunkCorePerHeight ?? 0;
  // A branch is set against the screen's edge or a log, nearest where it was put.
  const snap = (next: Climb, index: number, x: number) => (world.platforms.sideAnchor ? snapBranch(next, index, x, world.platforms.sideAnchor, core()) : next);
  const resized = (index: number, steps: number) => {
    const p = climb.platforms[index];
    return snap(resizePlatform(climb, index, steps), index, (p.left + p.right) / 2);
  };

  const close = () => {
    if (closed) return;
    closed = true;
    showBanner();
    endTour?.();
    unbind();
    root.remove();
  };

  const change = (next: Climb) => {
    if (next === climb) return;
    history.push(climb);
    if (history.length > 40) history.shift();
    // The ruler keeps its two through a change that leaves the same platforms.
    if (next.platforms.length !== climb.platforms.length || next.walls.length !== climb.walls.length) measured = [];
    climb = next;
    changed = true;
    options.onChange(climb);
  };

  const tour = () => {
    if (!made || closed) return;
    endTour?.();
    const targets = [floorsButton, view, toolBar, tryIt, done];
    endTour = panelGuide(root, targets.map((target, i) => ({ target, text: CUSTOM_CLIMBS.guide.builder[i] })), HOME.guide, () => noteTour('builder'));
  };

  // How many floors: one number, shared among the stages; ADVANCED sets each stage.
  const askFloors = () => {
    const words = copy.floorsSheet;
    const sheet = el('div', 'cb-sheet');
    const box = el('div', 'cb-box');
    let floors = [...floorRows];
    let treats = [...treatRows];
    const number = (value: number, className = '') => {
      const input = el('input', className);
      input.type = 'number';
      input.inputMode = 'numeric';
      input.value = String(value);
      return input;
    };
    const count = number(totalFloors(floors), 'cb-count');
    const split = el('div', 'cb-small');
    const table = el('div', 'cb-table');
    table.hidden = true;
    table.style.display = 'none';
    const problem = el('div', 'cb-small bad');
    const rows = options.stageNames.map((name, i) => {
      const floorsIn = number(floors[i] ?? 0);
      const read = () => {
        floors[i] = Math.max(0, Math.min(CUSTOM_CLIMBS.maxFloors, Math.round(Number(floorsIn.value) || 0)));
        show(false);
      };
      floorsIn.addEventListener('change', read);
      table.append(el('span', '', name), floorsIn);
      return { floorsIn };
    });
    table.prepend(el('span'), el('span', 'cb-small', CUSTOM_CLIMBS.copy.stageFloors));
    const presets = CUSTOM_CLIMBS.sizes.map((size) => {
      const button = el('button', 'cb-size');
      button.innerHTML = tower(CUSTOM_CLIMBS.sizes.indexOf(size) + 1);
      button.append(el('span', '', CUSTOM_CLIMBS.copy.sizeNames[size.id]), el('span', 'cb-small', CUSTOM_CLIMBS.copy.floors(size.floors)));
      button.addEventListener('click', () => set(size.floors));
      return button;
    });
    const show = (rewrite = true) => {
      const total = totalFloors(floors);
      count.value = String(total);
      if (rewrite)
        rows.forEach((row, i) => {
          row.floorsIn.value = String(floors[i] ?? 0);
        });
      split.textContent = options.stageNames.map((name, i) => `${name} ${floors[i] ?? 0}`).join(' · ');
      presets.forEach((b, i) => b.classList.toggle('on-size', CUSTOM_CLIMBS.sizes[i].floors === total));
      problem.textContent = total < CUSTOM_CLIMBS.minFloors || total > CUSTOM_CLIMBS.maxFloors ? CUSTOM_CLIMBS.copy.floorsRule : '';
      go.disabled = !!problem.textContent;
    };
    const set = (total: number) => {
      ({ floors, treats } = splitFloors(world.tiers, total));
      show();
    };
    count.addEventListener('change', () => set(Number(count.value)));
    const stepper = el('div', 'cb-row');
    const less = el('button', '', '−10');
    const more = el('button', '', '+10');
    held(less, () => set(totalFloors(floors) - CUSTOM_CLIMBS.builder.floorStep));
    held(more, () => set(totalFloors(floors) + CUSTOM_CLIMBS.builder.floorStep));
    stepper.append(less, count, more);
    const sizesRow = el('div', 'cb-row');
    sizesRow.append(...presets);
    const advanced = el('button', '', words.advanced);
    advanced.addEventListener('click', () => {
      table.hidden = !table.hidden;
      table.style.display = table.hidden ? 'none' : '';
    });
    const go = el('button', 'cb-go', `✨ ${words.go}`);
    const generate = () => {
      floorRows = floors;
      treatRows = treats;
      climb = options.generate(floors, treats);
      made = true;
      changed = false;
      history.length = 0;
      picked = null;
      tool = null;
      warning = '';
      sheet.remove();
      render();
      if (!tourSeen('builder')) tour();
    };
    go.addEventListener('click', generate);
    const empty = el('button', '', words.empty);
    empty.addEventListener('click', () => {
      climb = options.empty();
      made = true;
      changed = false;
      history.length = 0;
      picked = null;
      tool = null;
      warning = '';
      sheet.remove();
      render();
      // The pet to the ground, on the new climb.
      scene.restartTestPlay();
    });
    const cancel = el('button', '', made ? words.keep : words.later);
    cancel.addEventListener('click', () => {
      sheet.remove();
      if (made) return;
      close();
      options.onDone();
    });
    box.append(el('h3', '', words.title), stepper, sizesRow, split, advanced, table, problem);
    if (made && (changed || options.edited)) box.append(el('div', 'cb-small bad', CUSTOM_CLIMBS.copy.loseEdits));
    box.append(go, empty, cancel);
    sheet.append(box);
    card.style.position = 'relative';
    card.append(sheet);
    show();
  };

  // A piece's place in world px: its top-left corner and size.
  const put = (node: HTMLElement, left: number, h: number, width: number, height: number) => {
    const k = scale();
    node.style.left = `${left * k}px`;
    node.style.top = `${(top - h) * k}px`;
    node.style.width = `${width * k}px`;
    node.style.height = `${height * k}px`;
  };

  // Tapping picks a piece; dragging moves it. `drop` gets the drag in world px (up is positive).
  const movable = (node: HTMLElement, what: Picked, drop: (dx: number, dh: number) => void) => {
    node.addEventListener('pointerdown', (start) => {
      dragged = false;
      if ((tool === 'mushroom' || tool === 'punisher' || tool === 'chaser' || tool === 'text') && what.type === 'platform') return;
      // With the ruler a tap measures (its click does that) and a drag still moves.
      const ruling = tool === 'ruler';
      const mine = picked?.type === what.type && picked.index === what.index;
      // A trunk is tall: swiping over one scrolls until it is picked (or measured).
      const drags = what.type !== 'wall' || mine || (ruling && isMeasured('wall', what.index));
      if (drags) node.setPointerCapture(start.pointerId);
      let moved = false;
      const move = (e: PointerEvent) => {
        const dx = e.clientX - start.clientX;
        const dy = e.clientY - start.clientY;
        if (Math.hypot(dx, dy) > CUSTOM_CLIMBS.builder.tapPx) moved = true;
        if (!moved || !drags) return;
        node.classList.add('moving');
        node.style.transform = `translate(${dx}px, ${dy}px)`;
        // The distance follows the finger.
        if (ruling && (what.type === 'platform' || what.type === 'wall') && isMeasured(what.type, what.index)) {
          drawRuler({ type: what.type, index: what.index, dx: dx / scale(), dh: -dy / scale() });
        }
      };
      const end = (e: PointerEvent) => {
        node.removeEventListener('pointermove', move);
        node.removeEventListener('pointerup', end);
        node.removeEventListener('pointercancel', end);
        node.style.transform = '';
        if (e.type === 'pointercancel') return;
        warning = '';
        if (moved && !drags) return;
        if (ruling) {
          if (!moved) return;
          dragged = true;
          drop((e.clientX - start.clientX) / scale(), -(e.clientY - start.clientY) / scale());
          picked = null;
          return render();
        }
        picked = what;
        pickedAt = performance.now();
        tool = null;
        if (moved) drop((e.clientX - start.clientX) / scale(), -(e.clientY - start.clientY) / scale());
        render();
      };
      node.addEventListener('pointermove', move);
      node.addEventListener('pointerup', end);
      node.addEventListener('pointercancel', end);
    });
  };

  const measure = (what: Measured) => {
    // The click that ends a drag is not a pick.
    if (dragged) return void (dragged = false);
    if (measured.length === 2) measured = [];
    if (!measured.some((m) => m.type === what.type && m.index === what.index)) measured.push(what);
    warning = '';
    render();
  };
  const isMeasured = (type: Measured['type'], index: number) => measured.some((m) => m.type === type && m.index === index);
  const rectOf = (m: Measured) => {
    if (m.type === 'platform') return climb.platforms[m.index];
    const w = climb.walls[m.index];
    const width = core() * (w.topH - w.bottomH);
    const left = w.faceDir === 1 ? w.faceX - width : w.faceX;
    return { left, right: left + width, h: w.bottomH };
  };
  // The ruler's line, centre to centre, with the distance on it; `drag` is the piece in hand.
  const drawRuler = (drag?: Measured & { dx: number; dh: number }) => {
    stage.querySelectorAll('.cb-rule, .cb-rule-label').forEach((node) => node.remove());
    if (measured.length !== 2) return;
    const k = scale();
    const [one, other] = measured.map((m) => {
      const r = rectOf(m);
      const by = drag && drag.type === m.type && drag.index === m.index ? drag : { dx: 0, dh: 0 };
      return { left: r.left + by.dx, right: r.right + by.dx, h: r.h + by.dh };
    });
    const [from, to] = [one, other].map((r) => ({ x: ((r.left + r.right) / 2) * k, y: (top - r.h) * k }));
    const line = el('div', 'cb-rule');
    line.style.cssText = `left:${from.x}px;top:${from.y - 2}px;width:${Math.hypot(to.x - from.x, to.y - from.y)}px;transform:rotate(${Math.atan2(to.y - from.y, to.x - from.x)}rad);`;
    const d = platformDistance(one, other);
    const label = el('div', 'cb-rule-label', copy.measureLabel(d.gap, d.rise));
    label.style.cssText = `left:${(from.x + to.x) / 2}px;top:${(from.y + to.y) / 2}px;`;
    stage.append(line, label);
    const name = (m: Measured) => (m.type === 'platform' ? `#${m.index + 1}` : copy.tools.wall);
    hint.textContent = copy.measure(name(measured[0]), name(measured[1]), d.gap, d.rise, d.apart);
  };

  // The preset words for a platform.
  const askWords = (index: number, after?: () => void) => {
    const sheet = el('div', 'cb-sheet');
    const box = el('div', 'cb-box');
    const list = el('div', 'cb-phrases');
    const mine = platformWords(climb, index);
    const choose = (id: string | null) => {
      sheet.remove();
      warning = '';
      change(setWords(climb, index, id));
      render();
      after?.();
    };
    for (const [type, title] of Object.entries(copy.wordsTypes)) {
      list.append(el('div', 'cb-small', title));
      for (const phrase of PHRASES.filter((p) => p.type === type)) {
        const button = el('button', phrase.id === mine ? 'on' : '', phrase.text);
        button.addEventListener('click', () => choose(phrase.id));
        list.append(button);
      }
    }
    const cancel = el('button', '', copy.wordsCancel);
    cancel.addEventListener('click', () => sheet.remove());
    box.append(el('h3', '', copy.wordsTitle(index + 1)), list);
    if (mine) {
      const remove = el('button', 'cb-remove', copy.wordsRemove);
      remove.addEventListener('click', () => choose(null));
      box.append(remove);
    }
    box.append(cancel);
    sheet.append(box);
    card.style.position = 'relative';
    card.append(sheet);
  };

  // The picked piece's card (owner, 2026-12-11): each change is made at once, as in the words
  // picker, and ↶ takes it back.
  type Kit = {
    index: number;
    button(label: string, run: () => void, on?: boolean): HTMLElement;
    row(name: string, ...parts: (HTMLElement | string)[]): void;
    steps(name: string, value: number, less: () => void, more: () => void, marks?: string[]): void;
    // The change made, and the piece's number afterwards.
    act(next: Climb, at?: number): void;
    redraw(): void;
  };
  const openCard = (type: Picked['type'], first: number, draw: (kit: Kit) => { title: string; notes?: string[] } | null) => {
    let index = first;
    const sheet = el('div', 'cb-sheet');
    const box = el('div', 'cb-box');
    const button = (label: string, run: () => void, on = false) => {
      const made = el('button', on ? 'on-size' : '', label);
      made.addEventListener('click', run);
      return made;
    };
    const fill = () => {
      const list = el('div', 'cb-props');
      const row = (name: string, ...parts: (HTMLElement | string)[]) => {
        const line = el('div', 'cb-row');
        line.append(...parts);
        list.append(el('span', '', name), line);
      };
      const shown = draw({
        index,
        button,
        row,
        steps: (name, value, less, more, marks = ['−', '+']) => row(name, button(marks[0], less), el('b', '', String(Math.round(value * 10) / 10)), button(marks[1], more)),
        act: (next, at = index) => {
          warning = '';
          change(next);
          index = at;
          picked = { type, index };
          render();
          fill();
        },
        redraw: () => fill(),
      });
      if (!shown) return sheet.remove();
      // The copy is picked, the card closed, so it can be dragged into place.
      const duplicate = () => {
        const made = (type === 'platform' ? duplicatePlatform : type === 'wall' ? duplicateWall : duplicateDanger)(climb, index);
        warning = made.index < 0 ? copy.noCopy : '';
        if (made.index >= 0) {
          change(made.climb);
          picked = { type, index: made.index };
        }
        sheet.remove();
        render();
      };
      // A falling line has its own rules for where it goes: no copy.
      const copies = type === 'line' ? [] : [button(copy.duplicate, duplicate)];
      box.replaceChildren(el('h3', '', shown.title), list, ...(shown.notes ?? []).map((note) => el('div', 'cb-small', note)), ...copies, button(copy.propsClose, () => sheet.remove()));
    };
    sheet.append(box);
    card.style.position = 'relative';
    card.append(sheet);
    fill();
  };

  const askPlatform = (first: number) =>
    openCard('platform', first, ({ index, button, row, steps, act, redraw }) => {
      const p = climb.platforms[index];
      if (!p) return null;
      const names = copy.props;
      const centre = (p.left + p.right) / 2;
      const move = (x: number, h: number) => {
        const moved = movePlatform(climb, index, x, h);
        act(snap(moved.climb, moved.index, x), moved.index);
      };

      if (p.store || p.anchor) row(names.type, p.store ? copy.shop : copy.branch);
      else row(names.type, ...(['standard', 'mover', 'leaf'] as const).map((kind) => button(copy.tools[kind], () => act(setKind(climb, index, kind)), p.kind === kind)));
      steps(names.width, p.right - p.left, () => act(resized(index, -1)), () => act(resized(index, 1)));
      steps(names.height, p.h, () => move(centre, p.h - CUSTOM_CLIMBS.builder.heightStep), () => move(centre, p.h + CUSTOM_CLIMBS.builder.heightStep));
      if (p.anchor) row(names.edge, ...(['left', 'right'] as const).map((side) => button(copy.edges[side], () => move(side === 'left' ? 0 : WORLD_WIDTH, p.h), p.anchor === side)));
      else steps(names.across, p.left, () => move(centre - CUSTOM_CLIMBS.builder.widthStep, p.h), () => move(centre + CUSTOM_CLIMBS.builder.widthStep, p.h), ['◀', '▶']);
      if (p.mover) {
        row(names.moves, ...(['x', 'y'] as const).map((axis) => button(copy.axes[axis], () => p.mover!.axis !== axis && act(turnMover(climb, index)), p.mover!.axis === axis)));
        steps(names.travel, Math.abs(p.mover.range), () => act(resizeTravel(climb, index, -1)), () => act(resizeTravel(climb, index, 1)));
      }
      if (p.kind !== 'leaf' && !p.store) {
        const flip = (want: boolean) => !!p.mushroom !== want && act(toggleMushroom(climb, index, centre));
        row(names.bounce, button(copy.none, () => flip(false), !p.mushroom), button(copy.bounceOn, () => flip(true), !!p.mushroom));
      }
      if (canBehave(p)) row(names.behavior, ...([null, 'falling', 'fading'] as const).map((b) => button(b ? copy.behaviors[b] : copy.none, () => act(setBehavior(climb, index, b)), (p.behavior ?? null) === b)));
      const words = platformWords(climb, index);
      row(names.words, button((words && phraseText(words)) || copy.addWords, () => askWords(index, redraw)));

      const notes: string[] = [];
      const below = climb.platforms[index - 1];
      if (below) {
        const d = platformDistance(below, p);
        notes.push(copy.fromBelow(copy.measureLabel(d.gap, d.rise)));
      }
      if (p.gate) notes.push(copy.needs(copy.gates[p.gate]));
      const waiting = (climb.dangers ?? []).filter((x) => 'platform' in x && x.platform === index + 1).map((x) => copy.tools[x.kind]);
      if (waiting.length) notes.push(copy.waiting(waiting.join(', ')));
      return { title: copy.propsTitle(index + 1), notes };
    });

  const askTrunk = (first: number) =>
    openCard('wall', first, ({ index, button, row, steps, act }) => {
      const w = climb.walls[index];
      if (!w) return null;
      const names = copy.trunk;
      const { trunkStep, buryStep } = CUSTOM_CLIMBS.builder;
      const height = w.topH - w.bottomH;
      const bury = Math.max(0, wallBury(w, core() * height));
      const set = (next: Parameters<typeof setTrunk>[2]) => act(setTrunk(climb, index, next, core()));
      row(names.side, ...(['left', 'right'] as const).map((side) => button(copy.wallSides[side], () => set({ side }), !w.anywhere && wallSide(w) === side)), button(names.free, () => !w.anywhere && set({ side: 'free' }), !!w.anywhere));
      if (w.anywhere) steps(names.across, Math.round(w.faceX), () => set({ across: -CUSTOM_CLIMBS.builder.widthStep }), () => set({ across: CUSTOM_CLIMBS.builder.widthStep }), ['◀', '▶']);
      steps(names.height, height, () => set({ height: height - trunkStep }), () => set({ height: height + trunkStep }));
      steps(names.up, w.bottomH, () => set({ bottomH: w.bottomH - trunkStep }), () => set({ bottomH: w.bottomH + trunkStep }), ['▼', '▲']);
      if (!w.anywhere) steps(names.bury, Math.round(bury * 100), () => set({ bury: bury - buryStep }), () => set({ bury: bury + buryStep }));
      return { title: copy.tools.wall };
    });

  const askDanger = (first: number) =>
    openCard('danger', first, ({ index, button, row, steps, act }) => {
      const d = climb.dangers?.[index];
      if (!d) return null;
      const names = copy.danger;
      const { waitSeconds, waitStep, trunkStep } = CUSTOM_CLIMBS.builder;
      const set = (next: Parameters<typeof setDanger>[2]) => act(setDanger(climb, index, next));
      if (isPusher(d)) {
        row(names.wall, ...(['left', 'right'] as const).map((side) => button(copy.wallSides[side], () => set({ side }), d.side === side)));
        steps(names.height, d.h, () => set({ h: d.h - trunkStep }), () => set({ h: d.h + trunkStep }), ['▼', '▲']);
      } else row(names.waits, ...(['above', 'left', 'right'] as const).map((side) => button(copy.waitSides[side], () => set({ side }), d.side === side)));
      const on = d.trigger.on;
      row(names.trigger, ...DANGER_TRIGGERS.map((next) => button(copy.triggers[next], () => on !== next && set({ trigger: next === 'visible' ? { on: next, seconds: 2 } : { on: next } }), on === next)));
      if (d.trigger.on === 'visible') {
        const seconds = d.trigger.seconds;
        const wait = (to: number) => set({ trigger: { on: 'visible', seconds: Math.min(waitSeconds[1], Math.max(waitSeconds[0], to)) } });
        steps(names.seconds, seconds, () => wait(seconds - waitStep), () => wait(seconds + waitStep));
      }
      return { title: isPusher(d) ? copy.tools[d.kind] : copy.by(copy.tools[d.kind], d.platform) };
    });

  const moveLine = (index: number, h: number) => {
    const moved = moveFallLine(climb, index, h);
    if (moved.problem) warning = copy.lineProblems[moved.problem];
    else change(moved.climb);
  };

  const askLine = (first: number) =>
    openCard('line', first, ({ index, steps, act }) => {
      const line = climb.fallLines?.[index];
      if (!line) return null;
      const { trunkStep } = CUSTOM_CLIMBS.builder;
      const set = (h: number) => {
        const moved = moveFallLine(climb, index, h);
        if (!moved.problem) act(moved.climb, moved.index);
      };
      steps(copy.danger.height, line.h, () => set(line.h - trunkStep), () => set(line.h + trunkStep), ['▼', '▲']);
      return { title: copy.tools[line.kind === 'start' ? 'fallStart' : 'fallStop'] };
    });

  const isPicked = (type: Picked['type'], index: number) => picked?.type === type && picked.index === index;

  function drawStage(): void {
    if (!arts) return;
    const a = arts;
    const k = scale();
    const highest = Math.max(0, ...climb.platforms.map((p) => p.h), ...climb.walls.map((w) => w.topH), ...(climb.fallLines ?? []).map((l) => l.h));
    top = highest + SKY;
    const nodes: HTMLElement[] = [];
    drawnScale = k;

    climb.walls.forEach((w, i) => {
      const [x0, y0, x1, y1] = art.wallbounce.bbox;
      const px = (w.topH - w.bottomH) / (y1 - y0);
      const width = (x1 - x0) * px;
      const inset = (x1 - art.wallbounce.straightEdgeX) * px;
      const left = w.faceDir === 1 ? w.faceX + inset - width : w.faceX - inset;
      const node = el('div', `cb-item cb-wall${isPicked('wall', i) ? ' on' : ''}${isMeasured('wall', i) ? ' measured' : ''}`);
      node.addEventListener('click', () => {
        if (tool === 'ruler') measure({ type: 'wall', index: i });
      });
      put(node, left, w.topH, width, w.topH - w.bottomH);
      const drawing = crop(a.wall, width * k);
      if (w.faceDir === -1) drawing.style.transform = 'scaleX(-1)';
      node.append(drawing);
      movable(node, { type: 'wall', index: i }, (dx, dh) => change(moveWall(climb, i, w.faceX + dx, w.bottomH + dh, core())));
      nodes.push(node);
    });

    const firstPlatform = nodes.length;
    climb.platforms.forEach((p, i) => {
      const width = p.right - p.left;
      const kind = p.anchor && art.sideAnchor ? 'anchor' : p.kind === 'leaf' ? 'leaf' : p.kind === 'mover' ? 'mover' : 'standard';
      const drawing = a[kind];
      const [x0, y0, x1, y1] = drawing.box;
      // Where the walkable surface is inside the box, source px.
      let from: number;
      let to: number;
      let surfaceY: number;
      if (kind === 'leaf') {
        from = x0 + art.temporary.surface[0] * (x1 - x0);
        to = x0 + art.temporary.surface[1] * (x1 - x0);
        surfaceY = art.temporary.collisionTop;
      } else {
        const s = kind === 'anchor' ? art.sideAnchor! : kind === 'mover' ? art.moving : art.standard;
        [from, to] = s.surfaceX;
        surfaceY = s.walkableTop;
      }
      const px = width / (to - from);
      const node = el('div', `cb-item cb-plat${isPicked('platform', i) ? ' on' : ''}${isMeasured('platform', i) ? ' measured' : ''}`);
      const height = Math.max((y1 - surfaceY) * px, 30 / k);
      put(node, p.left, p.h, width, height);
      const picture = crop(drawing, (x1 - x0) * px * k);
      const mirrored = p.anchor === 'right';
      picture.style.left = `${-(mirrored ? x1 - to : from - x0) * px * k}px`;
      picture.style.top = `${-(surfaceY - y0) * px * k}px`;
      if (mirrored) picture.style.transform = 'scaleX(-1)';
      node.append(picture);
      const marks = [String(i + 1), p.store ? '🏪' : '', p.mover ? (p.mover.axis === 'x' ? '↔' : '↕') : '', p.behavior ? '⚠' : ''].filter(Boolean).join(' ');
      node.append(el('span', 'cb-tag', marks));
      movable(node, { type: 'platform', index: i }, (dx, dh) => {
        // The measured two are followed to their new numbers.
        const held = measured.map((m) => (m.type === 'platform' ? climb.platforms[m.index] : null));
        const moved = movePlatform(climb, i, (p.left + p.right) / 2 + dx, p.h + dh);
        change(snap(moved.climb, moved.index, (p.left + p.right) / 2 + dx));
        measured = measured.map((m, n) => (m.type === 'platform' ? { type: m.type, index: held[n] === p ? moved.index : climb.platforms.indexOf(held[n]!) } : m));
        picked = { type: 'platform', index: moved.index };
      });
      node.addEventListener('click', (e) => {
        e.stopPropagation();
        if (tool === 'ruler') return measure({ type: 'platform', index: i });
        if (tool === 'text') return askWords(i);
        // A cloud or bees wait by the platform tapped.
        if (tool === 'punisher' || tool === 'chaser') {
          const next = addDanger(climb, tool, i);
          warning = next === climb ? copy.hasDanger : '';
          change(next);
          return render();
        }
        if (tool !== 'mushroom') return;
        const x = (e.clientX - stage.getBoundingClientRect().left) / k;
        const next = toggleMushroom(climb, i, x);
        warning = next === climb ? copy.noBounce : '';
        change(next);
        render();
      });
      nodes.push(node);
    });

    // A mushroom is picked by itself (to remove it) and slid along its platform.
    climb.platforms.forEach((p, i) => {
      if (!p.mushroom) return;
      const width = p.right - p.left;
      const cap = mushroomWidth(options.reachParams, p, p.mushroom);
      const [mx0, my0, mx1, my1] = a.mushroom.box;
      const height = ((my1 - my0) / (mx1 - mx0)) * cap;
      const x = p.left + p.mushroom.at * width;
      const node = el('div', `cb-item${isPicked('mushroom', i) ? ' on' : ''}`);
      put(node, x - cap / 2, p.h + height, cap, height);
      node.append(crop(a.mushroom, cap * k));
      node.addEventListener('click', (e) => e.stopPropagation());
      movable(node, { type: 'mushroom', index: i }, (dx) => change(toggleMushroom(toggleMushroom(climb, i, x), i, x + dx)));
      nodes.push(node);
    });

    // Words over their platforms; a tap changes them.
    climb.platforms.forEach((p, i) => {
      const id = platformWords(climb, i);
      const t = id && climb.texts?.find((x) => x.text === id && Math.abs(x.h - (p.h + CUSTOM_CLIMBS.builder.words.lift)) <= 1);
      if (!t) return;
      const node = el('button', 'cb-words', phraseText(id) ?? '');
      node.style.left = `${t.x * k}px`;
      node.style.top = `${(top - t.h) * k}px`;
      node.addEventListener('click', (e) => {
        e.stopPropagation();
        askWords(i);
      });
      nodes.push(node);
    });

    (climb.dangers ?? []).forEach((d, i) => {
      const spot = dangerSpot(d, 'platform' in d ? climb.platforms[d.platform - 1] : undefined);
      const drawing = a[d.kind];
      if (!spot || !drawing) return;
      const [x0, y0, x1, y1] = drawing.box;
      if (isPusher(d)) {
        const band = PLACEMENT.rules.pushers.halfBand * 2;
        const reach = pusherArmLength(drawing.box, band / 2);
        const left = d.side === 'left';
        const node = el('div', `cb-item cb-danger cb-pusher${isPicked('danger', i) ? ' on' : ''}`);
        put(node, left ? 0 : WORLD_WIDTH - reach, d.h + spot.height / 2, reach, spot.height);
        const arm = crop(drawing, reach * k);
        arm.style.top = `${((spot.height - band) / 2) * k}px`;
        arm.style.opacity = '0.8';
        // The art's head points right: mirrored out of the right wall, as in a run.
        if (!left) arm.style.transform = 'scaleX(-1)';
        const block = el('div', 'cb-socket');
        block.style.cssText = `${left ? 'left' : 'right'}:0;width:${spot.width * k}px;height:100%;`;
        node.append(arm, block);
        node.addEventListener('click', (e) => e.stopPropagation());
        movable(node, { type: 'danger', index: i }, (dx, dh) => change(moveDanger(climb, i, spot.x + dx, spot.h + dh)));
        // Under the platforms, so its long arm never hides one from a tap.
        nodes.splice(firstPlatform, 0, node);
        return;
      }
      const width = Math.max(spot.width, 44 / k);
      const height = (width * (y1 - y0)) / (x1 - x0);
      const node = el('div', `cb-item cb-danger${isPicked('danger', i) ? ' on' : ''}`);
      put(node, spot.x - width / 2, spot.h + height / 2, width, height);
      const picture = crop(drawing, width * k);
      node.append(picture);
      node.addEventListener('click', (e) => e.stopPropagation());
      movable(node, { type: 'danger', index: i }, (dx, dh) => change(moveDanger(climb, i, spot.x + dx, spot.h + dh)));
      nodes.push(node);
    });

    for (const node of nodes) if (node.classList.contains('cb-wall')) node.addEventListener('click', (e) => e.stopPropagation());

    // The falling lines, across the whole width.
    (climb.fallLines ?? []).forEach((line, i) => {
      const half = 22;
      const node = el('div', `cb-item cb-line ${line.kind}${isPicked('line', i) ? ' on' : ''}`);
      put(node, 0, line.h + half, WORLD_WIDTH, half * 2);
      node.append(el('span', '', copy.lineLabels[line.kind]));
      node.addEventListener('click', (e) => e.stopPropagation());
      movable(node, { type: 'line', index: i }, (_dx, dh) => moveLine(i, line.h + dh));
      nodes.push(node);
    });

    // The picked piece's ⚙: above a platform or danger, and half way up a trunk (it is tall).
    const mine = picked && picked.type !== 'mushroom' ? picked : null;
    const chosen = mine && nodes.find((node) => node.classList.contains('on'));
    if (mine && chosen) {
      const left = parseFloat(chosen.style.left);
      const right = left + parseFloat(chosen.style.width);
      const wallAt = mine.type === 'wall' ? parseFloat(chosen.style.top) + parseFloat(chosen.style.height) / 2 : parseFloat(chosen.style.top) - 52;
      // Beside the end that is inside the screen.
      const x = right > stage.offsetWidth - 30 ? Math.max(left, 0) - 28 : right - 16;
      const cog = el('button', 'cb-cog', copy.propsButton);
      cog.setAttribute('aria-label', copy.propsLabel);
      cog.style.left = `${Math.max(2, Math.min(x, stage.offsetWidth - 46))}px`;
      cog.style.top = `${wallAt}px`;
      cog.addEventListener('click', (e) => {
        e.stopPropagation();
        (mine.type === 'platform' ? askPlatform : mine.type === 'wall' ? askTrunk : mine.type === 'line' ? askLine : askDanger)(mine.index);
      });
      nodes.push(cog);
    }

    stage.style.width = `${WORLD_WIDTH * k}px`;
    stage.style.height = `${top * k}px`;
    stage.replaceChildren(...nodes);
    follow();
    drawRuler();
  }

  function drawBars(): void {
    const mine = picked;
    const buttons: HTMLElement[] = [];
    const press = (label: string, act: () => void, className = '') => {
      const button = el('button', className, label);
      button.addEventListener('click', () => {
        warning = '';
        act();
        render();
      });
      buttons.push(button);
    };
    if (mine) {
      if (mine.type === 'platform') press(copy.jumpHere, () => void scene.teleportTo(mine.index + 1), 'cb-jumphere');
      press(copy.remove, () => {
        if (mine.type === 'wall') change(removeWall(climb, mine.index));
        else if (mine.type === 'danger') change(removeDanger(climb, mine.index));
        else if (mine.type === 'line') change(removeFallLine(climb, mine.index));
        else if (mine.type === 'mushroom') change(toggleMushroom(climb, mine.index, climb.platforms[mine.index].left));
        else {
          const next = removePlatform(climb, mine.index);
          change(next);
        }
        picked = null;
      }, 'cb-remove');
      if (mine.type === 'platform') {
        press(copy.smaller, () => change(resized(mine.index, -1)));
        press(copy.wider, () => change(resized(mine.index, 1)));
        if (climb.platforms[mine.index]?.mover) press(copy.turn, () => change(turnMover(climb, mine.index)));
      }
    }
    pickBar.replaceChildren(...buttons);
    pickBar.hidden = !buttons.length;
    pickBar.style.display = buttons.length ? '' : 'none';
    // Under the picked piece's bar.
    jumps.style.top = `${(buttons.length ? pickBar.offsetHeight : 0) + 6}px`;
    toolBar.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.tool === tool));
    undo.disabled = !history.length;
    toolBar.style.display = folded ? 'none' : '';
    if (!folded) toolBar.scrollTop = piecesScroll;
    fold.textContent = folded ? copy.showPieces(tool ? copy.tools[tool] : '') : copy.hidePieces;
    fold.classList.toggle('on', folded && !!tool);
    apply.style.display = tool === 'ruler' && measured.length === 2 && measured.every((m) => m.type === 'platform') ? '' : 'none';
    helpLine.textContent = measured.length ? copy.measureHelpSecond : copy.measureHelp;
    helpLine.style.display = tool === 'ruler' && measured.length < 2 ? '' : 'none';
    // Too short to publish: nothing to try yet.
    const short = Math.max(0, CUSTOM_CLIMBS.minFloors - climb.platforms.length);
    tryIt.disabled = !made || short > 0;
    floorsButton.textContent = copy.floorsChip(climb.platforms.length);
    const cleared = made && options.clearedKey === layoutKey(climb);
    hint.textContent = warning || (tool === 'ruler' ? (measured.length === 2 ? hint.textContent : '') : tool === 'text' ? copy.hintText : tool === 'mushroom' ? copy.hintBounce : tool === 'punisher' || tool === 'chaser' ? copy.hintByLedge : tool === 'pusher-blocker' ? copy.hintPusher : tool === 'fallStart' ? copy.hintFallStart : tool === 'fallStop' ? copy.hintFallStop : tool ? copy.hintPlace : mine ? copy.hintPicked : (short ? copy.hintShort(short) : cleared ? copy.hintCleared : copy.hint));
    hint.className = `cb-hint${warning ? ' bad' : cleared && !tool && !mine ? ' good' : ''}`;
  }

  // The level rebuilt around the pet after a change, the pet back on its platform if it moved.
  let shown = climb;
  const showInGame = () => {
    if (climb === shown) return;
    const standing = scene.standingFloor;
    const before = shown.platforms[standing - 1];
    shown = climb;
    scene.reloadClimb(withWords(climb));
    const now = climb.platforms[standing - 1];
    if (standing > 0 && (!now || !before || now.h !== before.h || now.left !== before.left || now.right !== before.right)) scene.teleportTo(Math.min(standing, climb.platforms.length));
  };

  function render(): void {
    if (closed) return;
    showInGame();
    drawStage();
    drawBars();
  }

  const place = (x: number, h: number) => {
    warning = '';
    if (tool === 'standard' || tool === 'mover' || tool === 'leaf') {
      const added = addPlatform(climb, tool, x, h);
      if (added.index < 0) warning = copy.tooMany(CUSTOM_CLIMBS.maxFloors);
      else change(added.climb);
    } else if (tool === 'branch') {
      const added = addBranch(climb, x, h);
      if (added.index < 0) warning = copy.tooMany(CUSTOM_CLIMBS.maxFloors);
      else change(snap(added.climb, added.index, x));
    } else if (tool === 'wall') change(addWall(climb, x, h, core()).climb);
    else if (tool === 'pusher-blocker') change(addPusher(climb, x, h));
    else if (isFallTool(tool)) {
      const added = addFallLine(climb, FALL_TOOLS[tool], h);
      if (added.problem) warning = copy.lineProblems[added.problem];
      else change(added.climb);
    }
    else if (tool !== 'mushroom' && !isDanger(tool)) picked = null;
    render();
  };

  // The handles stay over the game as its camera moves, and end above the controls.
  let drawnScale = 0;
  function follow(): void {
    const canvas = scene.game.canvas.getBoundingClientRect();
    const px = canvas.width / scene.scale.width;
    const controls = scene.controlsTop;
    view.style.marginBottom = controls === null ? '0px' : `${Math.max(0, canvas.height - controls * px + 44)}px`;
    const box = view.getBoundingClientRect();
    const cam = scene.cameras.main;
    stage.style.left = `${canvas.left - box.left + (cam.x + (0 - cam.worldView.x) * cam.zoom) * px}px`;
    stage.style.top = `${canvas.top - box.top + (cam.y + (scene.baseY - top - cam.worldView.y) * cam.zoom) * px}px`;
    // The pause menu and the store take the screen.
    root.style.visibility = scene.physics.world.isPaused ? 'hidden' : '';
  }
  const frame = () => {
    if (drawnScale && Math.abs(scale() - drawnScale) > 0.001) drawStage();
    else follow();
  };
  // A press on the sky: a tap places (or lets go), a swipe looks around until a control is used.
  let swipe: { id: number; x: number; y: number; last: number; moved: boolean } | null = null;
  const down = (pointer: Phaser.Input.Pointer) => {
    if (scene.touchHit(pointer.x, pointer.y)) return scene.setLooking(false);
    if (scene.physics.world.isPaused) return;
    swipe = { id: pointer.id, x: pointer.x, y: pointer.y, last: pointer.y, moved: false };
  };
  const move = (pointer: Phaser.Input.Pointer) => {
    if (!swipe || pointer.id !== swipe.id) return;
    const px = scene.game.canvas.getBoundingClientRect().width / scene.scale.width;
    if (Math.hypot(pointer.x - swipe.x, pointer.y - swipe.y) * px > CUSTOM_CLIMBS.builder.tapPx) swipe.moved = true;
    if (!swipe.moved) return;
    scene.setLooking(true);
    scene.cameras.main.scrollY = Math.min(scene.cameras.main.scrollY - (pointer.y - swipe.last) / scene.cameras.main.zoom, scene.baseY - 300);
    swipe.last = pointer.y;
  };
  const up = (pointer: Phaser.Input.Pointer) => {
    if (!swipe || pointer.id !== swipe.id) return;
    const { moved } = swipe;
    swipe = null;
    if (moved) return;
    const at = scene.cameras.main.getWorldPoint(pointer.x, pointer.y);
    place(at.x, scene.baseY - at.y);
  };
  scene.input.on('pointerdown', down);
  scene.input.on('pointermove', move);
  scene.input.on('pointerup', up);
  scene.events.on('postupdate', frame);
  function unbind(): void {
    scene.input.off('pointerdown', down);
    scene.input.off('pointermove', move);
    scene.input.off('pointerup', up);
    scene.events.off('postupdate', frame);
  }
  // A tap anywhere but a piece or a button lets the picked one go.
  card.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    // A button the card's refill has already replaced is no longer in the page.
    if (!picked || performance.now() - pickedAt < CUSTOM_CLIMBS.builder.clickAfterPickMs || !target.isConnected || target.closest('button, .cb-item, .cb-pick, .cb-sheet')) return;
    picked = null;
    warning = '';
    render();
  });
  done.addEventListener('click', () => {
    close();
    options.onDone();
  });
  help.addEventListener('click', tour);
  toolBar.addEventListener('scroll', () => {
    if (toolBar.clientHeight) piecesScroll = toolBar.scrollTop;
  });
  fold.addEventListener('click', () => {
    folded = !folded;
    piecesFolded = folded;
    drawBars();
  });
  apply.addEventListener('click', () => {
    const [one, other] = measured.map((m) => m.index);
    const high = Math.max(one, other);
    const next = applyGap(climb, one, other);
    if (next === climb) {
      warning = high >= climb.platforms.length - 1 ? copy.applyNothing : copy.applyLevel;
      return drawBars();
    }
    const d = platformDistance(climb.platforms[Math.min(one, other)], climb.platforms[high]);
    const sheet = el('div', 'cb-sheet');
    const box = el('div', 'cb-box');
    const yes = el('button', 'cb-go', copy.applyYes);
    const no = el('button', '', copy.applyNo);
    no.addEventListener('click', () => sheet.remove());
    yes.addEventListener('click', () => {
      sheet.remove();
      change(next);
      warning = copy.applied;
      render();
    });
    box.append(el('h3', '', copy.applyTitle), el('div', '', copy.applyWhat(high + 1, climb.platforms.length - high - 1, Math.max(0, d.gap), d.rise)), el('div', 'cb-small', copy.applyUndo), yes, no);
    sheet.append(box);
    card.style.position = 'relative';
    card.append(sheet);
  });
  floorsButton.addEventListener('click', askFloors);
  tryIt.addEventListener('click', () => {
    close();
    options.onTry(climb);
  });
  undo.addEventListener('click', () => {
    const last = history.pop();
    if (!last) return;
    climb = last;
    picked = null;
    warning = '';
    options.onChange(climb);
    render();
  });
  // The pet to the top floor, or back to the first.
  toTop.addEventListener('click', () => void scene.teleportTo(climb.platforms.length));
  toBottom.addEventListener('click', () => void scene.teleportTo(1));
  // The pet and the designer afresh from the ground; the climb keeps its changes.
  reset.addEventListener('click', () => scene.restartTestPlay());

  void Promise.all([
    picture(art.standard.image),
    picture(art.moving.image),
    picture(art.temporary.image),
    picture(art.bouncy.image),
    picture(art.wallbounce.image),
    picture((art.sideAnchor ?? art.standard).image),
    ...dangersHere.map((kind) => picture(dangerArt[kind]!.image)),
  ]).then(([standard, mover, leaf, mushroom, wall, anchor, ...dangers]) => {
    if (closed) return;
    arts = {
      standard: { ...standard, box: art.standard.bbox },
      mover: { ...mover, box: art.moving.bbox },
      leaf: { ...leaf, box: art.temporary.frames[0] },
      mushroom: { ...mushroom, box: art.bouncy.frames[0] },
      wall: { ...wall, box: art.wallbounce.bbox },
      anchor: { ...anchor, box: (art.sideAnchor ?? art.standard).bbox },
    };
    dangersHere.forEach((kind, i) => (arts![kind] = { ...dangers[i], box: dangerArt[kind]!.box }));
    const pieces = PIECES.filter((kind) => kind !== 'branch' || art.sideAnchor);
    for (const kind of [...pieces, ...dangersHere, 'fallStart' as const, 'fallStop' as const, 'text' as const, 'ruler' as const]) {
      const button = el('button', isDanger(kind) ? 'danger-tool' : '');
      button.dataset.tool = kind;
      const icon = el('i');
      if (kind === 'ruler' || kind === 'text') {
        icon.textContent = kind === 'ruler' ? '📏' : '💬';
        icon.style.cssText = 'font-size:24px;line-height:30px;text-align:center;';
      } else if (isFallTool(kind)) {
        icon.className = `cb-line-icon ${FALL_TOOLS[kind]}`;
      } else {
        const drawing = arts[kind === 'branch' ? 'anchor' : kind]!;
        const [x0, y0, x1, y1] = drawing.box;
        const width = Math.min(40, (30 * (x1 - x0)) / (y1 - y0));
        const small = crop(drawing, width);
        small.style.left = `${(40 - width) / 2}px`;
        small.style.top = `${(30 - (width * (y1 - y0)) / (x1 - x0)) / 2}px`;
        icon.append(small);
      }
      button.append(icon, el('span', '', copy.tools[kind]));
      button.addEventListener('click', () => {
        warning = '';
        measured = [];
        tool = tool === kind ? null : kind;
        picked = null;
        render();
      });
      toolBar.append(button);
    }
    render();
    if (!made || options.askFirst) askFloors();
    else if (!tourSeen('builder')) tour();
  });

  return close;
}
