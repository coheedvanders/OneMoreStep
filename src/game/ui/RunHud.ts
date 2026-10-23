import Phaser from 'phaser';
import { LOGICAL_WIDTH } from '../config/gameConfig';
import { OPENING } from '../config/openingConfig';
import { COMBO_FEEDBACK } from '../config/effectsConfig';
import { RUN } from '../config/runConfig';
import type { ComboStage } from '../state/floorCombo';
import { formatRunTime } from '../state/runRecordsStore';

// Run-loop UI (GAME_DESIGN.md §2 Core loop): the tier banner, the best-platform line
// across the world, the floor counter and run timer at the top corners, the floor
// combo at the left edge (owner, 2026-10-23; its number punches on every increase and
// takes the aura stage's colour, and reaching a stage adds a glow and a short label:
// COMBO_FEEDBACK), and the game-over panel. Visual only:
// it reads the run's numbers and never touches physics or input. Look and wording are
// TEMPORARY (Open); fonts and colours follow the home screen's temporary typography.

const DEPTH = 130;
const BANNER_SIZE = 44;
const COMBO_BAR = { width: 120, height: 10 } as const;
const COMBO_SIZE = 76; // px: the number, the combo's main element
const STAGE_RANK: Record<ComboStage, number> = { none: 0, min: 1, mid: 2, max: 3 };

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
  timeMs: number; // this run's duration
  longestMs: number; // the world's longest run, this one included
  newLongest: boolean;
  combo: number; // this run's best floor combo
  bestCombo: number; // the world's best combo, this one included
  newBestCombo: boolean;
}

export class RunHud {
  private readonly banner: Phaser.GameObjects.Text;
  private readonly floor: Phaser.GameObjects.Text;
  private readonly timer: Phaser.GameObjects.Text;
  private readonly comboLabel: Phaser.GameObjects.Text;
  private readonly comboCount: Phaser.GameObjects.Text;
  // A thick light halo behind the number, flashed on increases and stages.
  private readonly comboGlow: Phaser.GameObjects.Text;
  private readonly comboStageLabel: Phaser.GameObjects.Text;
  private readonly comboBar: Phaser.GameObjects.Graphics;
  private panel?: Phaser.GameObjects.Container;
  private width = 0;
  private height = 0;
  private top = 0;
  private comboShown = 0;
  private stageShown: ComboStage = 'none';
  private milestoneUntil = 0; // a stage's glow runs until then; plain increases leave it alone

  constructor(private readonly scene: Phaser.Scene) {
    const fixed = <T extends Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth>(o: T) => o.setScrollFactor(0).setDepth(DEPTH);
    this.banner = fixed(scene.add.text(0, 0, '', textStyle(BANNER_SIZE, OPENING.text.titleColor)).setOrigin(0.5).setAlpha(0));
    this.banner.setStroke(OPENING.text.titleStroke, Math.round(BANNER_SIZE * 0.18));
    this.floor = fixed(scene.add.text(0, 0, '', textStyle(30, '#fff6e6')).setOrigin(0, 0.5));
    this.timer = fixed(scene.add.text(0, 0, formatRunTime(0), textStyle(30, '#fff6e6')).setOrigin(1, 0.5));
    this.comboLabel = fixed(scene.add.text(0, 0, RUN.copy.combo, textStyle(24, '#fff6e6')).setOrigin(0, 0.5).setVisible(false));
    this.comboGlow = fixed(scene.add.text(0, 0, '', { ...textStyle(COMBO_SIZE, '#fff6e6'), stroke: '#fff6e6', strokeThickness: 26 }).setOrigin(0, 0.5).setAlpha(0));
    this.comboGlow.setDepth(DEPTH - 1);
    this.comboCount = fixed(scene.add.text(0, 0, '', { ...textStyle(COMBO_SIZE, COMBO_FEEDBACK.counter.colors.none), strokeThickness: Math.round(COMBO_SIZE * 0.2) }).setOrigin(0, 0.5).setVisible(false));
    this.comboStageLabel = fixed(scene.add.text(0, 0, '', textStyle(32, '#fff6e6')).setOrigin(0, 0.5).setAlpha(0));
    this.comboBar = fixed(scene.add.graphics());
    this.setFloor(0);
  }

  setFloor(n: number): void {
    this.floor.setText(`${RUN.copy.floor} ${n}`);
  }

  setTime(ms: number): void {
    this.timer.setText(formatRunTime(ms));
  }

  // The combo going now (floors), the share of its window left, and its aura stage;
  // 0 floors hides it. Shown from RUN.combo.showFrom floors.
  setCombo(floors: number, windowLeft: number, stage: ComboStage = 'none'): void {
    const show = floors >= RUN.combo.showFrom;
    if (show && floors !== this.comboShown) {
      const reached = STAGE_RANK[stage] > STAGE_RANK[this.stageShown] && stage !== 'none' ? stage : null;
      this.punchCombo(String(floors), stage, reached);
      if (reached) this.stageShown = reached;
    }
    if (show) this.comboShown = floors;
    this.comboLabel.setVisible(show).setAlpha(1);
    this.comboCount.setVisible(show || this.scene.tweens.isTweening(this.comboCount));
    const g = this.comboBar.clear();
    if (!show) return;
    const x = this.comboLabel.x;
    const y = this.comboCount.y + 52;
    g.fillStyle(0x1d3a2b, 0.7).fillRoundedRect(x, y, COMBO_BAR.width, COMBO_BAR.height, 5);
    if (windowLeft > 0) g.fillStyle(Phaser.Display.Color.HexStringToColor(COMBO_FEEDBACK.counter.colors[stage]).color, 1).fillRoundedRect(x, y, Math.max(COMBO_BAR.height, COMBO_BAR.width * windowLeft), COMBO_BAR.height, 5);
    g.lineStyle(2, 0xffffff, 0.9).strokeRoundedRect(x, y, COMBO_BAR.width, COMBO_BAR.height, 5);
  }

  // A new combo number: a quick punch that settles, a short glow, in the stage's colour.
  // Reaching a stage (`reached`, once per combo) punches harder, glows longer, and shows
  // its label; max is the strongest. A fast run of increases restarts the punch rather
  // than piling animations up.
  private punchCombo(text: string, stage: ComboStage, reached: ComboStage | null): void {
    const c = COMBO_FEEDBACK.counter;
    const big = reached && reached !== 'none' ? c.milestone[reached] : null;
    const color = c.colors[stage];
    const tweens = this.scene.tweens;
    const now = this.scene.time.now;
    const keepGlow = !big && now < this.milestoneUntil;
    tweens.killTweensOf(this.comboCount);
    if (!keepGlow) tweens.killTweensOf(this.comboGlow);
    // A plain increase during a stage's punch never shrinks it.
    const punch = keepGlow ? Math.max(this.comboCount.scale, c.punch.scale) : (big?.scale ?? c.punch.scale);
    this.comboCount.setText(text).setColor(color).setAlpha(1).setVisible(true).setScale(punch);
    this.comboGlow.setText(text).setStroke(color, 26).setColor(color).setScale(punch);
    tweens.add({ targets: [this.comboCount, this.comboGlow], scale: 1, duration: big ? c.punch.ms * 1.6 : c.punch.ms, ease: 'Back.Out' });
    if (!keepGlow) {
      this.comboGlow.setAlpha(big ? 1 : c.glow.alpha);
      tweens.add({ targets: this.comboGlow, alpha: 0, duration: big?.glowMs ?? c.glow.ms, ease: 'Quad.In' });
      if (big) this.milestoneUntil = now + big.glowMs;
    }
    if (!reached || reached === 'none') return;
    const label = this.comboStageLabel;
    tweens.killTweensOf(label);
    const y = this.comboCount.y + 86;
    label.setText(RUN.copy.comboStage[reached]).setColor(color).setPosition(this.comboLabel.x, y + 12).setAlpha(1).setScale(reached === 'max' ? 1.25 : 1);
    tweens.add({ targets: label, y, duration: 160, ease: 'Back.Out' });
    tweens.add({ targets: label, alpha: 0, delay: c.milestone.labelMs * 0.6, duration: c.milestone.labelMs * 0.4 });
  }

  // The combo ended: its total flashes and fades (if it was big enough to show).
  endCombo(floors: number): void {
    this.comboBar.clear();
    this.comboLabel.setVisible(false);
    this.comboShown = 0;
    this.stageShown = 'none';
    this.milestoneUntil = 0;
    this.scene.tweens.killTweensOf(this.comboGlow);
    this.comboGlow.setAlpha(0);
    if (floors < RUN.combo.showFrom) {
      this.comboCount.setVisible(false);
      return;
    }
    this.scene.tweens.killTweensOf(this.comboCount);
    this.comboCount.setText(RUN.copy.comboEnded(floors)).setVisible(true).setAlpha(1).setScale(1.2);
    this.scene.tweens.add({ targets: this.comboCount, scale: 1, alpha: 0, delay: 500, duration: 500, onComplete: () => this.comboCount.setVisible(false) });
  }

  // Screen position just right of the combo number (for its treat pop-ups).
  get comboAnchor(): { x: number; y: number } {
    return { x: this.comboCount.x + this.comboCount.displayWidth + 75, y: this.comboCount.y };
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
    const copy = RUN.copy;
    this.panel?.destroy();
    const lines: Phaser.GameObjects.GameObject[] = [];
    const shade = scene.add.rectangle(0, 0, 4000, 4000, 0x1d3a2b, 0.45);
    const box = scene.add.graphics();
    box.fillStyle(0xfff6e6, 0.94).fillRoundedRect(-290, -300, 580, 600, 36);
    box.lineStyle(6, 0x3f7a5a, 1).strokeRoundedRect(-290, -300, 580, 600, 36);
    const title = scene.add.text(0, -235, summary.title, textStyle(52, OPENING.text.titleColor)).setOrigin(0.5);
    title.setStroke(OPENING.text.titleStroke, 9);
    // A new record is drawn in gold.
    const line = (y: number, text: string, size = 36, record = false) =>
      scene.add.text(0, y, text, record ? textStyle(size, '#ffd34d') : { ...textStyle(size, '#3f2a1a'), strokeThickness: 0 }).setOrigin(0.5);
    lines.push(shade, box, title);
    lines.push(line(-165, `${copy.platform}  ${summary.platform}`));
    lines.push(line(-120, `${copy.best}  ${summary.best}`));
    if (summary.newBest) lines.push(line(-78, copy.newBest, 34, true));
    lines.push(line(-28, `${copy.time}  ${formatRunTime(summary.timeMs)}`, 32, summary.newLongest));
    lines.push(line(8, `${copy.longest}  ${formatRunTime(summary.longestMs)}`, 24));
    lines.push(line(52, `${copy.combo}  ${summary.combo}`, 32, summary.newBestCombo));
    lines.push(line(88, `${copy.bestCombo}  ${summary.bestCombo}`, 24));
    lines.push(line(136, `${copy.reached}: ${summary.tierName}`, 28));
    lines.push(line(174, `${copy.treats}  +${summary.treats}`, 26));
    const prompt = scene.add.text(0, 236, copy.retry, textStyle(40)).setOrigin(0.5);
    lines.push(prompt);
    scene.tweens.add({ targets: prompt, alpha: 0.45, duration: 600, yoyo: true, repeat: -1 });
    this.panel = scene.add.container(0, 0, lines).setScrollFactor(0).setDepth(DEPTH + 1);
    this.layout(this.width, this.height, this.top);
  }

  // `top`: the first free row under the device's safe area.
  layout(width: number, height: number, top: number): void {
    this.width = width;
    this.height = height;
    this.top = top;
    this.banner.setPosition(width / 2, height * 0.22);
    this.floor.setPosition(20, top + 30);
    this.timer.setPosition(width - 20, top + 30);
    this.comboLabel.setPosition(20, height * 0.3);
    this.comboCount.setPosition(20, height * 0.3 + 52);
    this.comboGlow.setPosition(20, height * 0.3 + 52);
    this.panel?.setPosition(width / 2, height * 0.45);
  }
}
