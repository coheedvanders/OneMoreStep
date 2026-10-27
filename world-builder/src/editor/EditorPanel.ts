import { planLength } from '../../../shared/src/levels/climb';
import { PLACEMENT } from '../../../shared/src/config/placementConfig';
import { climbsFor } from '../../../game/src/levels/climbLibrary';
import { CLIMBS_PER_WORLD } from '../../../shared/src/levels/climb';
import { el, Modal, numberInput, runBusy, showToast } from './editorDom';
import { RangeModal } from './RangeModal';
import { editorModel, editorWorld, worldPlan } from './editorModel';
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
  generate?(): Promise<void>;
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

  // Generate (owner, 2026-10-27: the tiers come from the world's stages; it was a typed
  // number of platforms split evenly, 2026-10-25). It shows the world's stages as Generate
  // will lay them out, and a note when this climb was made with other tiers.
  private renderPlan(): void {
    const world = editorWorld();
    const plan = worldPlan();
    const total = planLength(plan);
    const name = (id: string) => world.tiers.find((w) => w.id === id)?.name ?? id;
    const generate = el('button', { textContent: 'Generate' });
    generate.title = "Make the whole climb afresh from the world's stages: platforms, wallbounces, treats (a new layout every time)";
    generate.addEventListener('click', () => {
      if (editorModel.climb.platforms.length && !confirm(`Generate ${total} platforms afresh from ${world.name}'s stages? Every edit to this climb is replaced. Nothing is saved to the repo until you press Save to repo.`)) return;
      if (this.actions.generate) return void this.actions.generate();
      void runBusy(`Generating ${total} platforms…`, () => editorModel.generateFromWorld(true)).then(() => {
        this.setStatus(`Generated ${total} platforms (seed ${editorModel.climb.seed}).`);
        showToast(`✓ Generated ${total} platforms for ${editorModel.climb.name}. Not saved to the repo yet: Save to repo writes it.`, false, 5000);
      });
    });
    const stages = plan.map((t) => {
      const manual = t.ranges.find((r) => r.mode === 'manual');
      return `${name(t.tier)} #${t.from}–${t.to}${manual ? ` (hand-made intro #${manual.from}–${manual.to})` : ''}`;
    });
    const endless = world.tiers[world.tiers.length - 1];
    const current = editorModel.climb.plan;
    const differs = JSON.stringify(current.map((t) => [t.tier, t.from, t.to])) !== JSON.stringify(plan.map((t) => [t.tier, t.from, t.to]));
    this.sections.plan.replaceChildren(
      el('h2', {}, 'Generate'),
      el('div', {}, `From ${world.name}'s ${world.tiers.length} stages (✎ Edit world to change them):`),
      ...stages.map((line) => el('div', { className: 'muted' }, `• ${line}`)),
      el('div', { className: 'muted' }, `• ${endless.name} #${total + 1}+ (endless, generated during each run)`),
      el('div', { className: 'row' }, el('span', {}, `${total} platforms, a store every ${PLACEMENT.rules.stores.everyFloors} floors.`), generate),
      ...(differs && current.length
        ? [el('div', { className: 'warning' }, `This climb was laid out differently (${current.map((t) => `${name(t.tier)} #${t.from}–${t.to}`).join(' · ')}); Generate lays it out by the stages above.`)]
        : []),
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
    const ranges = (list: { from: number; to?: number }[] | undefined) => (list?.length ? list.map((r) => `#${r.from}–${r.to ?? '…'}`).join(', ') : 'none');
    this.sections.summary.replaceChildren(
      el('h2', {}, 'Climb'),
      el('div', {}, `${climb.platforms.length} platforms, ${Math.round(top)} px tall · ${climb.walls.length} wallbounces · ${climb.texts?.length ?? 0} texts`),
      el('div', { className: 'muted' }, `Storm cloud: ${climb.punisher?.length ? ranges(climb.punisher) : 'from #800'} · Chaser bees: ${ranges(climb.chaser)}`),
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
