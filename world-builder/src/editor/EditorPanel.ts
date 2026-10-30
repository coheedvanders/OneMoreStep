import { climbsFor } from '../../../game/src/levels/climbLibrary';
import { CLIMBS_PER_WORLD } from '../../../shared/src/levels/climb';
import { askConfirm, el, Modal, numberInput, runBusy, showToast } from './editorDom';
import { RangeModal } from './RangeModal';
import { DANGER_NAMES, editorModel, editorWorld, setupOf, type GenerateSetup } from './editorModel';
import { loadCheats, saveCheats } from './testCheats';
import { allPets } from '../../../game/src/content/content';
import { getSelectedPet, setSelectedPet } from '../../../game/src/state/petSelectionStore';

// World Generator menu (DOM, dev only; owner, 2026-10-24: a modal like the run menu),
// over the live editor (owner, 2026-10-26: the live editor is the World Builder's only
// view; its toolbox has the tools and the climb is checked by playing, so the menu has
// neither). The open climb (its world and type, name, seed, save), Generate, Go to #,
// the test-play pet and helpers, and the way back to the worlds and climbs. A
// platform's properties open in their own modal on double-click (PropertiesModal).

export interface PanelActions {
  goTo(platformNumber: number): void;
  playFrom(platformNumber: number): void;
  // Over a test-play: back to the worlds and climbs (the start screen), the world's
  // editor, and the test-play helpers changed.
  toWorlds?(): void;
  editWorld?(): void;
  cheatsChanged?(): void;
  // Another pet picked to test with (a running test-play restarts with it).
  petChanged?(): void;
  // Generate (owner, 2026-10-27: with a busy card and a prompt when it is done): over a
  // test-play the play editor runs it and rebuilds the preview.
  generate?(setup: GenerateSetup): Promise<void>;
}

// In the run menu's look (owner, 2026-10-24): a cream card with a green edge, brown ink,
// rounded green buttons, and checkboxes drawn as the menu's ON/OFF pills.
export class EditorPanel {
  private readonly modal: Modal;
  private readonly range = new RangeModal();
  private readonly sections: Record<'climb' | 'plan' | 'summary' | 'cheats', HTMLDivElement>;
  private status = '';
  private planVersion = '';

  constructor(private readonly actions: PanelActions) {
    this.sections = { climb: el('div'), plan: el('div'), summary: el('div'), cheats: el('div') };
    this.modal = new Modal('editor-panel', () => undefined, 30, 'editor-panel-modal');
    this.modal.setContent('World Generator', this.sections.climb, this.sections.plan, this.sections.summary, this.sections.cheats);
    this.renderCheats();
    this.render(true);
  }

  get isOpen(): boolean {
    return this.modal.isOpen;
  }

  open(): void {
    this.render();
    this.modal.open();
  }

  close(): void {
    this.modal.close();
  }

  destroy(): void {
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
        ['doubleJumps', 'Unlimited double jumps', 'Double jumps kept at the cap, and several in one air time (a normal run allows one)'],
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

  private renderClimb(): void {
    const { climb } = editorModel;
    const world = editorWorld();
    const type = editorModel.climbType;
    const saved = climbsFor(world.id, type);
    const name = el('input', { type: 'text', value: climb.name });
    name.addEventListener('change', () => editorModel.setMeta({ name: name.value.trim() || climb.name }));
    const seed = numberInput(climb.seed, (v) => editorModel.setMeta({ seed: Math.max(0, Math.floor(v)) }));
    seed.style.width = '120px';
    const reroll = el('button', { className: 'secondary', textContent: '🎲', title: 'New seed' });
    reroll.addEventListener('click', () => editorModel.setMeta({ seed: Math.floor(Math.random() * 1_000_000_000) }));
    const save = el('button', { textContent: 'Save to repo' });
    save.addEventListener('click', async () => {
      this.setStatus('Saving…');
      const result = await editorModel.saveToRepo();
      this.setStatus(result.message);
    });
    const worlds = el('button', { className: 'secondary', textContent: '◂ Worlds & climbs', title: 'Pick another world or climb, or make a new one' });
    worlds.addEventListener('click', () => this.actions.toWorlds?.());
    const editWorld = el('button', { className: 'secondary', textContent: '✎ Edit world', title: "The world's assets, stages, and the atlas's names and descriptions" });
    editWorld.addEventListener('click', () => this.actions.editWorld?.());
    this.sections.climb.replaceChildren(
      el('div', { className: 'row' }, el('strong', {}, world.name), el('span', { className: 'muted' }, `· ${type} climb ${climb.id.replace('climb', '')}`)),
      el('div', { className: 'row' }, ...(this.actions.toWorlds ? [worlds] : []), ...(this.actions.editWorld ? [editWorld] : [])),
      el('div', { className: 'muted', textContent: `${saved.length} of ${CLIMBS_PER_WORLD} ${type} climbs saved; each run picks one at random. File: ${world.id}-${type}-${climb.id}.json` }),
      el('label', {}, 'Name', name),
      el('div', { className: 'row' }, el('span', {}, 'Seed'), seed, reroll, save),
      // Nothing reaches the repo until Save to repo (owner, 2026-10-27).
      el('div', { className: editorModel.unsaved ? 'warning' : 'muted', textContent: editorModel.unsaved ? '● Changes not saved to the repo yet: Save to repo writes them.' : '✓ The same as in the repo.' }),
      el('div', { className: 'muted', textContent: this.status }),
    );
  }

  // Generate (owner, 2026-10-27): the climb's own setup, a table of the world's stages
  // with the floors this climb gives each (0 leaves a stage out; the endless one follows
  // the last floor), and how often a store comes. Every floor is generated; the live
  // editor adjusts them by hand. The inputs start from the open climb.
  private renderPlan(): void {
    const world = editorWorld();
    const setup = setupOf(editorModel.climb.platforms.length ? editorModel.climb : null);
    const planned = world.tiers.slice(0, -1);
    const endless = world.tiers[world.tiers.length - 1];
    const inputs = planned.map((_, i) => {
      const input = el('input', { type: 'number', value: String(setup.floors[i] ?? 0), min: '0', step: '10' });
      input.style.width = '90px';
      return input;
    });
    // Treats per stage (owner, 2026-10-28): exactly that many are generated there.
    const treatInputs = planned.map((_, i) => {
      const input = el('input', { type: 'number', value: String(setup.treats[i] ?? 0), min: '0', step: '5' });
      input.style.width = '80px';
      return input;
    });
    // Wall-bounce gates per stage (owner, 2026-10-28: "set per climb"), alternating sides.
    const wallInputs = planned.map((_, i) => {
      const input = el('input', { type: 'number', value: String(setup.walls[i] ?? 0), min: '0', step: '1' });
      input.style.width = '70px';
      return input;
    });
    const store = el('input', { type: 'number', value: String(setup.storeEvery), min: '1', step: '10' });
    store.style.width = '90px';
    const total = el('span', { className: 'muted' });
    const count = (x: HTMLInputElement) => Math.max(0, Math.round(Number(x.value) || 0));
    const read = (): GenerateSetup => ({ floors: inputs.map(count), treats: treatInputs.map(count), walls: wallInputs.map(count), storeEvery: Math.max(1, Math.round(Number(store.value) || 1)) });
    const showTotal = () => {
      const { floors, treats, walls } = read();
      const n = floors.reduce((a, b) => a + b, 0);
      const sum = (list: number[]) => list.reduce((a, b, i) => a + (floors[i] ? b : 0), 0);
      total.textContent = `${n} floors, ${sum(treats)} treats and ${sum(walls)} wallbounces, then ${endless.name} (endless) from #${n + 1}.`;
    };
    for (const x of [...inputs, ...treatInputs, ...wallInputs]) x.addEventListener('input', showTotal);
    showTotal();
    const generate = el('button', { textContent: 'Generate' });
    generate.title = 'Make the whole climb afresh from this table: every floor generated (a new layout every time)';
    generate.addEventListener('click', async () => {
      const chosen = read();
      const floors = chosen.floors.reduce((a, b) => a + b, 0);
      if (floors === 0) return showToast('Give at least one stage some floors.', true);
      if (editorModel.climb.platforms.length) {
        const sure = await askConfirm('Generate', `Make ${editorModel.climb.name} afresh: ${floors} floors, a store every ${chosen.storeEvery}? Every edit to this climb is replaced. Nothing is saved to the repo until you press Save to repo.`, 'Generate');
        if (!sure) return;
      }
      // A new layout every time (owner, 2026-10-27); over a test-play the play editor runs
      // it and restarts the preview on it.
      if (this.actions.generate) return void this.actions.generate(chosen);
      try {
        await runBusy(`Generating ${floors} floors…`, () => editorModel.generateClimb(chosen, true));
        showToast(`✓ Generated ${floors} floors for ${editorModel.climb.name}. Not saved to the repo yet: Save to repo writes it.`, false, 5000);
      } catch (error) {
        showToast(`Generate failed: ${error instanceof Error ? error.message : String(error)}`, true, 6000);
      }
    });
    const table = el('table', { className: 'stage-table' });
    table.append(
      el(
        'tr',
        {},
        el('th', {}, 'Stage'),
        el('th', {}, 'Floors'),
        el('th', { title: 'How many treats are generated in the stage (one per platform at most; not on movers, bounces or stores)' }, 'Treats'),
        el('th', { title: 'How many wall-bounce gates the stage gets, spread through it, alternating left and right (where the stage lists wallbounce)' }, 'Wallbounces'),
      ),
    );
    planned.forEach((t, i) => table.append(el('tr', {}, el('td', {}, t.name), el('td', {}, inputs[i]), el('td', {}, treatInputs[i]), el('td', {}, wallInputs[i]))));
    table.append(el('tr', {}, el('td', {}, endless.name), el('td', { className: 'muted' }, 'endless'), el('td', { className: 'muted' }, 'by chance'), el('td', { className: 'muted' }, 'by chance')));
    this.sections.plan.replaceChildren(
      el('h2', {}, 'Generate'),
      table,
      total,
      el('div', { className: 'row' }, 'Store every', store, 'floors'),
      el('div', { className: 'row' }, generate),
      el('div', { className: 'muted' }, "The stages are the world's (✎ Edit world: their names, backgrounds and what each may generate). Generate makes every floor; adjust them in the live editor. Nothing reaches the repo until Save to repo."),
      ...editorModel.planIssues.map((p) => el('div', { className: 'error', textContent: p })),
    );
  }

  private renderSummary(): void {
    const { climb } = editorModel;
    const top = climb.platforms.length ? climb.platforms[climb.platforms.length - 1].h : 0;
    const goInput = el('input', { type: 'number', value: '1', min: '1' });
    const go = el('button', { className: 'secondary', textContent: 'Go to #' });
    go.addEventListener('click', () => {
      this.close();
      this.actions.goTo(Number(goInput.value));
    });
    this.sections.summary.replaceChildren(
      el('h2', {}, 'Climb'),
      el('div', {}, `${climb.platforms.length} platforms, ${Math.round(top)} px tall · ${climb.walls.length} wallbounces · ${climb.texts?.length ?? 0} texts`),
      el('div', { className: 'muted' }, `Dangers: ${(['punisher', 'chaser', 'pusher-blocker'] as const).map((k) => `${(climb.dangers ?? []).filter((d) => d.kind === k).length} ${DANGER_NAMES[k].toLowerCase()}`).join(' · ')} (clouds and bees by platforms, pushers in a wall; their triggers in their properties)`),
      el('div', { className: 'row' }, go, goInput),
      el('div', { className: 'row' }, ...this.playButtons()),
      el('div', { className: 'muted' }, 'Double-click a platform, wallbounce, treat or text for its properties; drag its ends to resize.'),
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
    return buttons;
  }
}
