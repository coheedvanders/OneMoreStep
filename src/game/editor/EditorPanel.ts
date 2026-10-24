import { endlessTier, planLength, type ClimbRange, type GateKind, type PlatformBehavior, type TierPlan } from '../levels/climb';
import { climbsFor } from '../levels/climbLibrary';
import { CLIMBS_PER_WORLD } from '../levels/climb';
import { editorModel, editorWorld, TOOLS } from './editorModel';
import { loadCheats, saveCheats } from './testCheats';

// World Generator side panel (DOM, dev only). Plan per tier (ranges, manual or
// auto), Generate, problems, the selected platform's settings, test-play, and save.

// A tier's label: its name from world.json.
const tierLabel = (id: string) => editorWorld().tiers.find((t) => t.id === id)?.name ?? id;
// What a gate platform needs (placement rules).
const GATE_LABELS: Record<GateKind, string> = { momentum: 'needs a momentum jump', skill: "needs the pet's skill", doubleJump: 'needs a double jump (and the skill)', wall: 'needs the wall bounce' };

export interface PanelActions {
  goTo(platformNumber: number): void;
  playFrom(platformNumber: number): void;
}

const CSS = `
#editor-panel { position: fixed; left: 0; top: 0; bottom: 0; width: 360px; overflow-y: auto; box-sizing: border-box;
  padding: 12px 14px 40px; background: #16241d; color: #e6f2ea; font: 13px/1.4 system-ui, sans-serif; z-index: 20;
  user-select: text; -webkit-user-select: text; touch-action: auto; }
#editor-panel h1 { font-size: 16px; margin: 0 0 8px; }
#editor-panel h2 { font-size: 13px; margin: 14px 0 6px; color: #9fd3b2; text-transform: uppercase; letter-spacing: .04em; }
#editor-panel input, #editor-panel select, #editor-panel button { font: inherit; }
#editor-panel input[type=number] { width: 64px; }
#editor-panel input[type=text] { width: 100%; box-sizing: border-box; }
#editor-panel .row { display: flex; gap: 6px; align-items: center; margin: 3px 0; flex-wrap: wrap; }
#editor-panel .tier { border: 1px solid #2f4a3b; border-radius: 8px; padding: 6px 8px; margin: 6px 0; }
#editor-panel .tier-head { font-weight: 600; }
#editor-panel button { background: #3f7a5a; color: #fff; border: 0; border-radius: 6px; padding: 5px 10px; cursor: pointer; }
#editor-panel button.secondary { background: #2f4a3b; }
#editor-panel button.danger { background: #8a3b3b; }
#editor-panel button:disabled { opacity: .45; cursor: default; }
#editor-panel .muted { color: #8fa89a; }
#editor-panel .error { color: #ff8f8f; }
#editor-panel .warning { color: #ffc46b; }
#editor-panel .issues { max-height: 180px; overflow-y: auto; }
#editor-panel .issues div { cursor: pointer; padding: 1px 0; }
#editor-panel .issues div:hover { text-decoration: underline; }
#editor-panel .mode-manual { color: #f6c945; }
#editor-panel .mode-auto { color: #b8c4cf; }
#editor-panel button.armed { background: #f6c945; color: #24382c; }
body.editor-playing #editor-panel { display: none; }
`;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { className?: string } = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}

function numberInput(value: number, onChange: (v: number) => void, step = 1): HTMLInputElement {
  const input = el('input', { type: 'number', value: String(Math.round(value)), step: String(step) });
  input.addEventListener('change', () => {
    const v = Number(input.value);
    if (Number.isFinite(v)) onChange(v);
  });
  return input;
}

export class EditorPanel {
  private readonly root: HTMLDivElement;
  private readonly sections: Record<'climb' | 'plan' | 'summary' | 'tools' | 'selected' | 'cheats', HTMLDivElement>;
  private status = '';
  private planVersion = '';

  constructor(private readonly actions: PanelActions) {
    if (!document.getElementById('editor-panel-style')) {
      document.head.append(el('style', { id: 'editor-panel-style', textContent: CSS }));
    }
    document.getElementById('editor-panel')?.remove();
    this.sections = { climb: el('div'), plan: el('div'), summary: el('div'), tools: el('div'), selected: el('div'), cheats: el('div') };
    this.root = el(
      'div',
      { id: 'editor-panel' },
      el('h1', {}, 'World Generator'),
      this.sections.climb,
      this.sections.plan,
      this.sections.summary,
      this.sections.tools,
      this.sections.selected,
      this.sections.cheats,
    );
    document.body.append(this.root);
    this.renderCheats();
    this.render(true);
  }

  destroy(): void {
    this.root.remove();
  }

  setStatus(text: string): void {
    this.status = text;
    this.renderClimb();
  }

  // Re-render. The plan section (which holds the inputs being typed into) is rebuilt
  // only when the plan itself changed.
  render(force = false): void {
    this.renderClimb();
    const version = JSON.stringify(editorModel.climb.plan) + editorModel.climb.id;
    if (force || version !== this.planVersion) this.renderPlan();
    this.planVersion = version;
    this.renderSummary();
    this.renderTools();
    this.renderSelected();
  }

  // Test-play helpers (dev only): unlimited fast play, mana and double jumps, remembered.
  private renderCheats(): void {
    const cheats = loadCheats();
    const rows = (
      [
        ['fastPlay', 'Unlimited fast play', 'Ready again whenever it is charging (the 3 s dizzy spell still comes after each one)'],
        ['mana', 'Unlimited mana', 'Mana kept full'],
        ['doubleJumps', 'Unlimited double jumps', 'Double jumps kept at the cap'],
        ['noCollapse', 'No collapse wave (#300+)', 'The platforms behind the pet stop falling away from #300 (falling and fading platforms still work)'],
      ] as const
    ).map(([key, label, title]) => {
      const box = el('input', { type: 'checkbox', checked: cheats[key] });
      box.addEventListener('change', () => saveCheats({ ...loadCheats(), [key]: box.checked }));
      return el('label', { className: 'row', title }, box, label);
    });
    this.sections.cheats.replaceChildren(el('h2', {}, 'Test-play'), ...rows, el('div', { className: 'muted' }, 'For test-plays only; a normal run never gets them.'));
  }

  // The toolbox: pick a type, then click inside a manual range to place it.
  private renderTools(): void {
    const row = el('div', { className: 'row' });
    for (const tool of TOOLS) {
      const armed = editorModel.tool === tool.kind;
      const button = el('button', { className: armed ? 'armed' : 'secondary', textContent: tool.label, title: tool.title });
      button.addEventListener('click', () => editorModel.setTool(armed ? null : tool.kind));
      row.append(button);
    }
    const hint = editorModel.tool ? 'Click inside a manual range to place it. Esc or click the type again to stop.' : 'Pick a type, then click inside a manual range (yellow strip). Delete removes the selection.';
    this.sections.tools.replaceChildren(el('h2', {}, 'Add'), row, el('div', { className: 'muted' }, hint), editorModel.notice ? el('div', { className: 'warning' }, editorModel.notice) : '');
  }

  private renderClimb(): void {
    const { climb } = editorModel;
    const world = editorWorld();
    const saved = climbsFor(world.id);
    const worldPicker = el('select', { title: 'World to edit (content/worlds)' });
    for (const w of editorModel.worlds) worldPicker.append(el('option', { value: w.id, textContent: w.name, selected: w.id === world.id }));
    worldPicker.addEventListener('change', () => editorModel.setWorld(worldPicker.value));
    const picker = el('select');
    picker.append(el('option', { value: '', textContent: `Open a saved climb (${saved.length} of ${CLIMBS_PER_WORLD})…` }));
    for (const c of saved) picker.append(el('option', { value: c.id, textContent: `${c.id} — ${c.name}` }));
    picker.addEventListener('change', () => {
      const chosen = saved.find((c) => c.id === picker.value);
      if (chosen) editorModel.open(chosen);
    });
    const name = el('input', { type: 'text', value: climb.name });
    name.addEventListener('change', () => editorModel.setMeta({ name: name.value.trim() || climb.name }));
    const id = el('input', { type: 'text', value: climb.id, title: `File name: climb01 … climb${CLIMBS_PER_WORLD}` });
    id.addEventListener('change', () => editorModel.setMeta({ id: id.value.trim().toLowerCase() }));
    const seed = numberInput(climb.seed, (v) => editorModel.setMeta({ seed: Math.max(0, Math.floor(v)) }));
    seed.style.width = '120px';
    const reroll = el('button', { className: 'secondary', textContent: '🎲', title: 'New seed' });
    reroll.addEventListener('click', () => editorModel.setMeta({ seed: Math.floor(Math.random() * 1_000_000_000) }));
    const newButton = el('button', { className: 'secondary', textContent: 'New climb', disabled: saved.length >= CLIMBS_PER_WORLD });
    if (newButton.disabled) newButton.title = `${world.name} has all ${CLIMBS_PER_WORLD} climbs`;
    newButton.addEventListener('click', () => editorModel.newClimb());
    const save = el('button', { textContent: 'Save to repo' });
    save.addEventListener('click', async () => {
      this.setStatus('Saving…');
      const result = await editorModel.saveToRepo();
      this.setStatus(result.message);
    });
    this.sections.climb.replaceChildren(
      el('div', { className: 'row' }, el('span', {}, 'World'), worldPicker),
      el('div', { className: 'row' }, picker, newButton),
      el('div', { className: 'muted', textContent: `${saved.length} of ${CLIMBS_PER_WORLD} climbs saved for ${world.name}; each run picks one at random.` }),
      el('label', {}, 'Name', name),
      el('div', { className: 'row' }, el('span', {}, 'File id'), id),
      el('div', { className: 'row' }, el('span', {}, 'Seed'), seed, reroll, save),
      el('div', { className: 'muted', textContent: this.status }),
    );
  }

  private renderPlan(): void {
    const plan = editorModel.climb.plan;
    const commit = (next: TierPlan[]) => editorModel.setPlan(next);
    const tiers = plan.map((tier, ti) => {
      const edit = (fn: (draft: TierPlan[]) => void) => {
        const next = structuredClone(plan);
        fn(next);
        commit(next);
      };
      const rows = tier.ranges.map((range, ri) => this.rangeRow(range, (patch) => edit((d) => Object.assign(d[ti].ranges[ri], patch)), tier.ranges.length > 1 ? () => edit((d) => d[ti].ranges.splice(ri, 1)) : undefined));
      const addRange = el('button', { className: 'secondary', textContent: '+ range' });
      addRange.addEventListener('click', () =>
        edit((d) => {
          // Split the last range in half.
          const last = d[ti].ranges[d[ti].ranges.length - 1];
          if (last.to <= last.from) return;
          const mid = Math.floor((last.from + last.to) / 2);
          d[ti].ranges.push({ from: mid + 1, to: last.to, mode: last.mode === 'manual' ? 'auto' : 'manual' });
          last.to = mid;
        }),
      );
      return el(
        'div',
        { className: 'tier' },
        el(
          'div',
          { className: 'row tier-head' },
          `${tierLabel(tier.tier)}`,
          numberInput(tier.from, (v) => edit((d) => (d[ti].from = v))),
          '–',
          numberInput(tier.to, (v) => edit((d) => (d[ti].to = v))),
        ),
        ...rows,
        el('div', { className: 'row' }, addRange),
      );
    });
    const generate = el('button', { textContent: 'Generate' });
    generate.title = 'Fill the plan: auto ranges from the seed; manual ranges keep their edits if their numbers are unchanged';
    generate.addEventListener('click', () => editorModel.generate(false));
    const reset = el('button', { className: 'secondary', textContent: 'Regenerate all' });
    reset.title = 'Also replace manual ranges with fresh drafts';
    reset.addEventListener('click', () => {
      if (confirm('Replace every manual range with a fresh draft? Your manual edits are lost.')) editorModel.generate(true);
    });
    const problems = editorModel.planIssues.map((p) => el('div', { className: 'error', textContent: p }));
    const peakFrom = planLength(plan) + 1;
    this.sections.plan.replaceChildren(
      el('h2', {}, 'Plan'),
      ...tiers,
      el('div', { className: 'tier' }, el('div', { className: 'tier-head' }, `Peak  ${peakFrom}+`), el('div', { className: 'muted' }, 'Generated during play: endless, random each run.')),
      ...problems,
      el('div', { className: 'row' }, generate, reset),
    );
    generate.disabled = reset.disabled = editorModel.planIssues.length > 0;
  }

  private rangeRow(range: ClimbRange, change: (patch: Partial<ClimbRange>) => void, remove?: () => void): HTMLDivElement {
    const mode = el('select', { className: `mode-${range.mode}` });
    for (const m of ['manual', 'auto'] as const) mode.append(el('option', { value: m, textContent: m, selected: m === range.mode }));
    mode.addEventListener('change', () => change({ mode: mode.value as ClimbRange['mode'] }));
    const row = el('div', { className: 'row' }, numberInput(range.from, (v) => change({ from: v })), '–', numberInput(range.to, (v) => change({ to: v })), mode);
    if (remove) {
      const x = el('button', { className: 'secondary', textContent: '✕', title: 'Remove range' });
      x.addEventListener('click', remove);
      row.append(x);
    }
    return row;
  }

  private renderSummary(): void {
    const { climb, issues } = editorModel;
    const errors = issues.filter((i) => i.severity === 'error');
    const warnings = issues.filter((i) => i.severity === 'warning');
    const top = climb.platforms.length ? climb.platforms[climb.platforms.length - 1].h : 0;
    const goInput = el('input', { type: 'number', value: '1', min: '1' });
    const go = el('button', { className: 'secondary', textContent: 'Go to #' });
    go.addEventListener('click', () => this.actions.goTo(Number(goInput.value)));
    const list = el('div', { className: 'issues' });
    for (const issue of [...errors, ...warnings].slice(0, 300)) {
      const line = el('div', { className: issue.severity, textContent: `${issue.severity === 'error' ? '✖' : '⚠'} ${issue.message}` });
      line.addEventListener('click', () => this.actions.goTo(issue.platform));
      list.append(line);
    }
    this.sections.summary.replaceChildren(
      el('h2', {}, 'Climb'),
      el('div', {}, `${climb.platforms.length} platforms, ${Math.round(top)} px tall · ${climb.walls.length} trunks`),
      el('div', {}, el('span', { className: errors.length ? 'error' : 'muted', textContent: `${errors.length} errors` }), ' · ', el('span', { className: warnings.length ? 'warning' : 'muted', textContent: `${warnings.length} warnings` })),
      el('div', { className: 'row' }, go, goInput),
      list,
    );
  }

  private renderSelected(): void {
    const sel = editorModel.selected;
    const box = this.sections.selected;
    if (!sel) {
      box.replaceChildren(el('h2', {}, 'Selected'), el('div', { className: 'muted' }, 'Click a platform or trunk. Drag to move (manual ranges only); arrow keys nudge.'));
      return;
    }
    if (sel.type === 'wall') return this.renderWall(sel.index);
    if (sel.type === 'treat') return this.renderTreat(sel.index);
    const p = editorModel.climb.platforms[sel.index];
    if (!p) return box.replaceChildren();
    const n = sel.index + 1;
    const where = editorModel.rangeAt(sel.index);
    const editable = editorModel.isEditable(sel.index);
    const play = el('button', { textContent: `▶ Play from #${n}` });
    play.addEventListener('click', () => this.actions.playFrom(n));
    const playStart = el('button', { className: 'secondary', textContent: '▶ Play from the start' });
    playStart.addEventListener('click', () => this.actions.playFrom(0));
    const update = (patch: Parameters<typeof editorModel.updatePlatform>[1]) => editorModel.updatePlatform(sel.index, patch);
    const kind = el('select', { disabled: !editable });
    for (const k of ['standard', 'leaf', 'mover'] as const) kind.append(el('option', { value: k, textContent: k, selected: k === p.kind }));
    kind.addEventListener('change', () => update({ kind: kind.value as typeof p.kind }));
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
    const mushroom = el('input', { type: 'checkbox', checked: !!p.mushroom, disabled: !editable || p.kind === 'leaf' });
    mushroom.addEventListener('change', () => update({ mushroom: mushroom.checked ? { at: 0.65 } : undefined }));
    const at = numberInput((p.mushroom?.at ?? 0.65) * 100, (v) => update({ mushroom: { at: Math.min(0.9, Math.max(0.1, v / 100)) } }), 5);
    const store = el('input', { type: 'checkbox', checked: !!p.store, disabled: !editable || p.kind !== 'standard' || !!p.mushroom });
    store.addEventListener('change', () => update({ store: store.checked ? true : undefined }));
    // Falling or fading (phase B): plain standard platforms only.
    const behavior = el('select', { disabled: !editable || p.kind !== 'standard' || !!p.mushroom || !!p.store || !!p.mover });
    for (const [v, label] of [['', 'none'], ['falling', 'falling'], ['fading', 'fading']] as const) behavior.append(el('option', { value: v, textContent: label, selected: (p.behavior ?? '') === v }));
    behavior.addEventListener('change', () => update({ behavior: (behavior.value || undefined) as PlatformBehavior | undefined }));
    const rows: Node[] = [
      el('h2', {}, `Selected  #${n}`),
      el('div', {}, `${where ? tierLabel(where.tier) : endlessTier(editorWorld().tiers).name} · `, el('span', { className: `mode-${where?.range.mode ?? 'auto'}`, textContent: where?.range.mode ?? 'auto' }), editable ? '' : el('span', { className: 'muted', textContent: ' (auto: regenerate to change)' })),
      ...(p.gate ? [el('div', { className: 'muted', textContent: `Gate: ${GATE_LABELS[p.gate]}` })] : []),
      ...editorModel.issuesFor(n).map((i) => el('div', { className: i.severity, textContent: i.message })),
      el('div', { className: 'row' }, 'Type', kind),
      el('div', { className: 'row' }, 'Centre x', x, 'Height', h),
      el('div', { className: 'row' }, 'Width', width),
      el('div', { className: 'row' }, el('label', {}, mushroom, ' Mushroom'), p.mushroom ? el('span', {}, 'at %', at) : ''),
      el('div', { className: 'row' }, el('label', { title: 'A plain standard platform with the world\'s shop on it' }, store, ' Store')),
      el('div', { className: 'row', title: 'Falling: drops after you land. Fading: fades out and back in.' }, 'Behaviour', behavior),
    ];
    if (p.kind === 'mover' && p.mover) {
      const axis = el('select', { disabled: !editable });
      for (const a of ['x', 'y'] as const) axis.append(el('option', { value: a, textContent: a === 'x' ? 'sideways' : 'up/down', selected: a === p.mover.axis }));
      axis.addEventListener('change', () => update({ mover: { axis: axis.value as 'x' | 'y', range: p.mover!.range } }));
      const range = numberInput(p.mover.range, (v) => update({ mover: { axis: p.mover!.axis, range: Math.round(v) } }), 10);
      rows.push(el('div', { className: 'row' }, 'Moves', axis, 'by', range, el('span', { className: 'muted' }, 'px (+ right / up)')));
    }
    const addWall = el('button', { className: 'secondary', textContent: '+ Trunk here', disabled: !editable });
    addWall.title = 'Add a wall-bounce trunk at this height (manual ranges only)';
    addWall.addEventListener('click', () => editorModel.addWall(sel.index));
    const remove = el('button', { className: 'danger', textContent: 'Delete platform', disabled: !editable });
    remove.addEventListener('click', () => editorModel.removePlatform(sel.index));
    rows.push(el('div', { className: 'row' }, play, playStart), el('div', { className: 'row' }, addWall, remove));
    box.replaceChildren(...rows);
    if (!editable) for (const input of box.querySelectorAll('input, select')) (input as HTMLInputElement).disabled = true;
  }

  private renderTreat(index: number): void {
    const t = editorModel.climb.treats?.[index];
    if (!t) return this.sections.selected.replaceChildren();
    const editable = editorModel.isTreatEditable(index);
    const update = (patch: Partial<typeof t>) => editorModel.updateTreat(index, patch);
    const remove = el('button', { className: 'danger', textContent: 'Delete treat', disabled: !editable });
    remove.addEventListener('click', () => editorModel.removeTreat(index));
    const rows: Node[] = [
      el('h2', {}, 'Treat'),
      el('div', { className: 'muted' }, editable ? 'Hand-placed (manual range).' : 'Generated (auto range): Generate redoes it.'),
    ];
    if (editable) rows.push(el('div', { className: 'row' }, 'x', numberInput(t.x, (v) => update({ x: v }), 5), 'height', numberInput(t.h, (v) => update({ h: v }), 5)));
    rows.push(el('div', { className: 'row' }, remove));
    this.sections.selected.replaceChildren(...rows);
  }

  private renderWall(index: number): void {
    const w = editorModel.climb.walls[index];
    if (!w) return this.sections.selected.replaceChildren();
    if (!editorModel.isWallEditable(index)) {
      return this.sections.selected.replaceChildren(
        el('h2', {}, `Trunk ${index + 1}`),
        el('div', { className: 'muted' }, "An auto range's wall-bounce gate (generated): regenerate to change."),
        el('div', {}, `Face x ${w.faceX}, facing ${w.faceDir < 0 ? 'left' : 'right'}, height ${w.bottomH} to ${w.topH}`),
      );
    }
    const update = (patch: Parameters<typeof editorModel.updateWall>[1]) => editorModel.updateWall(index, patch);
    const face = el('select');
    face.append(el('option', { value: '-1', textContent: 'straight face left', selected: w.faceDir === -1 }), el('option', { value: '1', textContent: 'straight face right', selected: w.faceDir === 1 }));
    face.addEventListener('change', () => update({ faceDir: Number(face.value) as -1 | 1 }));
    const remove = el('button', { className: 'danger', textContent: 'Delete trunk' });
    remove.addEventListener('click', () => editorModel.removeWall(index));
    this.sections.selected.replaceChildren(
      el('h2', {}, `Trunk ${index + 1}`),
      el('div', { className: 'row' }, 'Face x', numberInput(w.faceX, (v) => update({ faceX: Math.round(v) }), 5), face),
      el('div', { className: 'row' }, 'Bottom', numberInput(w.bottomH, (v) => update({ bottomH: Math.round(v) }), 10), 'Top', numberInput(w.topH, (v) => update({ topH: Math.round(v) }), 10)),
      el('div', { className: 'muted' }, 'Trunks are checked by playing: the checker only warns next to them.'),
      el('div', { className: 'row' }, remove),
    );
  }
}
