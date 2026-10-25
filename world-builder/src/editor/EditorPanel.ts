import { planLength, storeEveryOf } from '../../../shared/src/levels/climb';
import { PLACEMENT } from '../../../shared/src/config/placementConfig';
import { climbsFor } from '../../../game/src/levels/climbLibrary';
import { CLIMBS_PER_WORLD } from '../../../shared/src/levels/climb';
import { el, Modal, numberInput } from './editorDom';
import { RangeModal } from './RangeModal';
import { DEFAULT_PLATFORMS, editorModel, editorWorld, TOOLS } from './editorModel';
import { loadCheats, saveCheats } from './testCheats';
import { allPets } from '../../../game/src/content/content';
import { getSelectedPet, setSelectedPet } from '../../../game/src/state/petSelectionStore';

// World Generator menu (DOM, dev only; owner, 2026-10-24: a modal like the run menu,
// opened from the ☰ button over the full-screen view, so the view is easier to browse).
// Climb, Generate, problems, the toolbox, test-play helpers, and save. A platform's
// properties open in their own modal on double-click (PropertiesModal).

const SEEN_KEY = 'one-more-step:editor-menu-seen';

export interface PanelActions {
  goTo(platformNumber: number): void;
  playFrom(platformNumber: number): void;
  // Over a test-play: the full World Generator view, and the test-play helpers changed.
  toSchematic?(): void;
  cheatsChanged?(): void;
  // Another pet picked to test with (a running test-play restarts with it).
  petChanged?(): void;
}

export interface PanelOptions {
  menuButton?: boolean; // the ☰ button (the World Generator view)
  autoOpen?: boolean; // open by itself the first time
}

// In the run menu's look (owner, 2026-10-24): a cream card with a green edge, brown ink,
// rounded green buttons, and checkboxes drawn as the menu's ON/OFF pills.
export class EditorPanel {
  private readonly modal: Modal;
  private readonly range = new RangeModal();
  private readonly menuButton: HTMLButtonElement;
  private readonly sections: Record<'climb' | 'plan' | 'summary' | 'tools' | 'cheats', HTMLDivElement>;
  private status = '';
  private planVersion = '';

  constructor(
    private readonly actions: PanelActions,
    options: PanelOptions = {},
  ) {
    document.getElementById('editor-menu-button')?.remove();
    this.sections = { climb: el('div'), plan: el('div'), summary: el('div'), tools: el('div'), cheats: el('div') };
    this.modal = new Modal('editor-panel', () => undefined, 30, 'editor-panel-modal');
    this.modal.setContent('World Generator', this.sections.climb, this.sections.plan, this.sections.summary, this.sections.tools, this.sections.cheats);
    this.menuButton = el('button', { id: 'editor-menu-button', textContent: '☰', title: 'World Generator menu' });
    this.menuButton.addEventListener('click', () => this.open());
    if (options.menuButton ?? true) document.body.append(this.menuButton);
    this.renderCheats();
    this.render(true);
    // The first time, the menu opens by itself so it is found.
    if (options.autoOpen === false) return;
    try {
      if (!localStorage.getItem(SEEN_KEY)) {
        localStorage.setItem(SEEN_KEY, '1');
        this.open();
      }
    } catch {
      this.open();
    }
  }

  get isOpen(): boolean {
    return this.modal.isOpen;
  }

  open(): void {
    this.modal.open();
  }

  close(): void {
    this.modal.close();
  }

  destroy(): void {
    this.menuButton.remove();
    this.modal.destroy();
    this.range.destroy();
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
  }

  // Test-play helpers (dev only): the pet to test with (owner, 2026-10-26; the selected
  // pet, saved like the game's choice), unlimited ultimate, mana and double jumps, no
  // collapse wave, remembered.
  private renderCheats(): void {
    const pets = el('div', { className: 'row' });
    for (const pet of [...allPets()].sort((a, b) => a.order - b.order)) {
      const chosen = getSelectedPet() === pet.id;
      const button = el('button', { className: chosen ? 'armed' : 'secondary', textContent: pet.name, title: `Test-play as ${pet.name}` });
      button.addEventListener('click', () => {
        if (chosen) return;
        setSelectedPet(pet.id);
        this.renderCheats();
        this.actions.petChanged?.();
      });
      pets.append(button);
    }
    const cheats = loadCheats();
    const rows = (
      [
        ['ultimate', 'Unlimited ultimate', 'Full again whenever it is charging (the 3 s dizzy spell still comes after each one)'],
        ['mana', 'Unlimited mana', 'Mana kept full'],
        ['doubleJumps', 'Unlimited double jumps', 'Double jumps kept at the cap'],
        ['noCollapse', 'No collapse wave (#300+)', 'The platforms behind the pet stop falling away from #300 (falling and fading platforms still work)'],
      ] as const
    ).map(([key, label, title]) => {
      const box = el('input', { type: 'checkbox', checked: cheats[key] });
      box.addEventListener('change', () => {
        saveCheats({ ...loadCheats(), [key]: box.checked });
        this.actions.cheatsChanged?.();
      });
      return el('label', { className: 'row', title }, box, label);
    });
    this.sections.cheats.replaceChildren(el('h2', {}, 'Test-play'), el('div', { className: 'muted' }, 'Pet'), pets, ...rows, el('div', { className: 'muted' }, 'For test-plays only; a normal run never gets them.'));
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
    const range = el('button', { textContent: '⇅ Range generate', title: 'Generate a range of floors afresh (past the end, the climb grows)' });
    range.addEventListener('click', () => {
      this.close();
      this.range.open();
    });
    row.append(range);
    const hint = editorModel.tool ? 'Click where it goes. Esc or click the type again to stop.' : 'Pick a type, then click where it goes. Delete removes the selection.';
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

  // Generate (owner, 2026-10-24: no plan editor; Generate does the job). The plan stays
  // the world's default: its hand-editable (manual) stretches are listed for reference.
  private renderPlan(): void {
    const plan = editorModel.climb.plan;
    // Number of platforms → the world's tiers, a fifth each (owner, 2026-10-25).
    const count = numberInput(planLength(plan) || DEFAULT_PLATFORMS, () => undefined, 50);
    count.min = String(editorWorld().tiers.length);
    const generate = el('button', { textContent: 'Generate' });
    generate.title = 'Make the whole climb afresh: platforms, wallbounces, treats';
    generate.addEventListener('click', () => {
      const total = Math.round(Number(count.value));
      if (!Number.isFinite(total) || total < editorWorld().tiers.length) return;
      if (editorModel.climb.platforms.length && !confirm(`Generate ${total} platforms afresh? Every edit to this climb is replaced.`)) return;
      editorModel.generateCount(total);
    });
    const tiers = plan.map((t) => `${t.from}–${t.to} ${editorWorld().tiers.find((w) => w.id === t.tier)?.name ?? t.tier}`);
    const every = storeEveryOf(plan, editorWorld().tiers, PLACEMENT.rules.stores.everyFloors);
    this.sections.plan.replaceChildren(
      el('h2', {}, 'Generate'),
      el('div', { className: 'row' }, 'Platforms', count, generate),
      el('div', { className: 'muted' }, `Tiers: ${tiers.join(' · ')}. A store every ${every} floors; endless after #${planLength(plan)}.`),
      ...editorModel.planIssues.map((p) => el('div', { className: 'error', textContent: p })),
    );
  }

  private renderSummary(): void {
    const { climb, issues } = editorModel;
    // Errors only (the climb is tested by playing).
    const errors = issues.filter((i) => i.severity === 'error');
    const top = climb.platforms.length ? climb.platforms[climb.platforms.length - 1].h : 0;
    const goInput = el('input', { type: 'number', value: '1', min: '1' });
    const go = el('button', { className: 'secondary', textContent: 'Go to #' });
    go.addEventListener('click', () => {
      this.close();
      this.actions.goTo(Number(goInput.value));
    });
    const list = el('div', { className: 'issues' });
    for (const issue of errors.slice(0, 300)) {
      const line = el('div', { className: issue.severity, textContent: `${issue.severity === 'error' ? '✖' : '⚠'} ${issue.message}` });
      line.addEventListener('click', () => {
        this.close();
        this.actions.goTo(issue.platform);
      });
      list.append(line);
    }
    this.sections.summary.replaceChildren(
      el('h2', {}, 'Climb'),
      el('div', {}, `${climb.platforms.length} platforms, ${Math.round(top)} px tall · ${climb.walls.length} wallbounces`),
      el('div', {}, el('span', { className: errors.length ? 'error' : 'muted', textContent: `${errors.length} errors` })),
      el('div', { className: 'row' }, go, goInput),
      list,
      el('div', { className: 'row' }, ...this.playButtons()),
      el('div', { className: 'muted' }, 'Double-click a platform, wallbounce or treat for its properties; drag its ends to resize.'),
    );
  }

  // Play from the start, and from the selected platform when there is one.
  private playButtons(): HTMLButtonElement[] {
    const start = el('button', { className: 'secondary', textContent: '▶ Play from the start' });
    start.addEventListener('click', () => this.actions.playFrom(0));
    const sel = editorModel.selected;
    const buttons = [start];
    if (sel?.type === 'platform') {
      const from = el('button', { textContent: `▶ Play from #${sel.index + 1}` });
      from.addEventListener('click', () => this.actions.playFrom(sel.index + 1));
      buttons.unshift(from);
    }
    if (this.actions.toSchematic) {
      const schematic = el('button', { className: 'secondary', textContent: '▦ Schematic view', title: 'Leave the preview for the full World Generator view' });
      schematic.addEventListener('click', () => this.actions.toSchematic?.());
      buttons.push(schematic);
    }
    return buttons;
  }
}
