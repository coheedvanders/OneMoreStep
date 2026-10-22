import Phaser from 'phaser';
import { ASSETS, TEXTURE_KEYS } from '../assets';
import { DEV_FLAGS } from '../config/devFlags';
import { BACKGROUND_COLOR, LOGICAL_WIDTH } from '../config/gameConfig';
import { OPENING } from '../config/openingConfig';
import { SCENE_KEYS } from '../config/sceneKeys';
import { reportLoadErrors } from '../loading';
import { getPetVisual, loadPetSources, petAnimKey, preparePetVisuals } from '../pets/petAtlas';
import { PET_IDS, PET_NAMES, type PetId } from '../pets/petIds';
import { getSelectedPet, setSelectedPet } from '../state/petSelectionStore';
import { coverImage, fitCamera } from '../ui/coverImage';
import { safeAreaInsets } from '../ui/safeArea';

// Pet selection (GAME_DESIGN.md §3, §10.3): its own screen between the home screen
// and the run (Confirmed, 2026-10-22). Tap Boba or Choco to select it (saved at
// once), then START. The screen opens with the player's previous choice selected,
// or Choco (DEFAULT_PET, Confirmed) for a first-time player. The choice is visual
// only. Wording, look, and the background are TEMPORARY.

const CARD = { width: 300, height: 400, gap: 36, radius: 32 } as const;

interface PetCard {
  pet: PetId;
  container: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Graphics;
  sprite: Phaser.GameObjects.Sprite;
}

export class PetSelectScene extends Phaser.Scene {
  private background!: Phaser.GameObjects.Image;
  private shade!: Phaser.GameObjects.Rectangle;
  private title!: Phaser.GameObjects.Text;
  private cards: PetCard[] = [];
  private startButton!: Phaser.GameObjects.Container;
  private selected!: PetId;
  private ready = false;
  private layoutScale = 1;

  constructor() {
    super(SCENE_KEYS.petSelect);
  }

  preload(): void {
    reportLoadErrors(this);
    this.load.image(TEXTURE_KEYS.welcomeHome, ASSETS.welcome.home);
    loadPetSources(this, PET_IDS);
  }

  create(): void {
    const { text } = OPENING;
    // Both pets' atlases are built here once; the run reuses them.
    preparePetVisuals(this, PET_IDS);
    this.selected = getSelectedPet();
    this.ready = false;

    this.background = this.add.image(0, 0, TEXTURE_KEYS.welcomeHome);
    this.shade = this.add.rectangle(0, 0, 10, 10, 0x1d3a2b, 0.35).setOrigin(0);
    this.title = this.add
      .text(0, 0, OPENING.petSelect.title, {
        fontFamily: text.fontFamily,
        fontStyle: 'bold',
        fontSize: '60px',
        color: text.titleColor,
        stroke: text.titleStroke,
        strokeThickness: 9,
        align: 'center',
      })
      .setOrigin(0.5, 0)
      .setShadow(0, 4, 'rgba(0, 0, 0, 0.25)', 8, true, true);

    this.cards = PET_IDS.map((pet) => this.createCard(pet));
    this.startButton = this.createStartButton();
    this.layout();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
    });

    // Taps count once the fade-in has finished, so the home screen's tap can't
    // also pick a pet.
    const fade = Phaser.Display.Color.HexStringToColor(BACKGROUND_COLOR);
    this.cameras.main.fadeIn(OPENING.petSelect.fadeInMs, fade.red, fade.green, fade.blue);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_IN_COMPLETE, () => {
      this.ready = true;
    });
  }

  private createCard(pet: PetId): PetCard {
    const { text } = OPENING;
    const visual = getPetVisual(this, pet);
    const frame = this.add.graphics();
    const sprite = this.add
      .sprite(0, CARD.height / 2 - 90, visual.textureKey)
      .setOrigin(visual.originX, visual.originY)
      .setScale(visual.spriteScale * OPENING.petSelect.petScale);
    sprite.play(petAnimKey(pet, 'idle'));
    const name = this.add
      .text(0, CARD.height / 2 - 52, PET_NAMES[pet], {
        fontFamily: text.fontFamily,
        fontStyle: 'bold',
        fontSize: '44px',
        color: '#3f2a1a',
        align: 'center',
      })
      .setOrigin(0.5);
    const container = this.add.container(0, 0, [frame, sprite, name]);
    container.setSize(CARD.width, CARD.height).setInteractive({ useHandCursor: true });
    container.on(Phaser.Input.Events.POINTER_DOWN, () => this.choose(pet));
    return { pet, container, frame, sprite };
  }

  private createStartButton(): Phaser.GameObjects.Container {
    const { text } = OPENING;
    const w = 320;
    const h = 110;
    const bg = this.add.graphics();
    bg.fillStyle(0x3f7a5a, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 40);
    bg.lineStyle(6, 0xfff6e6, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 40);
    const label = this.add
      .text(0, 0, OPENING.petSelect.startButton, {
        fontFamily: text.fontFamily,
        fontStyle: 'bold',
        fontSize: '52px',
        color: '#ffffff',
        stroke: text.promptStroke,
        strokeThickness: 6,
      })
      .setOrigin(0.5);
    const button = this.add.container(0, 0, [bg, label]);
    button.setSize(w, h).setInteractive({ useHandCursor: true });
    button.on(Phaser.Input.Events.POINTER_DOWN, () => this.start());
    return button;
  }

  private choose(pet: PetId): void {
    if (!this.ready) return;
    this.selected = pet;
    setSelectedPet(pet);
    this.refresh();
  }

  private start(): void {
    if (!this.ready) return;
    this.ready = false;
    // Saving here too means a first-time player who keeps the default is remembered.
    setSelectedPet(this.selected);
    this.scene.start(DEV_FLAGS.roomOverride !== null ? SCENE_KEYS.playground : OPENING.petSelect.destination);
  }

  // Show which pet is selected: a bold outline and slightly larger; the other card
  // is dimmed.
  private refresh(): void {
    for (const card of this.cards) {
      const on = card.pet === this.selected;
      const { width: w, height: h, radius: r } = CARD;
      card.frame.clear();
      card.frame.fillStyle(0xfff6e6, on ? 0.97 : 0.8).fillRoundedRect(-w / 2, -h / 2, w, h, r);
      card.frame.lineStyle(on ? 10 : 4, on ? 0x3f7a5a : 0xb9a58c, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, r);
      card.container.setScale(this.layoutScale * (on ? 1.05 : 0.94)).setAlpha(on ? 1 : 0.7);
    }
  }

  private layout(): void {
    const { width, height } = this.scale;
    fitCamera(this);
    coverImage(this.background, width, height);
    this.shade.setSize(width, height);

    const insets = safeAreaInsets(this.scale);
    // Lay out on the portrait-equivalent width so the cards keep their size.
    const scale = Math.min(width, (height * 9) / 16) / LOGICAL_WIDTH;
    this.layoutScale = scale;
    this.title.setScale(scale).setPosition(width / 2, insets.top + height * 0.08);
    const spacing = (CARD.width + CARD.gap) * scale;
    this.cards.forEach((card, i) => {
      card.container.setPosition(width / 2 + (i - (this.cards.length - 1) / 2) * spacing, height * 0.45);
    });
    this.startButton.setScale(scale).setPosition(width / 2, Math.min(height * 0.75, height - insets.bottom - 90 * scale));
    this.refresh();
  }
}
