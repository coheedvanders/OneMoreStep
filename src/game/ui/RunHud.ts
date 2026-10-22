import Phaser from 'phaser';
import { LOGICAL_WIDTH } from '../config/gameConfig';
import { OPENING } from '../config/openingConfig';
import { RUN } from '../config/runConfig';

// Run-loop UI (GAME_DESIGN.md §2 Core loop): the tier banner, the best-platform line
// across the world, and the game-over panel. Visual only: it reads the
// run's numbers and never touches physics or input. Look and wording are TEMPORARY
// (Open); fonts and colours follow the home screen's temporary typography.

const DEPTH = 130;
const BANNER_SIZE = 44;

function textStyle(size: number, color: string = OPENING.text.promptColor): Phaser.Types.GameObjects.Text.TextStyle {
  return {
    fontFamily: OPENING.text.fontFamily,
    fontStyle: 'bold',
    fontSize: `${size}px`,
    color,
    stroke: OPENING.text.promptStroke,
    strokeThickness: Math.round(size * 0.16),
    align: 'center',
  };
}

export interface RunSummary {
  title: string;
  platform: number;
  best: number;
  newBest: boolean;
  tierName: string;
  treats: number; // collected this run
}

export class RunHud {
  private readonly banner: Phaser.GameObjects.Text;
  private panel?: Phaser.GameObjects.Container;
  private width = 0;
  private height = 0;

  constructor(private readonly scene: Phaser.Scene) {
    this.banner = scene.add.text(0, 0, '', textStyle(BANNER_SIZE, OPENING.text.titleColor)).setOrigin(0.5).setScrollFactor(0).setDepth(DEPTH).setAlpha(0);
    this.banner.setStroke(OPENING.text.titleStroke, Math.round(BANNER_SIZE * 0.18));
  }

  // A dashed line across the world at the record platform's height (world y), labelled BEST.
  addBestLine(worldY: number): void {
    const g = this.scene.add.graphics().setDepth(1);
    // White dashes on a dark outline, so the line reads on both the leafy and the
    // pale cloud tiers.
    for (const [width, color, alpha] of [[9, 0x3f7a5a, 0.7], [4, 0xffffff, 0.95]] as const) {
      g.lineStyle(width, color, alpha);
      for (let x = 0; x < LOGICAL_WIDTH; x += 36) g.lineBetween(x, worldY, Math.min(x + 20, LOGICAL_WIDTH), worldY);
    }
    this.scene.add.text(LOGICAL_WIDTH - 12, worldY - 6, RUN.copy.bestLine, textStyle(24)).setOrigin(1, 1).setDepth(1);
  }

  showBanner(text: string): void {
    const { scene, banner } = this;
    scene.tweens.killTweensOf(banner);
    banner.setText(text).setAlpha(0);
    scene.tweens.chain({
      targets: banner,
      tweens: [
        { alpha: 1, duration: RUN.bannerFadeMs },
        { alpha: 1, duration: RUN.bannerHoldMs },
        { alpha: 0, duration: RUN.bannerFadeMs },
      ],
    });
  }

  showSummary(summary: RunSummary): void {
    const { scene } = this;
    this.panel?.destroy();
    const lines: Phaser.GameObjects.GameObject[] = [];
    const shade = scene.add.rectangle(0, 0, 4000, 4000, 0x1d3a2b, 0.45);
    const box = scene.add.graphics();
    box.fillStyle(0xfff6e6, 0.94).fillRoundedRect(-280, -230, 560, 460, 36);
    box.lineStyle(6, 0x3f7a5a, 1).strokeRoundedRect(-280, -230, 560, 460, 36);
    const title = scene.add.text(0, -160, summary.title, textStyle(52, OPENING.text.titleColor)).setOrigin(0.5);
    title.setStroke(OPENING.text.titleStroke, 9);
    const dark = (y: number, text: string, size = 36) =>
      scene.add.text(0, y, text, { ...textStyle(size, '#3f2a1a'), strokeThickness: 0 }).setOrigin(0.5);
    lines.push(shade, box, title);
    lines.push(dark(-75, `${RUN.copy.platform}  ${summary.platform}`));
    lines.push(dark(-20, `${RUN.copy.best}  ${summary.best}`));
    if (summary.newBest) lines.push(scene.add.text(0, 32, RUN.copy.newBest, textStyle(34, '#ffd34d')).setOrigin(0.5));
    lines.push(dark(80, `${RUN.copy.reached}: ${summary.tierName}`, 28));
    lines.push(dark(118, `${RUN.copy.treats}  +${summary.treats}`, 26));
    const prompt = scene.add.text(0, 165, RUN.copy.retry, textStyle(40)).setOrigin(0.5);
    lines.push(prompt);
    scene.tweens.add({ targets: prompt, alpha: 0.45, duration: 600, yoyo: true, repeat: -1 });
    this.panel = scene.add.container(0, 0, lines).setScrollFactor(0).setDepth(DEPTH + 1);
    this.layout(this.width, this.height);
  }

  layout(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.banner.setPosition(width / 2, height * 0.22);
    this.panel?.setPosition(width / 2, height * 0.45);
  }
}
