import Phaser from 'phaser';
import { ASSETS, TEXTURE_KEYS } from '../assets';
import { SCENE_KEYS } from '../config/sceneKeys';
import { reportLoadErrors } from '../loading';
import { coverImage, fitCamera } from '../ui/coverImage';

// Milestone 1 smoke test: proves the build serves real art and Phaser renders it.
// Shows one background and one sprite with no gameplay. It is the temporary
// destination of the home screen's start tap until the Sprout Trail scene exists.
export class TestScene extends Phaser.Scene {
  private background!: Phaser.GameObjects.Image;
  private platform!: Phaser.GameObjects.Image;

  constructor() {
    super(SCENE_KEYS.test);
  }

  preload(): void {
    reportLoadErrors(this);
    this.load.image(TEXTURE_KEYS.backgroundStarting, ASSETS.backgrounds.starting);
    this.load.image(TEXTURE_KEYS.platformStandard, ASSETS.platforms.standard);
  }

  create(): void {
    this.background = this.add.image(0, 0, TEXTURE_KEYS.backgroundStarting);
    this.platform = this.add.image(0, 0, TEXTURE_KEYS.platformStandard);
    this.layout();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
    });
  }

  private layout(): void {
    const { width, height } = this.scale;
    fitCamera(this);
    // Cover the portrait view without stretching; the landscape art crops at the sides.
    coverImage(this.background, width, height);
    // Display size only; collision for standard platforms arrives in Milestone 3.
    this.platform.setPosition(width / 2, height * 0.75);
    this.platform.setScale((Math.min(width, (height * 9) / 16) * 0.8) / this.platform.width);
  }
}
