import type Phaser from 'phaser';
import { ASSETS } from '../assets';

// World 1 background tiers (GAME_DESIGN.md §8), always in this order:
// Starting → Lower → Mid → Higher → Peak. Decoration only; never collision.
export const BACKGROUND_TIERS = ['starting', 'lower', 'mid', 'higher', 'peak'] as const;
export type BackgroundTier = (typeof BACKGROUND_TIERS)[number];

export function backgroundKey(tier: BackgroundTier): string {
  return `background-${tier}`;
}

export function loadBackgrounds(scene: Phaser.Scene): void {
  for (const tier of BACKGROUND_TIERS) scene.load.image(backgroundKey(tier), ASSETS.backgrounds[tier]);
}

// TEMPORARY tuning values (transition thresholds, blend length, and parallax are
// Open; GAME_DESIGN.md §8).
export const BACKGROUND = {
  // Tiers share the climb equally. Within each tier's share, it is shown alone for
  // this fraction, then crossfades into the next tier for the rest.
  holdFraction: 0.5,
  // Images are drawn this much larger than "cover" so they have room to drift.
  parallaxOversize: 1.12,
};

const smoothstep = (t: number) => t * t * (3 - 2 * t);

// Screen-fixed background layers that crossfade by climb progress (0 = start of the
// climb, 1 = top) and drift slowly downward as the pet rises (parallax).
export class BackgroundController {
  private readonly images: Phaser.GameObjects.Image[];
  private width = 0;
  private height = 0;
  private progress = 0;

  constructor(scene: Phaser.Scene) {
    this.images = BACKGROUND_TIERS.map((tier, i) =>
      scene.add.image(0, 0, backgroundKey(tier)).setScrollFactor(0).setDepth(-20 + i).setVisible(false),
    );
  }

  get tierPosition(): number {
    return this.progress * (BACKGROUND_TIERS.length - 1);
  }

  // Which tiers are showing and how strongly, for checks and debugging.
  get visibleTiers(): { tier: BackgroundTier; alpha: number }[] {
    return this.images
      .map((img, i) => ({ tier: BACKGROUND_TIERS[i], alpha: img.visible ? img.alpha : 0 }))
      .filter((v) => v.alpha > 0);
  }

  layout(width: number, height: number): void {
    this.width = width;
    this.height = height;
    for (const img of this.images) {
      img.setScale(Math.max(width / img.width, height / img.height) * BACKGROUND.parallaxOversize);
    }
    this.setProgress(this.progress);
  }

  setProgress(progress: number): void {
    this.progress = Math.min(1, Math.max(0, progress));
    const last = BACKGROUND_TIERS.length - 1;
    const pos = this.progress * last;
    const lower = Math.min(Math.floor(pos), last);
    const t = pos - lower;
    const blend = smoothstep(Math.min(1, Math.max(0, (t - BACKGROUND.holdFraction) / (1 - BACKGROUND.holdFraction))));

    this.images.forEach((img, i) => {
      const alpha = i === lower ? 1 : i === lower + 1 ? blend : 0;
      img.setVisible(alpha > 0).setAlpha(alpha);
      if (alpha === 0) return;
      // Parallax: across the part of the climb where this tier is visible, it drifts
      // from its upper slack position to its lower one (scenery sinks as you rise).
      const local = Math.min(1, Math.max(0, (pos - (i - 1)) / 2));
      const slack = img.displayHeight - this.height;
      img.setPosition(this.width / 2, this.height / 2 - slack / 2 + local * slack);
    });
  }
}
