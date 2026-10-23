import Phaser from 'phaser';

// A paw-print shockwave (Choco's Pawquake, owner 2026-10-23): a paw print and a ring
// that grow and fade, with sparks flying outward. TEMPORARY drawing in code until the
// owner's art exists (see ASSET_INVENTORY.md, "Assets needed"); any skill may use it.
// Purely visual and independent of the pet sprite: it plays once where it is spawned,
// stays put while the pet moves on, and removes itself when done.

export interface PawBurstLook {
  durationMs: number;
  pawSize: number; // px, at its largest
  ringSize: number; // px across, at its largest
  sparks: number;
  sparkDistance: number; // px
  colors: readonly number[]; // [ring and paw outline, paw fill, sparks' third colour]
}

const PAW_KEY = 'fx:paw';
const RING_KEY = 'fx:ring';
const SPARK_KEY = 'fx:spark';
const TEXTURE = 128; // drawn size of the paw and ring textures (2× for sharpness)

// Draw the three shapes once (white or in the look's colours; sparks are tinted).
function ensureTextures(scene: Phaser.Scene, colors: readonly number[]): void {
  const [mint, cream, gold] = colors;
  if (!scene.textures.exists(PAW_KEY)) {
    const g = scene.make.graphics({}, false);
    const c = TEXTURE / 2;
    const draw = (fill: number, line: number) => {
      g.fillStyle(fill, 1).lineStyle(6, line, 1);
      g.fillEllipse(c, c + 16, 54, 44).strokeEllipse(c, c + 16, 54, 44);
      for (const [dx, dy] of [[-30, -10], [-11, -30], [11, -30], [30, -10]]) g.fillCircle(c + dx, c + dy, 12).strokeCircle(c + dx, c + dy, 12);
    };
    draw(cream, gold);
    g.generateTexture(PAW_KEY, TEXTURE, TEXTURE);
    g.destroy();
  }
  if (!scene.textures.exists(RING_KEY)) {
    const g = scene.make.graphics({}, false);
    g.lineStyle(10, mint, 0.95).strokeCircle(TEXTURE / 2, TEXTURE / 2, TEXTURE / 2 - 8);
    g.lineStyle(4, cream, 0.9).strokeCircle(TEXTURE / 2, TEXTURE / 2, TEXTURE / 2 - 18);
    g.generateTexture(RING_KEY, TEXTURE, TEXTURE);
    g.destroy();
  }
  if (!scene.textures.exists(SPARK_KEY)) {
    const g = scene.make.graphics({}, false);
    g.fillStyle(0xffffff, 1).fillCircle(8, 8, 7);
    g.generateTexture(SPARK_KEY, 16, 16);
    g.destroy();
  }
}

export function playPawBurst(scene: Phaser.Scene, x: number, y: number, look: PawBurstLook, depth: number): void {
  ensureTextures(scene, look.colors);
  const d = look.durationMs;
  const ring = scene.add.image(x, y, RING_KEY).setDepth(depth).setScale((look.ringSize * 0.25) / TEXTURE);
  scene.tweens.add({ targets: ring, scale: look.ringSize / TEXTURE, alpha: 0, duration: d, ease: 'Cubic.Out', onComplete: () => ring.destroy() });
  const paw = scene.add.image(x, y + 6, PAW_KEY).setDepth(depth).setScale((look.pawSize * 0.55) / TEXTURE);
  scene.tweens.add({ targets: paw, scale: look.pawSize / TEXTURE, alpha: 0, duration: d * 1.1, ease: 'Back.Out', onComplete: () => paw.destroy() });
  for (let i = 0; i < look.sparks; i++) {
    // Spread over the upper and side directions, so the sparks read as a burst from the stomp.
    const angle = Math.PI + (i / Math.max(1, look.sparks - 1)) * Math.PI;
    const spark = scene.add.image(x, y, SPARK_KEY).setDepth(depth).setTint(look.colors[i % look.colors.length]).setScale(0.9);
    scene.tweens.add({
      targets: spark,
      x: x + Math.cos(angle) * look.sparkDistance,
      y: y + Math.sin(angle) * look.sparkDistance * 0.7,
      scale: 0.3,
      alpha: 0,
      duration: d,
      ease: 'Quad.Out',
      onComplete: () => spark.destroy(),
    });
  }
}
