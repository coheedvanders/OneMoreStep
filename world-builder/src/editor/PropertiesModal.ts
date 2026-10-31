import { endlessTier, type GateKind, type PlatformBehavior } from '../../../shared/src/levels/climb';
import { el, Modal, numberInput } from './editorDom';
import { BOUNCE_WIDTH, DANGER_NAMES, FALL_LINE_NAMES, WALL_BURY, editorModel, editorWorld, TYPE_NAMES, typeNameOf, typePatch, type TypeName } from './editorModel';
import { MUSHROOM } from '../../../game/src/config/platformConfig';
import { wallShape } from '../../../game/src/platforms/WallBounceSurface';
import { anchoredFace, wallBury, wallCentre, wallSide, type WallSide } from '../../../shared/src/levels/wallAnchor';
import { DANGER_TRIGGERS, isPusher, placeableSidesFor, type DangerKind, type DangerSide, type DangerTrigger, type DangerTriggerOn } from '../../../shared/src/levels/dangers';
import { TEXT_FONTS } from '../../../game/src/ui/textFonts';

// A platform's, wallbounce's or treat's properties in a modal (owner, 2026-10-24: double-click
// it, in the World Generator view or while test-playing). It edits the selection through
// the World Generator's model (so the draft keeps every change) and redraws after each.
// It replaced the panel's Selected section.

const tierLabel = (id: string) => editorWorld().tiers.find((t) => t.id === id)?.name ?? id;
// What a gate platform needs (placement rules).
const GATE_LABELS: Record<GateKind, string> = { momentum: 'needs a momentum jump', skill: "needs the pet's skill", doubleJump: 'needs a double jump (and the skill)', wall: 'needs the wall bounce' };

export interface PropertiesActions {
  // Play from a platform (the World Generator view only).
  playFrom?: (platformNumber: number) => void;
  // Put the pet on a platform at once (a test-play only).
  jumpHere?: (platformNumber: number) => void;
  // After each change (a test-play rebuilds the level).
  edited?: () => void;
  closed?: () => void;
}

export class PropertiesModal {
  private readonly modal: Modal;
  private readonly unsubscribe: () => void;

  constructor(private readonly actions: PropertiesActions) {
    this.modal = new Modal('editor-props', () => this.actions.closed?.(), 40);
    this.unsubscribe = editorModel.subscribe(() => {
      if (this.modal.isOpen) this.render();
    });
  }

  get isOpen(): boolean {
    return this.modal.isOpen;
  }

  // Open for the current selection (select it first).
  open(): void {
    this.render();
    this.modal.open();
  }

  close(): void {
    this.modal.close();
  }

  destroy(): void {
    this.unsubscribe();
    this.modal.destroy();
  }

  private edited(): void {
    this.actions.edited?.();
  }

  private render(): void {
    const sel = editorModel.selected;
    if (!sel) return this.modal.close();
    if (sel.type === 'wall') return this.renderWall(sel.index);
    if (sel.type === 'treat') return this.renderTreat(sel.index);
    if (sel.type === 'text') return this.renderText(sel.index);
    if (sel.type === 'danger') return this.renderDanger(sel.index);
    if (sel.type === 'fallLine') return this.renderFallLine(sel.index);
    // A bounce's properties are its platform's (Bounce on it, Bounce at %).
    this.renderPlatform(sel.index);
  }

  private renderPlatform(index: number): void {
    const p = editorModel.climb.platforms[index];
    if (!p) return this.modal.close();
    const n = index + 1;
    const where = editorModel.rangeAt(index);
    const editable = editorModel.isEditable(index);
    const update = (patch: Parameters<typeof editorModel.updatePlatform>[1]) => {
      editorModel.updatePlatform(index, patch);
      this.edited();
    };
    const kind = el('select', { disabled: !editable });
    for (const t of TYPE_NAMES) kind.append(el('option', { value: t, textContent: t, selected: t === typeNameOf(p) }));
    kind.addEventListener('change', () => update(typePatch(p, kind.value as TypeName)));
    const width = numberInput(p.right - p.left, (v) => {
      const c = (p.left + p.right) / 2;
      const w = Math.max(60, v);
      update({ left: Math.round(c - w / 2), right: Math.round(c + w / 2) });
    }, 5);
    const x = numberInput((p.left + p.right) / 2, (v) => {
      const half = (p.right - p.left) / 2;
      update({ left: Math.round(v - half), right: Math.round(v + half) });
    }, 5);
    const h = numberInput(p.h, (v) => update({ h: Math.round(v) }), 5);
    // A standard platform or a mover can carry a bounce (owner, 2026-10-28: the bounce is an
    // object of its own; the toolbox's Bounce puts it on a platform).
    const canCarry = editorModel.bounceHostProblem(index) === null;
    const mushroom = el('input', { type: 'checkbox', checked: !!p.mushroom, disabled: !editable || (!p.mushroom && !canCarry) });
    mushroom.addEventListener('change', () => update({ mushroom: mushroom.checked ? { at: 0.5 } : undefined }));
    const at = numberInput((p.mushroom?.at ?? 0.65) * 100, (v) => update({ mushroom: { ...p.mushroom, at: Math.min(0.9, Math.max(0.1, v / 100)) } }), 5);
    // Its size (owner, 2026-10-28): the cap's width, px (until resized, half the platform's).
    const bounceWidth = numberInput(p.mushroom?.width ?? Math.round((p.right - p.left) * MUSHROOM.capOfHostSurface), (v) => update({ mushroom: { at: p.mushroom?.at ?? 0.5, width: Math.round(Math.min(BOUNCE_WIDTH[1], Math.max(BOUNCE_WIDTH[0], v))) } }), 5);
    // Falling or fading (phase B): plain standard platforms only.
    const behavior = el('select', { disabled: !editable || p.kind !== 'standard' || !!p.mushroom || !!p.store || !!p.mover });
    for (const [v, label] of [['', 'none'], ['falling', 'falling'], ['fading', 'fading']] as const) behavior.append(el('option', { value: v, textContent: label, selected: (p.behavior ?? '') === v }));
    behavior.addEventListener('change', () => update({ behavior: (behavior.value || undefined) as PlatformBehavior | undefined }));
    const rows: Node[] = [
      el('div', { className: 'muted' }, where ? tierLabel(where.tier) : endlessTier(editorWorld().tiers).name),
      ...(p.gate ? [el('div', { className: 'muted', textContent: `Gate: ${GATE_LABELS[p.gate]}` })] : []),
      ...editorModel.issuesFor(n).map((i) => el('div', { className: i.severity, textContent: i.message })),
      el('div', { className: 'row' }, 'Type', kind),
      el('div', { className: 'row' }, 'Centre x', x, 'Height', h),
      el('div', { className: 'row' }, 'Width', width, el('span', { className: 'muted' }, 'or drag its ends')),
      ...(canCarry || p.mushroom ? [el('label', { className: 'row' }, mushroom, 'Bounce on it')] : []),
      ...(p.mushroom ? [el('div', { className: 'row' }, 'Bounce at %', at, 'Bounce width', bounceWidth)] : []),
      el('div', { className: 'row', title: 'Falling: drops after you land. Fading: fades out and back in.' }, 'Behaviour', behavior),
    ];
    if (p.anchor) {
      const side = el('select', { disabled: !editable });
      for (const s of ['left', 'right'] as const) side.append(el('option', { value: s, textContent: `${s} edge`, selected: s === p.anchor }));
      side.addEventListener('change', () => update({ anchor: side.value as 'left' | 'right' }));
      rows.push(el('div', { className: 'row' }, 'Grows from the', side), el('div', { className: 'muted' }, 'A side anchor stays flush with its edge; its width sets how far it reaches.'));
    }
    if (p.kind === 'mover' && p.mover) {
      const axis = el('select', { disabled: !editable });
      for (const a of ['x', 'y'] as const) axis.append(el('option', { value: a, textContent: a === 'x' ? 'sideways' : 'up/down', selected: a === p.mover.axis }));
      axis.addEventListener('change', () => update({ mover: { axis: axis.value as 'x' | 'y', range: p.mover!.range } }));
      const range = numberInput(p.mover.range, (v) => update({ mover: { axis: p.mover!.axis, range: Math.round(v) } }), 10);
      rows.push(el('div', { className: 'row' }, 'Moves', axis, 'by', range, el('span', { className: 'muted' }, 'px (+ right / up)')));
    }
    const buttons: Node[] = [];
    if (this.actions.playFrom) {
      const play = el('button', { textContent: `▶ Play from #${n}` });
      play.addEventListener('click', () => {
        this.modal.close();
        this.actions.playFrom?.(n);
      });
      buttons.push(play);
    }
    if (this.actions.jumpHere) {
      const jump = el('button', { textContent: '⤒ Jump here', title: 'Put the pet on this platform' });
      jump.addEventListener('click', () => this.actions.jumpHere?.(n));
      buttons.push(jump);
    }
    const addWall = el('button', { className: 'secondary', textContent: '+ Wallbounce here', disabled: !editable });
    addWall.title = 'Add a wallbounce at this height (manual ranges only)';
    addWall.addEventListener('click', () => {
      editorModel.addWall(index);
      this.edited();
    });
    const remove = el('button', { className: 'danger', textContent: 'Delete platform', disabled: !editable });
    remove.addEventListener('click', () => {
      editorModel.removePlatform(index);
      this.edited();
      this.modal.close();
    });
    rows.push(el('div', { className: 'row' }, ...buttons, addWall, remove));
    this.modal.setContent(`Platform #${n}`, ...rows);
    if (!editable) for (const input of this.modal.card.querySelectorAll('input, select')) (input as HTMLInputElement).disabled = true;
  }

  // Free text (owner, 2026-10-26): what it says, its font (one of five), size, angle,
  // colour and place; drag it to move it.
  private renderText(index: number): void {
    const t = editorModel.climb.texts?.[index];
    if (!t) return this.modal.close();
    const update = (patch: Partial<typeof t>) => {
      editorModel.updateText(index, patch);
      this.edited();
    };
    const words = el('input', { type: 'text', value: t.text });
    words.addEventListener('change', () => update({ text: words.value || 'Text' }));
    const font = el('select');
    for (const f of TEXT_FONTS) {
      const option = el('option', { value: f.id, textContent: f.label, selected: f.id === t.font });
      option.style.fontFamily = f.family;
      option.style.fontWeight = String(f.weight);
      font.append(option);
    }
    font.addEventListener('change', () => update({ font: font.value }));
    const color = el('input', { type: 'color', value: t.color });
    color.addEventListener('change', () => update({ color: color.value }));
    const remove = el('button', { className: 'danger', textContent: 'Delete text' });
    remove.addEventListener('click', () => {
      editorModel.removeText(index);
      this.edited();
      this.modal.close();
    });
    this.modal.setContent(
      'Text',
      el('label', {}, 'Text', words),
      el('div', { className: 'row' }, 'Font', font, 'Colour', color),
      el('div', { className: 'row' }, 'Size', numberInput(t.size, (v) => update({ size: v }), 2), 'Angle °', numberInput(t.angle, (v) => update({ angle: v }), 5)),
      el('div', { className: 'row' }, 'x', numberInput(t.x, (v) => update({ x: v }), 5), 'height', numberInput(t.h, (v) => update({ h: v }), 5)),
      el('div', { className: 'muted' }, 'Drag the text to move it.'),
      el('div', { className: 'row' }, remove),
    );
  }

  // A falling line (owner, 2026-10-30): its height; what it does.
  private renderFallLine(index: number): void {
    const l = editorModel.climb.fallLines?.[index];
    if (!l) return this.modal.close();
    const remove = el('button', { className: 'danger', textContent: `Delete ${FALL_LINE_NAMES[l.kind].toLowerCase()}` });
    remove.addEventListener('click', () => {
      editorModel.removeFallLine(index);
      this.edited();
      this.modal.close();
    });
    this.modal.setContent(
      `${FALL_LINE_NAMES[l.kind]} line`,
      el('div', { className: 'row' }, 'Height', numberInput(l.h, (v) => {
        editorModel.updateFallLine(index, v);
        this.edited();
      }, 5)),
      el('div', { className: 'muted' }, l.kind === 'start'
        ? 'Once the pet passes it, "Platforms starting falling. . ." shows and the platforms from it up fall away behind the pet, up to the next Falling stop. Deleting it deletes that stop too.'
        : 'The platforms from it up stop falling (a breathing room), until the next Falling start.'),
      el('div', { className: 'muted' }, 'Lines go start, stop, start, stop from the bottom up. With any line, the automatic start at #300 is off for this climb (the endless random floors keep it).'),
      el('div', { className: 'row' }, remove),
    );
  }

  private renderTreat(index: number): void {
    const t = editorModel.climb.treats?.[index];
    if (!t) return this.modal.close();
    const editable = editorModel.isTreatEditable(index);
    const update = (patch: Partial<typeof t>) => {
      editorModel.updateTreat(index, patch);
      this.edited();
    };
    const remove = el('button', { className: 'danger', textContent: 'Delete treat', disabled: !editable });
    remove.addEventListener('click', () => {
      editorModel.removeTreat(index);
      this.edited();
      this.modal.close();
    });
    const rows: Node[] = [el('div', { className: 'muted' }, editable ? 'Hand-placed (manual range).' : 'Generated (auto range): Generate redoes it.')];
    if (editable) rows.push(el('div', { className: 'row' }, 'x', numberInput(t.x, (v) => update({ x: v }), 5), 'height', numberInput(t.h, (v) => update({ h: v }), 5)));
    rows.push(el('div', { className: 'row' }, remove));
    this.modal.setContent('Treat', ...rows);
  }

  // A danger (owner, 2026-10-28): what it is, which side of its platform it waits on, and
  // what sets it off. Once set off it acts by its kind: the storm strikes the platform
  // once, the bees chase once, the pusher keeps pushing.
  private renderDanger(index: number): void {
    const d = editorModel.climb.dangers?.[index];
    if (!d) return this.modal.close();
    const update = (patch: Parameters<typeof editorModel.updateDanger>[1]) => {
      editorModel.updateDanger(index, patch);
      this.edited();
      this.render();
    };
    const kind = el('select');
    for (const k of ['punisher', 'chaser', 'pusher-blocker'] as DangerKind[]) kind.append(el('option', { value: k, textContent: DANGER_NAMES[k], selected: k === d.kind }));
    kind.addEventListener('change', () => update({ kind: kind.value as DangerKind }));
    const side = el('select');
    const pusher = isPusher(d);
    // Anywhere (owner, 2026-10-31): a cloud or bees free of the side rule, at its own spot.
    for (const s of placeableSidesFor(d.kind)) side.append(el('option', { value: s, textContent: s === 'above' ? 'above it' : s === 'anywhere' ? 'anywhere' : pusher ? `${s} wall` : `${s} side`, selected: s === d.side }));
    side.addEventListener('change', () => update({ side: side.value as DangerSide }));
    // A pusher's height (owner, 2026-10-31: placeable anywhere, like a side anchor).
    const height = pusher ? numberInput(d.h, (v) => update({ h: Math.round(v) }), 5) : null;
    const free = !pusher && d.side === 'anywhere' ? d : null;
    const across = free ? numberInput(free.x ?? 0, (v) => update({ x: Math.round(v) }), 5) : null;
    const up = free ? numberInput(free.h ?? 0, (v) => update({ h: Math.round(v) }), 5) : null;
    const names: Record<DangerTriggerOn, string> = { visible: 'time visible', passed: 'passed through', touched: 'platform touched', collision: 'collision' };
    const trigger = el('select');
    for (const t of DANGER_TRIGGERS) trigger.append(el('option', { value: t, textContent: names[t], selected: t === d.trigger.on }));
    trigger.addEventListener('change', () => {
      const on = trigger.value as DangerTriggerOn;
      update({ trigger: (on === 'visible' ? { on, seconds: 2 } : { on }) as DangerTrigger });
    });
    const seconds = d.trigger.on === 'visible' ? numberInput(d.trigger.seconds, (v) => update({ trigger: { on: 'visible', seconds: Math.max(0, Math.round(v * 10) / 10) } }), 0.5) : null;
    if (seconds) seconds.step = '0.5';
    const help: Record<DangerTriggerOn, string> = pusher
      ? {
          visible: 'once it has been on screen this many seconds',
          passed: "once the pet's feet are above its base",
          touched: 'once the pet lands on a platform its arm sweeps',
          collision: 'once the pet touches its base',
        }
      : {
          visible: 'once it has been on screen this many seconds',
          passed: 'once the pet stands on a floor above its platform',
          touched: 'once the pet lands on its platform',
          collision: 'once the pet, on its platform, touches it',
        };
    const remove = el('button', { className: 'danger', textContent: `Delete ${DANGER_NAMES[d.kind].toLowerCase()}` });
    remove.addEventListener('click', () => {
      editorModel.removeDanger(index);
      this.edited();
      this.modal.close();
    });
    this.modal.setContent(
      pusher ? `${DANGER_NAMES[d.kind]} in the ${d.side} wall` : `${DANGER_NAMES[d.kind]} by #${d.platform}`,
      el('div', { className: 'row' }, 'Danger', kind, 'Waits', side, ...(height ? ['Height', height] : [])),
      ...(across && up ? [el('div', { className: 'row' }, 'X', across, 'Height', up), el('div', { className: 'muted' }, `Its centre. It still belongs to #${free?.platform} (its trigger; the storm strikes there): drag it to move it anywhere.`)] : []),
      el('div', { className: 'row' }, 'Trigger', trigger, ...(seconds ? [seconds, 'sec'] : [])),
      el('div', { className: 'muted' }, `Sets off ${help[d.trigger.on]}. Then: ${d.kind === 'punisher' ? 'the cloud gathers over its platform and strikes it once (a trap for a few seconds)' : d.kind === 'chaser' ? 'a bee flies out and chases the pet once' : 'its arm comes out of the wall and keeps pushing'}.`),
      ...(d.generated ? [el('div', { className: 'muted' }, 'Generated: changing it makes it hand-placed.')] : []),
      el('div', { className: 'row' }, remove),
    );
  }

  private renderWall(index: number): void {
    const w = editorModel.climb.walls[index];
    if (!w) return this.modal.close();
    if (!editorModel.isWallEditable(index)) {
      return this.modal.setContent(
        `Wallbounce ${index + 1}`,
        el('div', { className: 'muted' }, "An auto range's wall-bounce gate (generated): regenerate to change."),
        el('div', {}, `Face x ${w.faceX}, facing ${w.faceDir < 0 ? 'left' : 'right'}, height ${w.bottomH} to ${w.topH}`),
      );
    }
    const update = (patch: Parameters<typeof editorModel.updateWall>[1]) => {
      editorModel.updateWall(index, patch);
      this.edited();
    };
    // On a side, its face into the playable area (owner, 2026-10-28): the side, how much of
    // it is buried in the edge, and its size (height). Or anywhere (owner, 2026-10-31: free
    // of the side rule): its middle's X instead of the bury.
    const corePer = wallShape().corePerHeight;
    const core = corePer * (w.topH - w.bottomH);
    const bury = Math.max(0, Math.round(wallBury(w, core) * 100));
    const free = !!w.anywhere;
    const side = el('select');
    for (const v of ['left', 'right'] as const) side.append(el('option', { value: v, textContent: `${v} side`, selected: !free && wallSide(w) === v }));
    side.append(el('option', { value: 'anywhere', textContent: 'anywhere', selected: free }));
    side.addEventListener('change', () =>
      update(side.value === 'anywhere' ? { anywhere: true } : { anywhere: undefined, faceX: anchoredFace(side.value as WallSide, core, Math.min(WALL_BURY[1], Math.max(WALL_BURY[0], bury / 100))).faceX }),
    );
    const across = numberInput(Math.round(wallCentre(w, core)), (v) => update({ centreX: Math.round(v) }), 5);
    const buried = numberInput(bury, (v) => update({ faceX: anchoredFace(wallSide(w), core, Math.min(WALL_BURY[1], Math.max(WALL_BURY[0], v / 100))).faceX }), 5);
    const height = numberInput(w.topH - w.bottomH, (v) => update({ topH: w.bottomH + Math.max(150, Math.round(v)) }), 10);
    const remove = el('button', { className: 'danger', textContent: 'Delete wallbounce' });
    remove.addEventListener('click', () => {
      editorModel.removeWall(index);
      this.edited();
      this.modal.close();
    });
    this.modal.setContent(
      `Wallbounce ${index + 1}`,
      free
        ? el('div', { className: 'row' }, 'On the', side, 'X (its middle)', across)
        : el('div', { className: 'row' }, 'On the', side, 'Buried %', buried, el('span', { className: 'muted' }, `(0–${WALL_BURY[1] * 100}; the face is ${Math.round(core * (1 - bury / 100))} px in)`)),
      el('div', { className: 'row' }, 'Bottom', numberInput(w.bottomH, (v) => update({ bottomH: Math.round(v) }), 10), 'Size (height)', height),
      el('div', { className: 'muted' }, `${free ? 'Anywhere: drag it to any place in the playable area (no snapping); its straight face turns toward the wider open side. Side anchors only grow from wallbounces on a side.' : 'Drag it across to change its side and how deep it is buried. Its face always points into the playable area.'} Drag its top or bottom end to resize it. Wallbounces are checked by playing: the checker only warns next to them.`),
      el('div', { className: 'row' }, remove),
    );
  }
}
