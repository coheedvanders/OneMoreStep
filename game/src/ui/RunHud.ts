import Phaser from 'phaser';
import { LOGICAL_WIDTH } from '../config/gameConfig';
import { OPENING } from '../config/openingConfig';
import { COMBO_FEEDBACK } from '../config/effectsConfig';
import { RUN } from '../config/runConfig';
import type { ComboStage } from '../state/floorCombo';
import { formatRunTime } from '../state/runRecordsStore';
import { colorOf, ensureHudFont, HUD_GLOW, hudText } from './hudFont';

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
  timeMs: number; // this run's duration
  longestMs: number; // the world's longest run, this one included
  newLongest: boolean;
  combo: number; // this run's best floor combo
  bestCombo: number; // the world's best combo, this one included
  newBestCombo: boolean;
}

export class RunHud {
  private readonly banner: Phaser.GameObjects.Text;
  // The floor counter: a small FLOOR label over a big number (2026-10-23 feedback: the
  // small "FLOOR 12" line went unnoticed), and a big centre banner every 100 floors.
  // Everything that changes during play is in the HUD font (hudFont.ts): changing a
  // BitmapText never sends a new texture to the GPU (iPhone playtest, 2026-10-23).
  private readonly floorLabel: Phaser.GameObjects.BitmapText;
  private readonly floor: Phaser.GameObjects.BitmapText;
  private readonly floorMilestone: Phaser.GameObjects.BitmapText;
  private readonly timer: Phaser.GameObjects.BitmapText;
  private readonly comboLabel: Phaser.GameObjects.BitmapText;
  private readonly comboCount: Phaser.GameObjects.BitmapText;
  // A soft glow behind the number (a tinted image), flashed on increases and stages.
  private readonly comboGlow: Phaser.GameObjects.Image;
  private readonly comboStageLabel: Phaser.GameObjects.BitmapText;
  // The big finish when a combo ends.
  private readonly comboFinish: Phaser.GameObjects.BitmapText;
  private readonly comboBar: Phaser.GameObjects.Graphics;
  private panel?: Phaser.GameObjects.Container;
  private width = 0;
  private height = 0;
  private top = 0;
  private comboShown = 0;
  private stageShown: ComboStage = 'none';
  private milestoneUntil = 0; // a stage's glow runs until then; plain increases leave it alone
  // The combo number's resting x (it shakes around it), and its running shake.
  private comboX = 20;
  // 1: at the left edge, growing right; -1: at the right edge (left-handed controls).
  private comboSide: 1 | -1 = 1;
  private comboShake?: Phaser.Tweens.Tween;

  constructor(private readonly scene: Phaser.Scene) {
    const fixed = <T extends Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth>(o: T) => o.setScrollFactor(0).setDepth(DEPTH);
    this.banner = fixed(scene.add.text(0, 0, '', textStyle(BANNER_SIZE, OPENING.text.titleColor)).setOrigin(0.5).setAlpha(0));
    this.banner.setStroke(OPENING.text.titleStroke, Math.round(BANNER_SIZE * 0.18));
    ensureHudFont(scene);
    this.floorLabel = fixed(hudText(scene, RUN.copy.floor, 22, '#fff6e6').setOrigin(0, 0.5));
    this.floor = fixed(hudText(scene, '0', RUN.floorCounterSize, '#fff6e6').setOrigin(0, 0.5));
    this.floorMilestone = fixed(hudText(scene, '', RUN.floorMilestone.size, '#ffd34d').setOrigin(0.5).setAlpha(0)).setDepth(DEPTH + 1);
    this.timer = fixed(hudText(scene, formatRunTime(0), 30, '#fff6e6').setOrigin(1, 0.5));
    this.comboLabel = fixed(hudText(scene, RUN.copy.combo, 24, '#fff6e6').setOrigin(0, 0.5).setVisible(false));
    this.comboGlow = fixed(scene.add.image(0, 0, HUD_GLOW).setAlpha(0)).setDepth(DEPTH - 1);
    this.comboCount = fixed(hudText(scene, '', COMBO_SIZE, COMBO_FEEDBACK.counter.colors.none).setOrigin(0, 0.5).setVisible(false));
    this.comboStageLabel = fixed(hudText(scene, '', 32).setOrigin(0, 0.5).setAlpha(0));
    this.comboFinish = fixed(hudText(scene, '', COMBO_FEEDBACK.finish.size, COMBO_FEEDBACK.counter.colors.max).setOrigin(0.5).setAlpha(0)).setDepth(DEPTH + 1);
    this.comboBar = fixed(scene.add.graphics());
    this.setFloor(0);
  }

  // The floor number's bottom edge on the screen (the best bubble sits under it).
  get floorNumberBottom(): number {
    return this.floor.y + this.floor.height / 2;
  }

  setFloor(n: number): void {
    this.floor.setText(String(n));
  }

  // Every RUN.floorMilestone.every floors: a big banner pops in at the centre, holds,
  // and fades, and the floor counter punches with it.
  showFloorMilestone(n: number): void {
    const { scene, floorMilestone: text } = this;
    const m = RUN.floorMilestone;
    scene.tweens.killTweensOf([text, this.floor]);
    text.setText(RUN.copy.floorMilestone(n)).setScale(0.4).setAlpha(1);
    scene.tweens.chain({
      targets: text,
      tweens: [
        { scale: 1.15, duration: m.popMs, ease: 'Back.Out' },
        { scale: 1, duration: 140 },
        { alpha: 1, duration: m.holdMs },
        { alpha: 0, scale: 1.1, duration: m.fadeMs },
      ],
    });
    this.floor.setScale(1.6).setTint(colorOf('#ffd34d'));
    scene.tweens.add({ targets: this.floor, scale: 1, duration: 360, ease: 'Back.Out', onComplete: () => this.floor.setTint(colorOf('#fff6e6')) });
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
    const x = this.comboSide > 0 ? this.comboLabel.x : this.comboLabel.x - COMBO_BAR.width;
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
    this.comboCount.setText(text).setTint(colorOf(color)).setAlpha(1).setVisible(true).setScale(1);
    // The glow sits behind the number's middle, a little bigger than it.
    const w = this.comboCount.width;
    this.comboGlow.setPosition(this.comboCount.x + (this.comboSide * w) / 2, this.comboCount.y).setDisplaySize(w * 1.6 + 70, COMBO_SIZE * 1.9).setTint(colorOf(color));
    const glowScale = { x: this.comboGlow.scaleX, y: this.comboGlow.scaleY };
    this.comboCount.setScale(punch);
    this.comboGlow.setScale(glowScale.x * punch, glowScale.y * punch);
    tweens.add({ targets: this.comboCount, scale: 1, duration: big ? c.punch.ms * 1.6 : c.punch.ms, ease: 'Back.Out' });
    tweens.add({ targets: this.comboGlow, scaleX: glowScale.x, scaleY: glowScale.y, duration: big ? c.punch.ms * 1.6 : c.punch.ms, ease: 'Back.Out' });
    // A sideways shake that dies out: on every increase, harder on reaching a stage.
    const shake = c.shake;
    if (big || !keepGlow) this.shakeCombo(reached && reached !== 'none' ? shake.stagePx[reached] : shake.px, reached && reached !== 'none' ? shake.stageMs : shake.ms);
    if (!keepGlow) {
      this.comboGlow.setAlpha(big ? 1 : c.glow.alpha);
      tweens.add({ targets: this.comboGlow, alpha: 0, duration: big?.glowMs ?? c.glow.ms, ease: 'Quad.In' });
      if (big) this.milestoneUntil = now + big.glowMs;
    }
    if (!reached || reached === 'none') return;
    const label = this.comboStageLabel;
    tweens.killTweensOf(label);
    const y = this.comboCount.y + 86;
    label.setText(RUN.copy.comboStage[reached]).setTint(colorOf(color)).setPosition(this.comboLabel.x, y + 12).setAlpha(1).setScale(reached === 'max' ? 1.25 : 1);
    tweens.add({ targets: label, y, duration: 160, ease: 'Back.Out' });
    tweens.add({ targets: label, alpha: 0, delay: c.milestone.labelMs * 0.6, duration: c.milestone.labelMs * 0.4 });
  }

  // Shake the combo number (and its glow) sideways around its resting x, `px` at first,
  // dying out over `ms`. A new shake replaces a running one, so they never pile up.
  private shakeCombo(px: number, ms: number): void {
    const cycles = COMBO_FEEDBACK.counter.shake.cycles;
    const count = this.comboCount;
    const glow = this.comboGlow;
    const glowX = this.comboX + (this.comboSide * count.width) / 2;
    this.comboShake?.stop();
    this.comboShake = this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: ms,
      onUpdate: (tween) => {
        const t = tween.getValue() ?? 1;
        const dx = Math.sin(t * Math.PI * 2 * cycles) * px * (1 - t);
        count.setX(this.comboX + dx);
        glow.setX(glowX + dx);
      },
      onComplete: () => count.setX(this.comboX),
      onStop: () => count.setX(this.comboX),
    });
  }

  // The combo ended: its total flashes and fades (if it was big enough to show); a big
  // one also gets a centre finish.
  endCombo(floors: number): void {
    if (floors >= COMBO_FEEDBACK.finish.from) this.showComboFinish(floors);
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

  private showComboFinish(floors: number): void {
    const f = COMBO_FEEDBACK.finish;
    const text = this.comboFinish;
    this.scene.tweens.killTweensOf(text);
    text.setText(RUN.copy.comboFinish(floors)).setY(this.height * 0.42).setScale(0.5).setAlpha(1);
    this.scene.tweens.chain({
      targets: text,
      tweens: [
        { scale: 1.1, duration: f.popMs, ease: 'Back.Out' },
        { scale: 1, duration: 120 },
        { alpha: 1, duration: f.holdMs },
        { alpha: 0, y: '-=30', duration: f.fadeMs },
      ],
    });
    // The finish shakes as it pops in.
    const s = COMBO_FEEDBACK.counter.shake;
    const x = this.width / 2;
    this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: s.finishMs,
      onUpdate: (tween) => {
        const t = tween.getValue() ?? 1;
        text.setX(x + Math.sin(t * Math.PI * 2 * s.cycles) * s.finishPx * (1 - t));
      },
      onComplete: () => text.setX(x),
    });
  }

  // Screen position just beside the combo number, towards the centre (for its treat pop-ups).
  get comboAnchor(): { x: number; y: number } {
    return { x: this.comboCount.x + this.comboSide * (this.comboCount.displayWidth + 75), y: this.comboCount.y };
  }

  // The combo's edge: the left, or the right with left-handed controls (owner, 2026-10-24).
  setComboSide(right: boolean): void {
    this.comboSide = right ? -1 : 1;
    const ox = right ? 1 : 0;
    for (const t of [this.comboLabel, this.comboCount, this.comboStageLabel]) t.setOrigin(ox, 0.5);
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

  // The game-over card (owner, 2026-10-27: a matrix): GAME OVER, then BEST | CURRENT
  // columns for PLATFORM, TIME and COMBO, a NEW BEST tag right of a row only when this
  // run set that record (its current value in gold too), then TAP TO RETRY.
  showSummary(summary: RunSummary): void {
    const { scene } = this;
    const copy = RUN.copy;
    const m = RUN.summary;
    this.panel?.destroy();
    const parts: Phaser.GameObjects.GameObject[] = [];
    const shade = scene.add.rectangle(0, 0, 4000, 4000, 0x1d3a2b, 0.45);
    const box = scene.add.graphics();
    const [w, h] = [m.width, m.height];
    box.fillStyle(0xfff6e6, 0.94).fillRoundedRect(-w / 2, -h / 2, w, h, 36);
    box.lineStyle(6, 0x3f7a5a, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 36);
    const title = scene.add.text(0, -h / 2 + 62, summary.title, textStyle(52, OPENING.text.titleColor)).setOrigin(0.5);
    title.setStroke(OPENING.text.titleStroke, 9);
    parts.push(shade, box, title);
    const ink = (size: number, color = '#3f2a1a') => ({ ...textStyle(size, color), strokeThickness: 0 });
    // The grid: a line under the heads, one between the rows, and BEST | CURRENT apart.
    const grid = scene.add.graphics();
    const rows = 3;
    const left = m.labelX - 10;
    const right = w / 2 - 24;
    const gridTop = m.headY - 24;
    const gridBottom = m.firstRowY + (rows - 0.5) * m.rowStep;
    grid.lineStyle(3, 0x3f7a5a, 0.8).lineBetween(left, m.firstRowY - m.rowStep / 2, right, m.firstRowY - m.rowStep / 2);
    grid.lineStyle(2, 0xd9c3a0, 1);
    for (let r = 1; r < rows; r++) grid.lineBetween(left, m.firstRowY + (r - 0.5) * m.rowStep, right, m.firstRowY + (r - 0.5) * m.rowStep);
    grid.lineBetween((m.bestX + m.currentX) / 2, gridTop, (m.bestX + m.currentX) / 2, gridBottom);
    parts.push(grid);
    parts.push(scene.add.text(m.bestX, m.headY, copy.best, ink(24, '#7a6a55')).setOrigin(0.5), scene.add.text(m.currentX, m.headY, copy.current, ink(24, '#7a6a55')).setOrigin(0.5));
    const row = (i: number, label: string, best: string, current: string, record: boolean) => {
      const y = m.firstRowY + i * m.rowStep;
      parts.push(
        scene.add.text(m.labelX, y, label, ink(30)).setOrigin(0, 0.5),
        scene.add.text(m.bestX, y, best, ink(32)).setOrigin(0.5),
        scene.add.text(m.currentX, y, current, record ? textStyle(32, '#ffd34d') : ink(32)).setOrigin(0.5),
      );
      if (record) parts.push(scene.add.text(m.tagX, y, copy.newBest, textStyle(20, '#ffd34d')).setOrigin(0, 0.5));
    };
    row(0, copy.platform, String(summary.best), String(summary.platform), summary.newBest);
    row(1, copy.time, formatRunTime(summary.longestMs), formatRunTime(summary.timeMs), summary.newLongest);
    row(2, copy.combo, String(summary.bestCombo), String(summary.combo), summary.newBestCombo);
    const prompt = scene.add.text(0, h / 2 - 56, copy.retry, textStyle(40)).setOrigin(0.5);
    parts.push(prompt);
    scene.tweens.add({ targets: prompt, alpha: 0.45, duration: 600, yoyo: true, repeat: -1 });
    this.panel = scene.add.container(0, 0, parts).setScrollFactor(0).setDepth(DEPTH + 1);
    this.layout(this.width, this.height, this.top);
  }

  // `top`: the first free row under the device's safe area.
  layout(width: number, height: number, top: number): void {
    this.width = width;
    this.height = height;
    this.top = top;
    this.banner.setPosition(width / 2, height * 0.22);
    this.floorLabel.setPosition(20, top + 22);
    this.floor.setPosition(20, top + 62);
    this.floorMilestone.setPosition(width / 2, height * 0.34);
    // Left of the menu's pause button in the corner.
    this.timer.setPosition(width - 20 - RUN.menu.buttonSize - 14, top + 30);
    this.comboX = this.comboSide > 0 ? 20 : width - 20;
    this.comboLabel.setPosition(this.comboX, height * 0.3);
    this.comboShake?.stop();
    this.comboCount.setPosition(this.comboX, height * 0.3 + 52);
    this.comboGlow.setPosition(this.comboX, height * 0.3 + 52);
    this.comboFinish.setPosition(width / 2, height * 0.42);
    this.panel?.setPosition(width / 2, height * 0.45);
  }
}
