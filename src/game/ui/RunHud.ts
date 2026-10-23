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
  // The screen-edge glow (mid and max, and a flash on reaching any stage) and the big
  // finish when a combo ends.
  private readonly comboEdge: Phaser.GameObjects.Graphics;
  private edgeStage: ComboStage = 'none';
  private edgeFlashUntil = 0;
  private edgeFlashAmount = 0;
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
    this.comboEdge = fixed(scene.add.graphics()).setDepth(DEPTH - 2).setAlpha(0);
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
    this.updateEdge(stage);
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
    this.comboCount.setText(text).setTint(colorOf(color)).setAlpha(1).setVisible(true).setScale(1);
    // The glow sits behind the number's middle, a little bigger than it.
    const w = this.comboCount.width;
    this.comboGlow.setPosition(this.comboCount.x + w / 2, this.comboCount.y).setDisplaySize(w * 1.6 + 70, COMBO_SIZE * 1.9).setTint(colorOf(color));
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
    // A bright flash of the screen's edges (the camera never shakes: on a phone it read as a stutter).
    this.edgeFlashUntil = now + COMBO_FEEDBACK.edgeFlash.ms;
    this.edgeFlashAmount = COMBO_FEEDBACK.edgeFlash.amount[reached];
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
    const glowX = this.comboX + count.width / 2;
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

  // The screen-edge glow: drawn when the stage changes (strips fading inward on the left,
  // right and top edges, clear of the touch controls at the bottom), breathing while shown.
  private updateEdge(stage: ComboStage): void {
    const cfg = COMBO_FEEDBACK.edge;
    const g = this.comboEdge;
    if (stage !== this.edgeStage) {
      this.edgeStage = stage;
      this.scene.tweens.killTweensOf(g);
      this.drawEdge(stage);
    }
    const now = this.scene.time.now;
    const flash = now < this.edgeFlashUntil ? this.edgeFlashAmount * ((this.edgeFlashUntil - now) / COMBO_FEEDBACK.edgeFlash.ms) : 0;
    const base = cfg.alpha[stage];
    if (base <= 0 && flash <= 0) {
      if (!this.scene.tweens.isTweening(g)) g.setAlpha(0);
      return;
    }
    const breathing = base * (1 - cfg.pulse / 2 + (cfg.pulse / 2) * Math.sin((now / cfg.pulseMs) * Math.PI * 2));
    g.setAlpha(Math.min(1, breathing + flash));
  }

  private drawEdge(stage: ComboStage): void {
    const g = this.comboEdge.clear();
    if (stage === 'none') return;
    const c = Phaser.Display.Color.HexStringToColor(COMBO_FEEDBACK.counter.colors[stage]).color;
    const w = COMBO_FEEDBACK.edge.widthPx;
    const { width, height } = this;
    g.fillGradientStyle(c, c, c, c, 1, 0, 1, 0).fillRect(0, 0, w, height);
    g.fillGradientStyle(c, c, c, c, 0, 1, 0, 1).fillRect(width - w, 0, w, height);
    g.fillGradientStyle(c, c, c, c, 1, 1, 0, 0).fillRect(0, 0, width, w);
  }

  // The combo ended: its total flashes and fades (if it was big enough to show); a big
  // one also gets a centre finish, and the edge glow fades out.
  endCombo(floors: number): void {
    if (this.edgeStage !== 'none') {
      this.edgeStage = 'none';
      this.scene.tweens.killTweensOf(this.comboEdge);
      this.scene.tweens.add({ targets: this.comboEdge, alpha: 0, duration: COMBO_FEEDBACK.edge.fadeMs, onComplete: () => this.comboEdge.clear() });
    }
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
    this.floorLabel.setPosition(20, top + 22);
    this.floor.setPosition(20, top + 62);
    this.floorMilestone.setPosition(width / 2, height * 0.34);
    this.timer.setPosition(width - 20, top + 30);
    this.comboLabel.setPosition(20, height * 0.3);
    this.comboX = 20;
    this.comboShake?.stop();
    this.comboCount.setPosition(this.comboX, height * 0.3 + 52);
    this.comboGlow.setPosition(20, height * 0.3 + 52);
    this.comboFinish.setPosition(width / 2, height * 0.42);
    this.drawEdge(this.edgeStage);
    this.panel?.setPosition(width / 2, height * 0.45);
  }
}
