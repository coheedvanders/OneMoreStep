import Phaser from 'phaser';
import { BACKGROUND_COLOR } from '../config/gameConfig';
import { OPENING } from '../config/openingConfig';
import { TEXTURE_BUDGET } from '../config/textureConfig';
import { SCENE_KEYS } from '../config/sceneKeys';
import { GAME, loadImage, textureKey } from '../content/content';
import { loadLoadingArt, prepareLoadingArt, reportLoadErrors, showLoading } from '../loading';
import { coverImage, fitCamera } from '../ui/coverImage';
import { LOGO_DISPLAY_KEY } from '../ui/logo';
import { setting } from '../state/settingsStore';

// Welcome splash (GAME_DESIGN.md §10.1): the artwork alone, no overlaid UI.
// Leaves after the configured time or a tap, once the home image has loaded.
export class SplashScene extends Phaser.Scene {
  private background!: Phaser.GameObjects.Image;
  private timeUp = false;
  private homeLoaded = false;
  private leaving = false;

  constructor() {
    super(SCENE_KEYS.splash);
  }

  preload(): void {
    reportLoadErrors(this);
    showLoading(this);
    loadImage(this, GAME.opening.splash.image, TEXTURE_BUDGET.welcome);
  }

  create(): void {
    // The menu's Sound switch, saved on the device, for the whole game.
    this.sound.mute = !setting('sound');
    this.timeUp = false;
    this.homeLoaded = false;
    this.leaving = false;

    this.background = this.add.image(0, 0, textureKey(GAME.opening.splash.image));
    this.layout();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
    });

    this.time.delayedCall(OPENING.splash.durationMs, () => this.finish());
    if (OPENING.splash.skipOnTap) {
      this.input.once(Phaser.Input.Events.POINTER_DOWN, () => this.finish());
    }

    // Load the home background, the logo and the loading screen's art while the splash is showing.
    const home = GAME.opening.home;
    if (this.textures.exists(textureKey(home.image)) && (this.textures.exists(textureKey(home.logo.image)) || this.textures.exists(LOGO_DISPLAY_KEY))) {
      this.homeLoaded = true;
    } else {
      loadImage(this, home.image);
      if (!this.textures.exists(LOGO_DISPLAY_KEY)) loadImage(this, home.logo.image);
      loadLoadingArt(this);
      this.load.once(Phaser.Loader.Events.COMPLETE, () => {
        prepareLoadingArt(this);
        this.homeLoaded = true;
        this.tryLeave();
      });
      this.load.start();
    }
  }

  private layout(): void {
    fitCamera(this);
    coverImage(this.background, this.scale.width, this.scale.height);
  }

  private finish(): void {
    this.timeUp = true;
    this.tryLeave();
  }

  private tryLeave(): void {
    if (!this.timeUp || !this.homeLoaded || this.leaving) return;
    this.leaving = true;
    const fade = Phaser.Display.Color.HexStringToColor(BACKGROUND_COLOR);
    this.cameras.main.fadeOut(OPENING.splash.fadeOutMs, fade.red, fade.green, fade.blue);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start(SCENE_KEYS.home);
    });
  }
}
