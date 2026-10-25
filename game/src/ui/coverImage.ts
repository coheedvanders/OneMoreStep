import type Phaser from 'phaser';

// Match the scene's main camera to the current game size. Phaser creates cameras at
// boot and only auto-resizes those that still match the previous game size, so an
// EXPAND canvas could otherwise be left partly unrendered. Call at the start of
// every layout pass.
export function fitCamera(scene: Phaser.Scene): void {
  scene.cameras.main.setSize(scene.scale.width, scene.scale.height);
}

// Scale an image to cover a width × height area without stretching, centred.
// Edges crop when the aspect ratios differ.
export function coverImage(image: Phaser.GameObjects.Image, width: number, height: number): void {
  image.setOrigin(0.5, 0.5);
  image.setPosition(width / 2, height / 2);
  image.setScale(Math.max(width / image.width, height / image.height));
}

// Screen position of a point given as fractions (0–1) of a covered image's source.
export function pointOnImage(image: Phaser.GameObjects.Image, u: number, v: number): { x: number; y: number } {
  return {
    x: image.x + (u - 0.5) * image.displayWidth,
    y: image.y + (v - 0.5) * image.displayHeight,
  };
}
