import Phaser from 'phaser';
import { ASSETS, TEXTURE_KEYS } from '../assets';
import { BACKGROUND_COLOR } from '../config/gameConfig';
import { OPENING } from '../config/openingConfig';
import { SCENE_KEYS } from '../config/sceneKeys';
import { reportLoadErrors } from '../loading';
import { coverImage, fitCamera, pointOnImage } from '../ui/coverImage';
import { safeAreaInsets } from '../ui/safeArea';

// Home screen (GAME_DESIGN.md §10.2): text-free background with the title and
// start prompt drawn by the application. Tap anywhere to start.
export class HomeScene extends Phaser.Scene {
  private background!: Phaser.GameObjects.Image;
  private title!: Phaser.GameObjects.Text;
  private prompt!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENE_KEYS.home);
  }

  preload(): void {
    // Normally already loaded during the splash; this covers starting here directly.
    reportLoadErrors(this);
    this.load.image(TEXTURE_KEYS.welcomeHome, ASSETS.welcome.home);
  }

  create(): void {
    const { text } = OPENING;
    this.background = this.add.image(0, 0, TEXTURE_KEYS.welcomeHome);
    this.title = this.add
      .text(0, 0, OPENING.home.title, {
        fontFamily: text.fontFamily,
        fontStyle: 'bold',
        color: text.titleColor,
        stroke: text.titleStroke,
        align: 'center',
      })
      .setOrigin(0.5, 0)
      .setShadow(0, 4, 'rgba(0, 0, 0, 0.25)', 8, true, true);
    this.prompt = this.add
      .text(0, 0, OPENING.home.startPrompt, {
        fontFamily: text.fontFamily,
        fontStyle: 'bold',
        color: text.promptColor,
        stroke: text.promptStroke,
        align: 'center',
      })
      .setOrigin(0.5, 0.5)
      .setShadow(0, 3, 'rgba(0, 0, 0, 0.25)', 6, true, true);

    this.layout();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
    });

    // Accept the start tap only once the fade-in has finished, so the tap that
    // skipped the splash can't also start the game.
    const fade = Phaser.Display.Color.HexStringToColor(BACKGROUND_COLOR);
    this.cameras.main.fadeIn(OPENING.home.fadeInMs, fade.red, fade.green, fade.blue);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_IN_COMPLETE, () => {
      this.input.once(Phaser.Input.Events.POINTER_DOWN, () => {
        this.scene.start(OPENING.home.startDestination);
      });
    });
  }

  private layout(): void {
    const { width, height } = this.scale;
    const { text } = OPENING;
    fitCamera(this);
    coverImage(this.background, width, height);

    // Size text from the portrait-equivalent width so landscape windows don't get giant type.
    const base = Math.min(width, (height * 9) / 16);
    const insets = safeAreaInsets(this.scale);
    const maxWidth = width * text.maxWidthOfScreen;

    sizeText(this.title, base * text.titleSizeOfWidth, maxWidth);
    const titleAt = pointOnImage(this.background, OPENING.home.titleAnchor.x, OPENING.home.titleAnchor.y);
    this.title.setPosition(titleAt.x, Math.max(titleAt.y, insets.top + text.edgeMargin));

    sizeText(this.prompt, base * text.promptSizeOfWidth, maxWidth);
    const promptAt = pointOnImage(this.background, OPENING.home.promptAnchor.x, OPENING.home.promptAnchor.y);
    const promptMaxY = height - insets.bottom - text.edgeMargin - this.prompt.displayHeight / 2;
    this.prompt.setPosition(promptAt.x, Math.min(promptAt.y, promptMaxY));
  }
}

function sizeText(label: Phaser.GameObjects.Text, fontSize: number, maxWidth: number): void {
  const size = Math.round(fontSize);
  label.setScale(1);
  label.setFontSize(size);
  label.setStroke(label.style.stroke, Math.max(2, Math.round(size * 0.14)));
  if (label.width > maxWidth) label.setScale(maxWidth / label.width);
}
