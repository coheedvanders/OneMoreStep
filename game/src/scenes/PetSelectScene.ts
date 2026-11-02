import Phaser from 'phaser';
import { DEV_FLAGS } from '../config/devFlags';
import { BACKGROUND_COLOR, LOGICAL_WIDTH } from '../config/gameConfig';
import { OPENING } from '../config/openingConfig';
import { SCENE_KEYS } from '../config/sceneKeys';
import { playHomeMusic } from '../audio/gameAudio';
import { GAME, loadImage, textureKey } from '../content/content';
import { reportLoadErrors, showLoading } from '../loading';
import { getPetVisual, loadPetSources, petAnimKey, preparePetVisuals } from '../pets/petAtlas';
import { petIds, petName, type PetId } from '../pets/petIds';
import { getSelectedPet, setSelectedPet } from '../state/petSelectionStore';
import { coverImage, fitCamera } from '../ui/coverImage';
import { createMenuButton } from '../ui/menuButton';
import { safeAreaInsets } from '../ui/safeArea';

// Pet selection (GAME_DESIGN.md §3, §10.3): its own screen between the home screen
// and the run (Confirmed, 2026-10-22). Every pet in content/pets is shown, two per
// row; tap one to select it (saved at once), then START. The screen opens with the
// player's previous choice selected, or content/game.json defaultPet (Confirmed:
// Choco) for a first-time player. The choice is visual only. Wording, look, and
// the background are TEMPORARY.

const CARD = { width: 300, height: 400, gap: 36, radius: 32, perRow: 2 } as const;

interface PetCard {
  pet: PetId;
  container: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Graphics;
  sprite: Phaser.GameObjects.Sprite;
  anim: string;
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
    showLoading(this);
    loadImage(this, GAME.opening.petSelect.background);
    loadPetSources(this, petIds());
  }

  create(): void {
    playHomeMusic(this);
    const { text } = OPENING;
    // Every pet's atlas is built here once; the run reuses them.
    preparePetVisuals(this, petIds());
    this.selected = getSelectedPet();
    this.ready = false;

    this.background = this.add.image(0, 0, textureKey(GAME.opening.petSelect.background));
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

    this.cards = petIds().map((pet) => this.createCard(pet));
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
    // The pet's selection loop (owner, 2026-10-26: its {pet}-selection sprite), else its idle.
    const main = getPetVisual(this, pet);
    const select = main.extra && this.anims.exists(petAnimKey(pet, 'select'));
    const visual = select ? main.extra! : main;
    const frame = this.add.graphics();
    const sprite = this.add
      .sprite(0, CARD.height / 2 - 90, visual.textureKey)
      .setOrigin(visual.originX, visual.originY)
      .setScale(visual.spriteScale * OPENING.petSelect.petScale);
    // Only the selected pet plays it (owner, 2026-10-27; refresh); the others hold its first pose.
    const anim = petAnimKey(pet, select ? 'select' : 'idle');
    const name = this.add
      .text(0, CARD.height / 2 - 52, petName(pet), {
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
    return { pet, container, frame, sprite, anim };
  }

  private createStartButton(): Phaser.GameObjects.Container {
    return createMenuButton(this, OPENING.petSelect.startButton, () => this.start());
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
    // Dev switches: a playground room, or the random run (in the selected world).
    if (DEV_FLAGS.randomRun) return void this.scene.start(SCENE_KEYS.climb, { random: true });
    this.scene.start(DEV_FLAGS.roomOverride !== null ? SCENE_KEYS.playground : OPENING.petSelect.destination);
  }

  // Show which pet is selected: a bold outline, slightly larger, and its animation
  // playing; the others are dimmed and still (owner, 2026-10-27).
  private refresh(): void {
    for (const card of this.cards) {
      const on = card.pet === this.selected;
      if (on && !card.sprite.anims.isPlaying) card.sprite.play(card.anim);
      else if (!on && (card.sprite.anims.isPlaying || !card.sprite.anims.currentAnim)) {
        // Back to its first pose, held.
        card.sprite.play(card.anim);
        card.sprite.anims.pause();
      }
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
    const buttonY = Math.min(height * 0.75, height - insets.bottom - 90 * scale);
    this.startButton.setScale(scale).setPosition(width / 2, buttonY);

    // Cards in rows of CARD.perRow between the title and START, shrunk to fit when
    // there are more rows than room.
    const cols = Math.min(this.cards.length, CARD.perRow);
    const rows = Math.ceil(this.cards.length / cols);
    const top = this.title.y + this.title.displayHeight + 30 * scale;
    const bottom = buttonY - 75 * scale;
    const fit = Math.min(1, (bottom - top) / ((rows * CARD.height + (rows - 1) * CARD.gap) * scale));
    this.layoutScale = scale * fit;
    const stepX = (CARD.width + CARD.gap) * this.layoutScale;
    const stepY = (CARD.height + CARD.gap) * this.layoutScale;
    const midY = (top + bottom) / 2;
    this.cards.forEach((card, i) => {
      const row = Math.floor(i / cols);
      const inRow = Math.min(cols, this.cards.length - row * cols);
      const col = i - row * cols;
      card.container.setPosition(width / 2 + (col - (inRow - 1) / 2) * stepX, midY + (row - (rows - 1) / 2) * stepY);
    });
    this.refresh();
  }
}
