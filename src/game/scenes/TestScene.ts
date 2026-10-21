import Phaser from 'phaser';
import { ASSETS, TEXTURE_KEYS } from '../assets';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from '../config/gameConfig';

// Milestone 1 smoke test: proves the build serves real art and Phaser renders it.
// Shows one background and one sprite with no gameplay. Replace it when the real
// scenes (splash, home, Sprout Trail) arrive.
export class TestScene extends Phaser.Scene {
  constructor() {
    super('TestScene');
  }

  preload(): void {
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file: Phaser.Loader.File) => {
      console.error(`Failed to load asset "${file.key}" from ${file.url}`);
    });
    this.load.image(TEXTURE_KEYS.backgroundStarting, ASSETS.backgrounds.starting);
    this.load.image(TEXTURE_KEYS.platformStandard, ASSETS.platforms.standard);
  }

  create(): void {
    // Cover the portrait view without stretching; the landscape art crops at the sides.
    const bg = this.add.image(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2, TEXTURE_KEYS.backgroundStarting);
    bg.setScale(Math.max(LOGICAL_WIDTH / bg.width, LOGICAL_HEIGHT / bg.height));

    // Display size only; collision for standard platforms arrives in Milestone 3.
    const platform = this.add.image(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT * 0.75, TEXTURE_KEYS.platformStandard);
    platform.setScale((LOGICAL_WIDTH * 0.8) / platform.width);
  }
}
