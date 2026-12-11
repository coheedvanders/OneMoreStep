import type Phaser from 'phaser';
import { TEXTURE_BUDGET } from '../config/textureConfig';
import { currentWorld, loadImage, textureKey } from '../content/content';
import type { WorldContent } from '../../../shared/src/content/schema';
import { mix } from '../../../shared/src/levels/stages';

// The world's background tiers (GAME_DESIGN.md §8), in the order of its world.json
// tiers (The Sprout Trail: Starting → Lower → Mid → Higher → Peak). Decoration only;
// never collision.
export function loadBackgrounds(scene: Phaser.Scene, world: WorldContent = currentWorld()): void {
  for (const tier of world.tiers) loadImage(scene, tier.background, TEXTURE_BUDGET.background);
}

// Tier progression (GAME_DESIGN.md §8). Progress runs 0 → 1 across the climb; each
// tier starts at its world.json backgroundStart (The Sprout Trail: Starting 0–15%,
// Lower 15–35%, Mid 35–55%, Higher 55–80%, Peak 80–100%; Confirmed as the starting
// distribution, 2026-10-21). The values below are tuning.
export const BACKGROUND = {
  // Blending toward the next tier starts this much progress before its boundary
  // and completes at the boundary.
  blendBefore: 0.06,
  // Hysteresis: progress only goes back down once the pet is this far (as a fraction
  // of the level) below the progress currently shown, so hopping around near a
  // boundary can't flip the background back and forth. A real fall still does.
  dropTolerance: 0.03,
  // How quickly the shown progress eases toward the pet's height (per second), so
  // each landing blends in rather than stepping.
  easePerSecond: 3,
  // Images are drawn this much larger than "cover" so they have room to drift.
  parallaxOversize: 1.12,
  // How quickly the backgrounds' sub-stage tint eases toward the floor stood on (per
  // second); the platforms carry their own floor's tint, so the climb shades gradually.
  tintEasePerSecond: 1.5,
};

const smoothstep = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

// Screen-fixed background layers that crossfade by level progress and drift slowly
// downward as the pet rises (parallax). Decorative only; no physics.
export class BackgroundController {
  private readonly images: Phaser.GameObjects.Image[];
  private readonly tierIds: string[];
  private readonly tierStarts: number[];
  private width = 0;
  private height = 0;
  private progress = 0; // shown (eased) progress
  private tint = 0xffffff; // the visual sub-stage's tint, eased (levels/stages.ts)
  private anchor = 0; // progress after hysteresis, before easing

  constructor(scene: Phaser.Scene, world: WorldContent = currentWorld()) {
    this.tierIds = world.tiers.map((t) => t.id);
    this.tierStarts = world.tiers.map((t) => t.backgroundStart);
    this.images = world.tiers.map((tier, i) =>
      scene.add.image(0, 0, textureKey(tier.background)).setScrollFactor(0).setDepth(-20 - world.tiers.length + i).setVisible(false),
    );
  }

  get shownProgress(): number {
    return this.progress;
  }

  // Feed the pet's current level progress (0–1) once per frame. Applies hysteresis,
  // then eases the shown progress toward it.
  follow(target: number, dt: number): void {
    const t = clamp01(target);
    if (t > this.anchor || t < this.anchor - BACKGROUND.dropTolerance) this.anchor = t;
    this.setProgress(this.progress + (this.anchor - this.progress) * Math.min(1, dt * BACKGROUND.easePerSecond));
  }

  // Ease the backgrounds' tint toward `target` (the sub-stage of the floor stood on).
  // `snap` jumps straight there (a run's start).
  followTint(target: number, dt: number, snap = false): void {
    const next = snap ? target : mix(this.tint, target, Math.min(1, dt * BACKGROUND.tintEasePerSecond));
    if (next === this.tint) return;
    this.tint = next;
    for (const img of this.images) img.setTint(next);
  }

  // Jump straight to a progress value (initial state, tests).
  reset(progress: number): void {
    this.anchor = clamp01(progress);
    this.setProgress(this.anchor);
  }

  // Which tiers are showing and how strongly, for checks and debugging.
  get visibleTiers(): { tier: string; alpha: number }[] {
    return this.images
      .map((img, i) => ({ tier: this.tierIds[i], alpha: img.visible ? img.alpha : 0 }))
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

  // Show the tiers for a given progress (no hysteresis or easing).
  setProgress(progress: number): void {
    const p = (this.progress = clamp01(progress));
    const starts = this.tierStarts;
    const last = starts.length - 1;
    // The tier whose range contains p is fully shown; the next one fades in over
    // the blendBefore stretch that ends at its boundary.
    let lower = 0;
    while (lower < last && p >= starts[lower + 1]) lower++;
    const next = lower + 1;
    const blend = next <= last ? smoothstep(clamp01((p - (starts[next] - BACKGROUND.blendBefore)) / BACKGROUND.blendBefore)) : 0;

    this.images.forEach((img, i) => {
      const alpha = i === lower ? 1 : i === next ? blend : 0;
      img.setVisible(alpha > 0).setAlpha(alpha);
      if (alpha === 0) return;
      // Parallax: from when a tier starts fading in until it is replaced, it drifts
      // from its upper slack position to its lower one (scenery sinks as you rise).
      const from = Math.max(0, starts[i] - BACKGROUND.blendBefore);
      const to = i < last ? starts[i + 1] : 1;
      const local = clamp01((p - from) / (to - from));
      const slack = img.displayHeight - this.height;
      img.setPosition(this.width / 2, this.height / 2 - slack / 2 + local * slack);
    });
  }
}
