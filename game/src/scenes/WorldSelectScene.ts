import Phaser from 'phaser';
import { BACKGROUND_COLOR, LOGICAL_WIDTH } from '../config/gameConfig';
import { OPENING } from '../config/openingConfig';
import { SCENE_KEYS } from '../config/sceneKeys';
import { GAME, loadImage, textureKey } from '../content/content';
import type { WorldAccess } from '../../../shared/src/content/worldOrder';
import { reportLoadErrors } from '../loading';
import { loadBestPlatforms } from '../state/bestPlatformStore';
import { hasAtlas } from '../state/atlasStore';
import type { ClimbType } from '../../../shared/src/levels/climb';
import { getSelectedWorld, setSelectedWorld, worldsWithAccess } from '../state/worldSelectionStore';
import { coverImage, fitCamera } from '../ui/coverImage';
import { createMenuButton } from '../ui/menuButton';
import { safeAreaInsets } from '../ui/safeArea';

// World selection (owner, 2026-10-22; GAME_DESIGN.md §1 "Worlds", §10.3): its own
// screen after pet selection, always shown (owner, 2026-10-24; it was skipped with one
// world). Every world is a card, in world order: its name over its first tier's
// background, and the player's best floor there (or "No best yet"); after them a
// greyed "Coming soon" card that can't be picked. Worlds open in order (worldOrder.ts); a locked card is
// greyed out with what opens it and can't be picked. The choice is saved at once and
// pre-selected next time. Under the cards (owner, 2026-10-26) ATLAS starts the world's
// atlas climb, its introduction, and ENDLESS its endless climbs, open once the world's
// atlas is found. Wording, look, and the background are TEMPORARY.

const CARD = { width: 600, height: 250, gap: 32, radius: 14 } as const;

interface WorldCard {
  access: WorldAccess;
  container: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Graphics;
}

export class WorldSelectScene extends Phaser.Scene {
  private background!: Phaser.GameObjects.Image;
  private shade!: Phaser.GameObjects.Rectangle;
  private title!: Phaser.GameObjects.Text;
  private cards: WorldCard[] = [];
  private comingSoon!: Phaser.GameObjects.Container;
  private atlasButton!: Phaser.GameObjects.Container;
  private endlessButton!: Phaser.GameObjects.Container;
  private endlessNote!: Phaser.GameObjects.Text;
  private selected!: string;
  private ready = false;
  private layoutScale = 1;

  constructor() {
    super(SCENE_KEYS.worldSelect);
  }

  preload(): void {
    reportLoadErrors(this);
    loadImage(this, GAME.opening.petSelect.background);
    for (const { world } of worldsWithAccess()) loadImage(this, world.tiers[0].background);
  }

  create(): void {
    const { text } = OPENING;
    this.selected = getSelectedWorld();
    this.ready = false;

    this.background = this.add.image(0, 0, textureKey(GAME.opening.petSelect.background));
    this.shade = this.add.rectangle(0, 0, 10, 10, 0x1d3a2b, 0.35).setOrigin(0);
    this.title = this.add
      .text(0, 0, OPENING.worldSelect.title, {
        fontFamily: text.fontFamily,
        fontStyle: 'bold',
        fontSize: '60px',
        color: text.titleColor,
        stroke: text.titleStroke,
        strokeThickness: 9,
        align: 'center',
      })
      .setOrigin(0.5, 0)
      .setShadow(0, 4, 'rgba(0, 0, 0, 0.25)', 8, true, true);

    const best = loadBestPlatforms(GAME.startWorld);
    this.cards = worldsWithAccess().map((access) => this.createCard(access, best[access.world.id] ?? null));
    this.comingSoon = this.createComingSoon();
    this.atlasButton = createMenuButton(this, OPENING.worldSelect.atlasButton, () => this.start('atlas'));
    this.endlessButton = createMenuButton(this, OPENING.worldSelect.endlessButton, () => this.start('endless'));
    this.endlessNote = this.add
      .text(0, 0, OPENING.worldSelect.endlessLocked, { fontFamily: text.fontFamily, fontStyle: 'bold', fontSize: '26px', color: '#fff6e6', stroke: '#10261b', strokeThickness: 5, align: 'center' })
      .setOrigin(0.5);
    this.layout();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
    });

    // Taps count once the fade-in has finished, so pet selection's START can't also
    // pick a world.
    const fade = Phaser.Display.Color.HexStringToColor(BACKGROUND_COLOR);
    this.cameras.main.fadeIn(OPENING.worldSelect.fadeInMs, fade.red, fade.green, fade.blue);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_IN_COMPLETE, () => {
      this.ready = true;
    });
  }

  private createCard(access: WorldAccess, best: number | null): WorldCard {
    const { text, worldSelect } = OPENING;
    const { world, unlocked, needs } = access;
    const { width: w, height: h } = CARD;

    // The first tier's background, cropped to the card's shape around its centre.
    // (A cropped image still draws where the whole image would, so it stays centred.)
    const art = this.add.image(0, 0, textureKey(world.tiers[0].background));
    const cropW = Math.min(art.width, (art.height * w) / h);
    const cropH = (cropW * h) / w;
    art.setCrop((art.width - cropW) / 2, (art.height - cropH) / 2, cropW, cropH).setScale(w / cropW);
    if (!unlocked) art.setTint(0x8a8a8a);

    const strip = this.add.rectangle(0, h / 2 - 50, w, 100, 0x10261b, 0.55);
    const name = this.add
      .text(-w / 2 + 28, h / 2 - 50, world.name, {
        fontFamily: text.fontFamily,
        fontStyle: 'bold',
        fontSize: '46px',
        color: text.titleColor,
        stroke: text.titleStroke,
        strokeThickness: 6,
      })
      .setOrigin(0, 0.5);
    const note = unlocked
      ? best !== null
        ? `${worldSelect.bestFloor}  ${best}`
        : worldSelect.noBest
      : worldSelect.locked.replace('{platform}', String(needs!.platform)).replace('{world}', needs!.after.name);
    const detail = this.add
      .text(w / 2 - 24, -h / 2 + 22, note, {
        fontFamily: text.fontFamily,
        fontStyle: 'bold',
        fontSize: unlocked && best !== null ? '40px' : '28px',
        color: '#ffffff',
        stroke: '#10261b',
        strokeThickness: 6,
        align: 'right',
        wordWrap: { width: w - 48 },
      })
      .setOrigin(1, 0);

    const frame = this.add.graphics();
    const container = this.add.container(0, 0, [art, strip, name, detail, frame]);
    container.setSize(w, h).setInteractive({ useHandCursor: unlocked });
    container.on(Phaser.Input.Events.POINTER_DOWN, () => this.choose(access));
    return { access, container, frame };
  }

  // The upcoming world: a plain greyed card with no art, not interactive.
  private createComingSoon(): Phaser.GameObjects.Container {
    const { text, worldSelect } = OPENING;
    const { width: w, height: h, radius: r } = CARD;
    const box = this.add.graphics();
    box.fillStyle(0x55615a, 0.85).fillRoundedRect(-w / 2, -h / 2, w, h, r);
    box.lineStyle(5, 0xfff6e6, 0.6).strokeRoundedRect(-w / 2, -h / 2, w, h, r);
    const title = this.add
      .text(0, -18, worldSelect.comingSoon, { fontFamily: text.fontFamily, fontStyle: 'bold', fontSize: '50px', color: '#fff6e6', stroke: '#10261b', strokeThickness: 6 })
      .setOrigin(0.5);
    const note = this.add
      .text(0, 40, worldSelect.comingSoonNote, { fontFamily: text.fontFamily, fontStyle: 'bold', fontSize: '28px', color: '#e6efe9' })
      .setOrigin(0.5);
    return this.add.container(0, 0, [box, title, note]).setAlpha(0.8);
  }

  private choose(access: WorldAccess): void {
    if (!this.ready || !access.unlocked) return;
    this.selected = access.world.id;
    setSelectedWorld(this.selected);
    this.refresh();
  }

  private start(mode: ClimbType): void {
    if (!this.ready) return;
    // Endless opens with the world's atlas.
    if (mode === 'endless' && !hasAtlas(this.selected)) return;
    this.ready = false;
    // Saving here too means a first-time player who keeps the start world is remembered.
    setSelectedWorld(this.selected);
    this.scene.start(OPENING.worldSelect.destination, { mode });
  }

  // Show which world is selected: a bold outline and slightly larger; open worlds not
  // selected are dimmed a little, locked ones more.
  private refresh(): void {
    for (const card of this.cards) {
      const on = card.access.world.id === this.selected;
      const { width: w, height: h, radius: r } = CARD;
      card.frame.clear();
      card.frame.lineStyle(on ? 10 : 5, on ? 0x3f7a5a : 0xfff6e6, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, r);
      card.container.setScale(this.layoutScale * (on ? 1.04 : 0.96)).setAlpha(on ? 1 : card.access.unlocked ? 0.85 : 0.7);
    }
    const endless = hasAtlas(this.selected);
    this.endlessButton.setAlpha(endless ? 1 : 0.45);
    this.endlessNote.setVisible(!endless);
  }

  private layout(): void {
    const { width, height } = this.scale;
    fitCamera(this);
    coverImage(this.background, width, height);
    this.shade.setSize(width, height);

    const insets = safeAreaInsets(this.scale);
    // Lay out on the portrait-equivalent width so the cards keep their size.
    const scale = Math.min(width, (height * 9) / 16) / LOGICAL_WIDTH;
    this.title.setScale(scale).setPosition(width / 2, insets.top + height * 0.08);
    const buttonY = Math.min(height * 0.8, height - insets.bottom - 90 * scale);
    const half = 170 * scale;
    this.atlasButton.setScale(scale * 0.95).setPosition(width / 2 - half, buttonY);
    this.endlessButton.setScale(scale * 0.95).setPosition(width / 2 + half, buttonY);
    this.endlessNote.setScale(scale).setPosition(width / 2 + half, buttonY + 80 * scale);

    // One card per row between the title and START, shrunk to fit when there are
    // more worlds than room.
    const rows = this.cards.length + 1; // and the coming-soon card
    const top = this.title.y + this.title.displayHeight + 30 * scale;
    const bottom = buttonY - 75 * scale;
    const fit = Math.min(1, (bottom - top) / ((rows * CARD.height + (rows - 1) * CARD.gap) * scale));
    this.layoutScale = scale * fit;
    const stepY = (CARD.height + CARD.gap) * this.layoutScale;
    const midY = (top + bottom) / 2;
    this.cards.forEach((card, i) => card.container.setPosition(width / 2, midY + (i - (rows - 1) / 2) * stepY));
    this.comingSoon.setScale(this.layoutScale * 0.96).setPosition(width / 2, midY + (rows - 1 - (rows - 1) / 2) * stepY);
    this.refresh();
  }
}
