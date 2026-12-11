import Phaser from 'phaser';
import { BACKGROUND_COLOR } from '../config/gameConfig';
import { OPENING } from '../config/openingConfig';
import { TEXTURE_BUDGET } from '../config/textureConfig';
import { DEV_FLAGS } from '../config/devFlags';
import { SCENE_KEYS } from '../config/sceneKeys';
import { playHomeMusic } from '../audio/gameAudio';
import { GAME, loadImage, textureKey } from '../content/content';
import { reportLoadErrors, showLoading } from '../loading';
import { coverImage, fitCamera, pointOnImage } from '../ui/coverImage';
import { LOGO_DISPLAY_KEY, prepareLogo } from '../ui/logo';
import { safeAreaInsets } from '../ui/safeArea';

// Home screen (GAME_DESIGN.md §10.2): text-free background with the logo and the
// start prompt drawn by the application. Tap anywhere to start.
export class HomeScene extends Phaser.Scene {
  private background!: Phaser.GameObjects.Image;
  private logo!: Phaser.GameObjects.Image;
  private prompt!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENE_KEYS.home);
  }

  preload(): void {
    // Normally already loaded during the splash; this covers starting here directly.
    reportLoadErrors(this);
    showLoading(this);
    loadImage(this, GAME.opening.home.image, TEXTURE_BUDGET.welcome);
    if (!this.textures.exists(LOGO_DISPLAY_KEY)) loadImage(this, GAME.opening.home.logo.image);
  }

  create(): void {
    playHomeMusic(this);
    const { text } = OPENING;
    this.background = this.add.image(0, 0, textureKey(GAME.opening.home.image));
    this.logo = this.add.image(0, 0, prepareLogo(this)).setOrigin(0.5, 0);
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
        // The dev flags for a test room or the random run act on pet selection's SELECT.
        const dev = DEV_FLAGS.randomRun || DEV_FLAGS.roomOverride !== null;
        this.scene.start(dev ? SCENE_KEYS.petSelect : OPENING.home.startDestination);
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

    // Logo: scaled by width (aspect kept), top in the cloud band, below the safe area.
    const { logo } = OPENING.home;
    this.logo.setScale(Math.min(base * logo.widthOfScreen, maxWidth) / this.logo.width);
    const [lx, ly] = GAME.opening.home.logo.topAnchor;
    const logoAt = pointOnImage(this.background, lx, ly);
    this.logo.setPosition(logoAt.x, Math.max(logoAt.y, insets.top + text.edgeMargin));

    sizeText(this.prompt, base * text.promptSizeOfWidth, maxWidth);
    const [px, py] = GAME.opening.home.promptAnchor;
    const promptAt = pointOnImage(this.background, px, py);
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
