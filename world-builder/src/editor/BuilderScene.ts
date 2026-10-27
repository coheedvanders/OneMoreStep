import Phaser from 'phaser';
import { SCENE_KEYS } from '../../../game/src/config/sceneKeys';
import { allWorlds } from '../../../game/src/content/content';
import { climbsFor } from '../../../game/src/levels/climbLibrary';
import { CLIMBS_PER_WORLD, climbTypeOf, type Climb, type ClimbType } from '../../../shared/src/levels/climb';
import { BUILDER_SCENE } from './builderKeys';
import { el, ensureEditorStyle, runBusy, showToast } from './editorDom';
import { editorModel, editorWorld } from './editorModel';
import { attachPlayEditor } from './PlayEditor';
import { loadCheats } from './testCheats';
import { WorldEditor } from './WorldEditor';

// The World Builder's start screen (owner, 2026-10-26; it replaced the schematic view,
// since the live editor does its job): pick a world or make a new one, then one of its
// climbs, atlas or endless, or a new one. A climb opens straight in the live editor (a
// test-play with the toolbox), whose ☰ MENU leads back here. The unsaved draft can be
// continued.

const TYPE_LABEL: Record<ClimbType, { title: string; note: string }> = {
  atlas: { title: 'Atlas climbs', note: 'The introduction: a fixed number of floors, the atlas book at the top.' },
  endless: { title: 'Endless climbs', note: 'Competitive, opened by finding the atlas: hand-made floors, then random ones.' },
};

export class BuilderScene extends Phaser.Scene {
  private card?: HTMLDivElement;
  private worldEditor?: WorldEditor;

  constructor() {
    super(BUILDER_SCENE);
  }

  create(): void {
    document.body.classList.add('editor-mode');
    document.body.classList.remove('editor-playing');
    this.cameras.main.setBackgroundColor('#cfe6d4');
    ensureEditorStyle();
    document.getElementById('builder-start')?.remove();
    this.card = el('div', { id: 'builder-start', className: 'editor-card modal open' });
    this.card.style.width = 'min(620px, calc(100vw - 24px))';
    document.body.append(this.card);
    this.worldEditor = new WorldEditor();
    const onLibrary = () => this.render();
    window.addEventListener('climbs-changed', onLibrary);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener('climbs-changed', onLibrary);
      this.card?.remove();
      this.worldEditor?.destroy();
    });
    this.render();
  }

  // The live editor on the open climb, from the start.
  private play(): void {
    if (editorModel.climb.platforms.length === 0) editorModel.generate(false);
    editorModel.setTool(null);
    document.body.classList.add('editor-playing');
    this.scene.start(SCENE_KEYS.climb, { climb: structuredClone(editorModel.climb), startAt: 0, playtest: true, attach: attachPlayEditor, cheats: loadCheats() });
  }

  private openClimb(world: string, climb: Climb): void {
    editorModel.setWorld(world);
    editorModel.open(climb);
    this.play();
  }

  // A new climb is generated from the world's stages, then opens in the live editor with a
  // prompt (owner, 2026-10-27); it reaches the repo with Save to repo.
  private newClimb(world: string, type: ClimbType): void {
    void runBusy(`Generating a new ${type} climb…`, () => {
      editorModel.setWorld(world);
      return editorModel.newClimb(type);
    }).then((made) => {
      const { climb } = editorModel;
      if (!made) return this.render();
      showToast(`✓ Generated ${climb.platforms.length} platforms for ${climb.name}. Not saved to the repo yet: ☰ MENU › Save to repo.`, false, 6000);
      this.play();
    });
  }

  private button(text: string, onClick: () => void, className = '', title = ''): HTMLButtonElement {
    const b = el('button', { textContent: text, className, title });
    b.addEventListener('click', onClick);
    return b;
  }

  private render(): void {
    if (!this.card) return;
    const draft = editorModel.climb;
    const draftWorld = editorWorld();
    const worlds = allWorlds().map((w) => {
      const types = (['atlas', 'endless'] as const).map((type) => {
        const saved = climbsFor(w.id, type);
        const full = saved.length >= CLIMBS_PER_WORLD;
        const add = this.button(`+ New ${type} climb`, () => this.newClimb(w.id, type), '', full ? `It has its ${CLIMBS_PER_WORLD} ${type} climbs` : `A new ${type} climb, generated to start with`);
        add.disabled = full;
        return el(
          'div',
          {},
          el('div', { className: 'row' }, el('strong', {}, TYPE_LABEL[type].title), el('span', { className: 'muted' }, `${saved.length} of ${CLIMBS_PER_WORLD}`)),
          el('div', { className: 'muted' }, TYPE_LABEL[type].note),
          el(
            'div',
            { className: 'row' },
            ...saved.map((c) => this.button(`▶ ${c.name}`, () => this.openClimb(w.id, c), 'secondary', `${w.id}-${type}-${c.id}.json: ${c.platforms.length} platforms`)),
            add,
          ),
        );
      });
      return el(
        'div',
        { className: 'tier' },
        el('div', { className: 'row' }, el('strong', {}, w.name), el('span', { className: 'muted' }, `· ${w.id}`), this.button('✎ Edit world', () => this.worldEditor?.open(w.id), 'secondary')),
        el('div', { className: 'muted' }, w.description ?? ''),
        ...types,
      );
    });
    this.card.replaceChildren(
      el('h1', {}, 'World Builder'),
      el('div', { className: 'muted' }, 'Pick a world, then a climb to edit it live (☰ MENU there comes back here), or make a new one.'),
      el('h2', {}, 'Continue'),
      el(
        'div',
        { className: 'row' },
        this.button(`▶ ${draft.name}`, () => this.play(), '', 'The climb you were editing, with its unsaved changes'),
        el('span', { className: 'muted' }, `${draftWorld.name} · ${climbTypeOf(draft)} · ${draft.platforms.length} platforms`),
      ),
      el('h2', {}, 'Worlds'),
      ...worlds,
      el('div', { className: 'row' }, this.button('+ New world', () => this.worldEditor?.openNew(), '', 'A new world, starting as a copy of the first; pick its own art in the world editor')),
    );
  }
}
