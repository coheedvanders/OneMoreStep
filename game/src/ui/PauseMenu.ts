import Phaser from 'phaser';
import { OPENING } from '../config/openingConfig';
import { RUN } from '../config/runConfig';
import { SETTING_IDS, type GameSettings, type SettingId } from '../state/settingsStore';

const SETTING_ROWS = SETTING_IDS;

// The run's menu (owner, 2026-10-24): a pause button in the top-right corner, and a
// panel that freezes the run and its timer (the scene does the freezing): RESUME,
// RESTART, CHANGE PET, WARP WORLD (change world) and HOME, then the switches: sound,
// screen shake, tips messages (the mana and double-jump bubbles) and floors to best.
// A World Generator test-play has no home, pet or world screens, so it shows only
// RESUME, RESTART and the switches. Look and wording TEMPORARY (RUN.menu,
// RUN.copy.menu), in the store panel's style.

const DEPTH = 210; // above the store panel
const BOX_W = 600;
const COLORS = { primary: 0x3f7a5a, plain: 0x7a6a55, on: 0x3f7a5a, off: 0x9a9a8c, ink: '#3f2a1a' } as const;

export type MenuAction = 'resume' | 'openAtlas' | 'restart' | 'changePet' | 'warpWorld' | 'home';

export interface PauseMenuHandlers {
  open(): void;
  action(action: MenuAction): void;
  toggle(id: SettingId, on: boolean): GameSettings;
  settings(): GameSettings;
}

interface Placed {
  o: Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Transform & Phaser.GameObjects.Components.Visible;
  dx: number;
  dy: number;
}

function textStyle(size: number, color: string = OPENING.text.promptColor, stroke = true): Phaser.Types.GameObjects.Text.TextStyle {
  return {
    fontFamily: OPENING.text.fontFamily,
    fontStyle: 'bold',
    fontSize: `${size}px`,
    color,
    stroke: OPENING.text.promptStroke,
    strokeThickness: stroke ? Math.round(size * 0.16) : 0,
  };
}

export class PauseMenu {
  private readonly button: Phaser.GameObjects.Container;
  private readonly placed: Placed[] = [];
  private readonly switches: { id: SettingId; bg: Phaser.GameObjects.Graphics; label: Phaser.GameObjects.Text }[] = [];
  private width = 720;
  private height = 1280;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly handlers: PauseMenuHandlers,
    private readonly actions: readonly MenuAction[],
  ) {
    const size = RUN.menu.buttonSize;
    const bg = scene.add.graphics();
    bg.fillStyle(0x1d3a2b, 0.55).fillCircle(0, 0, size / 2);
    bg.lineStyle(4, 0xfff6e6, 0.95).strokeCircle(0, 0, size / 2);
    // Two bars: the pause sign.
    bg.fillStyle(0xfff6e6, 1).fillRoundedRect(-size * 0.17, -size * 0.2, size * 0.12, size * 0.4, 3).fillRoundedRect(size * 0.05, -size * 0.2, size * 0.12, size * 0.4, 3);
    this.button = scene.add.container(0, 0, [bg]).setScrollFactor(0).setDepth(150).setSize(size, size);
    this.button.setInteractive({ useHandCursor: true }).on(Phaser.Input.Events.POINTER_DOWN, () => this.handlers.open());
  }

  get isOpen(): boolean {
    return this.placed.length > 0;
  }

  // The button's place: the top-right corner, below the safe area.
  layout(width: number, height: number, top: number): void {
    this.width = width;
    this.height = height;
    const size = RUN.menu.buttonSize;
    this.button.setPosition(width - RUN.menu.margin - size / 2, top + RUN.menu.margin + size / 2);
    this.placeAll();
  }

  setButtonVisible(on: boolean): void {
    this.button.setVisible(on);
  }

  show(): void {
    if (this.isOpen) return;
    const copy = RUN.copy.menu;
    const scene = this.scene;
    const rowH = 84;
    const switchH = 72;
    const boxH = 130 + this.actions.length * rowH + 40 + SETTING_ROWS.length * switchH + 40;
    const top = -boxH / 2;
    // The shade takes every tap outside the panel, so nothing under it reacts.
    this.add(scene.add.rectangle(0, 0, 4000, 4000, 0x1d3a2b, 0.6).setInteractive(), 0, 0);
    const box = scene.add.graphics();
    box.fillStyle(0xfff6e6, 0.97).fillRoundedRect(-BOX_W / 2, top, BOX_W, boxH, 36);
    box.lineStyle(6, 0x3f7a5a, 1).strokeRoundedRect(-BOX_W / 2, top, BOX_W, boxH, 36);
    this.add(box, 0, 0);
    const heading = scene.add.text(0, 0, copy.title, textStyle(52, OPENING.text.titleColor)).setOrigin(0.5);
    heading.setStroke(OPENING.text.titleStroke, 8);
    this.add(heading, 0, top + 70);

    let y = top + 140 + rowH / 2;
    for (const action of this.actions) {
      this.actionButton(copy.actions[action], action === 'resume' ? COLORS.primary : COLORS.plain, y, () => this.handlers.action(action));
      y += rowH;
    }
    y += 30;
    const settings = this.handlers.settings();
    for (const id of SETTING_ROWS) {
      this.add(scene.add.text(0, 0, copy.switches[id], textStyle(30, COLORS.ink, false)).setOrigin(0, 0.5), -BOX_W / 2 + 50, y);
      const bg = this.add(scene.add.graphics(), 180, y);
      const label = this.add(scene.add.text(0, 0, '', textStyle(26, '#ffffff', false)).setOrigin(0.5), 180, y);
      const zone = this.add(scene.add.zone(0, 0, 170, 60).setInteractive({ useHandCursor: true }), 180, y);
      zone.on(Phaser.Input.Events.POINTER_DOWN, () => this.flip(id));
      this.switches.push({ id, bg, label });
      y += switchH;
    }
    this.drawSwitches(settings);
    this.placeAll();
  }

  hide(): void {
    for (const { o } of this.placed) o.destroy();
    this.placed.length = 0;
    this.switches.length = 0;
  }

  private flip(id: SettingId): void {
    const on = !this.handlers.settings()[id];
    this.drawSwitches(this.handlers.toggle(id, on));
  }

  private drawSwitches(settings: GameSettings): void {
    const copy = RUN.copy.menu;
    for (const s of this.switches) {
      const on = settings[s.id];
      // Controls reads LEFT or RIGHT, both fine, so it keeps the "on" colour.
      const hands = s.id === 'leftHanded';
      s.bg.clear().fillStyle(on || hands ? COLORS.on : COLORS.off, 1).fillRoundedRect(-80, -28, 160, 56, 28);
      s.bg.lineStyle(3, 0xfff6e6, 1).strokeRoundedRect(-80, -28, 160, 56, 28);
      s.label.setText(hands ? (on ? copy.hands.left : copy.hands.right) : on ? copy.on : copy.off);
    }
  }

  private actionButton(label: string, color: number, dy: number, onPress: () => void): void {
    const w = 440;
    const h = 68;
    const bg = this.add(this.scene.add.graphics(), 0, dy);
    bg.fillStyle(color, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 26);
    bg.lineStyle(4, 0xfff6e6, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 26);
    this.add(this.scene.add.text(0, 0, label, textStyle(32, '#ffffff')).setOrigin(0.5), 0, dy);
    const zone = this.add(this.scene.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true }), 0, dy);
    zone.on(Phaser.Input.Events.POINTER_DOWN, onPress);
  }

  private placeAll(): void {
    const cx = this.width / 2;
    const cy = this.height * 0.5;
    for (const { o, dx, dy } of this.placed) o.setPosition(cx + dx, cy + dy);
  }

  private add<T extends Placed['o'] & Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth>(o: T, dx: number, dy: number): T {
    o.setScrollFactor(0).setDepth(DEPTH);
    this.placed.push({ o, dx, dy });
    return o;
  }
}
