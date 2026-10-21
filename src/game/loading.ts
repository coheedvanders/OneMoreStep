import Phaser from 'phaser';

// Log every failed asset load with its key and URL so missing art is never silent.
export function reportLoadErrors(scene: Phaser.Scene): void {
  scene.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file: Phaser.Loader.File) => {
    console.error(`Failed to load asset "${file.key}" from ${file.url}`);
  });
}
