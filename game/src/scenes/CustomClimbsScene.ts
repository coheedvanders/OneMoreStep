import Phaser from 'phaser';
import { ADS } from '../config/adConfig';
import { CUSTOM_CLIMBS } from '../config/customClimbConfig';
import { BACKGROUND_COLOR, LOGICAL_WIDTH } from '../config/gameConfig';
import { OPENING } from '../config/openingConfig';
import { SCENE_KEYS } from '../config/sceneKeys';
import { adsEnabled, hideBanner, noteClimbPicked, showBanner, showVideo } from '../ads/ads';
import { playHomeMusic } from '../audio/gameAudio';
import { GAME, loadImage, textureKey } from '../content/content';
import type { WorldContent } from '../../../shared/src/content/schema';
import type { Climb } from '../../../shared/src/levels/climb';
import type { CustomClimbModel } from '../../../shared/src/services/OperationService';
import type { CustomReturn } from '../custom/customTypes';
import { uploadProblems } from '../custom/makeClimb';
import { climbState, versionToPlay } from '../custom/myClimbs';
import { getClimbVersion, getMyClimbs } from '../online/online';
import { getSelectedWorld, worldsWithAccess } from '../state/worldSelectionStore';
import { coverImage, fitCamera } from '../ui/coverImage';
import { CustomPanel, failureWords } from '../ui/CustomPanel';
import { safeAreaInsets } from '../ui/safeArea';
import type { ClimbSceneData } from './ClimbScene';

// Custom Challenge (owner, 2026-11-13): world selection's third tile opens this screen for the
// selected world. Top left [<] back to world selection, top right CREATE (the maker,
// ui/CustomPanel.ts); then one card per climb of the player's in this world (at most 3): the
// world's art, the climb's name, floors, who can play it (and its pass) and its state with clears.
// Tapping a playable card plays it (sometimes a video first, like picking ATLAS or ENDLESS); the
// banner sits at the bottom. Other players' climbs come with Phase 4. Look and words TEMPORARY.

interface Card {
  climb: CustomClimbModel;
  container: Phaser.GameObjects.Container;
}

export class CustomClimbsScene extends Phaser.Scene {
  private world!: WorldContent;
  private background!: Phaser.GameObjects.Image;
  private shade!: Phaser.GameObjects.Rectangle;
  private back!: Phaser.GameObjects.Container;
  private create_!: Phaser.GameObjects.Container;
  private title!: Phaser.GameObjects.Text;
  private status!: Phaser.GameObjects.Text;
  private cards: Card[] = [];
  private ready = false;
  private busy = false;
  private panel: CustomPanel | null = null;
  private layoutScale = 1;

  constructor() {
    super(SCENE_KEYS.customClimbs);
  }

  preload(): void {
    this.world = this.selectedWorld();
    loadImage(this, GAME.opening.petSelect.background);
    loadImage(this, this.world.tiers[0].background);
  }

  private selectedWorld(): WorldContent {
    const id = getSelectedWorld();
    const all = worldsWithAccess();
    return (all.find(({ world }) => world.id === id) ?? all[0]).world;
  }

  // data: back from a custom climb (cleared: it reached the top) or a test-play (draftId).
  create(data?: CustomReturn): void {
    const copy = CUSTOM_CLIMBS.copy;
    const { text } = OPENING;
    playHomeMusic(this);
    this.ready = false;
    this.busy = false;
    this.cards = [];
    this.panel = null;
    this.background = this.add.image(0, 0, textureKey(GAME.opening.petSelect.background));
    this.shade = this.add.rectangle(0, 0, 10, 10, 0x1d3a2b, 0.45).setOrigin(0);
    this.back = this.barButton('<', CUSTOM_CLIMBS.screen.backSize, () => this.leave());
    this.create_ = this.barButton(copy.createButton, CUSTOM_CLIMBS.screen.createWidth, () => this.openMaker());
    this.title = this.add
      .text(0, 0, `${copy.screenTitle}\n${this.world.name}`, { fontFamily: text.fontFamily, fontStyle: 'bold', fontSize: `${CUSTOM_CLIMBS.screen.titleSize}px`, color: text.titleColor, stroke: text.titleStroke, strokeThickness: 8, align: 'center' })
      .setOrigin(0.5, 0);
    this.status = this.add
      .text(0, 0, '', { fontFamily: text.fontFamily, fontStyle: 'bold', fontSize: '30px', color: '#fff6e6', stroke: '#10261b', strokeThickness: 6, align: 'center', wordWrap: { width: CUSTOM_CLIMBS.screen.card.width } })
      .setOrigin(0.5, 0)
      .setInteractive({ useHandCursor: true });
    this.status.on(Phaser.Input.Events.POINTER_DOWN, () => {
      if (this.ready && this.status.getData('retry')) void this.loadClimbs();
    });
    this.input.keyboard?.on('keydown-ESC', () => this.leave());
    this.layout();
    showBanner();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      hideBanner();
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
      this.panel?.close();
    });
    void this.loadClimbs(data?.cleared ? copy.cleared : undefined);

    const fade = Phaser.Display.Color.HexStringToColor(BACKGROUND_COLOR);
    this.cameras.main.fadeIn(OPENING.worldSelect.fadeInMs, fade.red, fade.green, fade.blue);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_IN_COMPLETE, () => {
      this.ready = true;
      if (data?.draftId) this.openMaker(data.draftId);
    });
  }

  // ---- The top bar ----

  private barButton(label: string, width: number, onPress: () => void): Phaser.GameObjects.Container {
    const h = CUSTOM_CLIMBS.screen.backSize;
    const g = this.add.graphics();
    g.fillStyle(0x3f7a5a, 1).fillRoundedRect(-width / 2, -h / 2, width, h, h / 2);
    g.lineStyle(5, 0xfff6e6, 1).strokeRoundedRect(-width / 2, -h / 2, width, h, h / 2);
    const words = this.add.text(0, 0, label, { fontFamily: OPENING.text.fontFamily, fontStyle: 'bold', fontSize: label.length === 1 ? '48px' : '36px', color: '#ffffff', stroke: OPENING.text.promptStroke, strokeThickness: 5 }).setOrigin(0.5, 0.55);
    const button = this.add.container(0, 0, [g, words]).setDepth(5);
    button.setSize(width, h).setInteractive({ useHandCursor: true });
    button.on(Phaser.Input.Events.POINTER_DOWN, () => {
      if (!this.ready || this.panel) return;
      this.tweens.add({ targets: button, scaleX: button.scaleX * 0.94, scaleY: button.scaleY * 0.94, duration: 70, yoyo: true });
      onPress();
    });
    return button;
  }

  private leave(): void {
    if (!this.ready || this.panel) return;
    this.ready = false;
    this.scene.start(SCENE_KEYS.worldSelect);
  }

  private openMaker(draftId?: string): void {
    if (!this.ready || this.panel) return;
    this.panel = new CustomPanel(this.world, draftId, {
      onPlay: (data) => {
        this.panel?.close();
        this.go(data);
      },
      onCreated: () => void this.loadClimbs(CUSTOM_CLIMBS.copy.created),
      onTyping: (typing) => {
        if (!this.scene.isActive()) return;
        if (typing) hideBanner();
        else showBanner();
      },
      onClosed: () => {
        this.panel = null;
        if (this.scene.isActive()) showBanner();
      },
    });
  }

  // ---- The cards ----

  private say(words: string, retry = false): void {
    this.status.setText(words).setData('retry', retry);
    this.layout();
  }

  private async loadClimbs(message?: string): Promise<void> {
    const copy = CUSTOM_CLIMBS.copy;
    this.say(copy.loading);
    const result = await getMyClimbs();
    if (!this.scene.isActive()) return;
    for (const card of this.cards) card.container.destroy(true);
    this.cards = [];
    if (!result.ok) return this.say(`${failureWords(result.failure)}\n${copy.tryAgain}`, true);
    const climbs = (result.value ?? []).filter((c) => c.baseWorldId === this.world.id);
    this.cards = climbs.map((climb) => ({ climb, container: this.buildCard(climb) }));
    this.say(message ?? (climbs.length ? '' : copy.noClimbs));
  }

  private buildCard(climb: CustomClimbModel): Phaser.GameObjects.Container {
    const copy = CUSTOM_CLIMBS.copy;
    const { width: w, height: h, radius: r } = CUSTOM_CLIMBS.screen.card;
    const font = OPENING.text.fontFamily;
    const art = this.add.image(0, 0, textureKey(this.world.tiers[0].background));
    const cropW = Math.min(art.width, (art.height * w) / h);
    const cropH = (cropW * h) / w;
    art.setCrop((art.width - cropW) / 2, (art.height - cropH) / 2, cropW, cropH).setScale(w / cropW);
    const strip = this.add.rectangle(0, h / 2 - 62, w, 124, 0x10261b, 0.62);
    const name = this.add.text(-w / 2 + 24, h / 2 - 96, climb.name ?? '', { fontFamily: font, fontStyle: 'bold', fontSize: '40px', color: OPENING.text.titleColor, stroke: OPENING.text.titleStroke, strokeThickness: 6 }).setOrigin(0, 0.5);
    const who = [climb.visibility === 'public' ? copy.public : copy.private, ...(climb.pass ? [copy.pass(climb.pass)] : [])].join(' · ');
    const state = climbState(climb);
    const feedback = state === 'live' ? `${copy.states.live.replace(/\.$/, '')} · ${copy.clears(climb.clears ?? 0)}` : copy.states[state];
    const lines = this.add.text(-w / 2 + 24, h / 2 - 34, `${who}\n${feedback}`, { fontFamily: font, fontStyle: 'bold', fontSize: '24px', color: '#fff6e6', lineSpacing: 2 }).setOrigin(0, 0.5);
    const floors = this.add.text(w / 2 - 22, -h / 2 + 20, copy.floors(climb.floors ?? 0), { fontFamily: font, fontStyle: 'bold', fontSize: '34px', color: '#ffffff', stroke: '#10261b', strokeThickness: 6 }).setOrigin(1, 0);
    const frame = this.add.graphics();
    const playable = versionToPlay(climb) !== null;
    frame.lineStyle(playable ? 7 : 5, playable ? 0xfff6e6 : 0x9aa59e, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, r);
    const card = this.add.container(0, 0, [art, strip, name, lines, floors, frame]);
    card.setSize(w, h).setInteractive({ useHandCursor: playable });
    card.on(Phaser.Input.Events.POINTER_DOWN, () => void this.play(climb, card));
    return card;
  }

  // A playable card: its version loaded, then the climb (sometimes a video first).
  private async play(climb: CustomClimbModel, card: Phaser.GameObjects.Container): Promise<void> {
    if (!this.ready || this.busy || this.panel) return;
    const version = versionToPlay(climb);
    if (version === null || !climb.climbId) {
      const x = card.x;
      this.tweens.add({ targets: card, x: { from: x - 8, to: x + 8 }, duration: 50, yoyo: true, repeat: 2, onComplete: () => card.setX(x) });
      return;
    }
    this.busy = true;
    this.tweens.add({ targets: card, scaleX: card.scaleX * 0.96, scaleY: card.scaleY * 0.96, duration: 70, yoyo: true });
    this.say(CUSTOM_CLIMBS.copy.loading);
    const result = await getClimbVersion(climb.climbId, version);
    this.busy = false;
    if (!this.scene.isActive()) return;
    if (!result.ok) return this.say(failureWords(result.failure));
    const loaded = result.value?.climb as Climb | undefined;
    const board = result.value?.boardWorldId;
    // The API checked its format when it was uploaded; checked again here, as anything from outside.
    if (!loaded || !board || uploadProblems(loaded, this.world.id).length) return this.say(CUSTOM_CLIMBS.copy.badClimb);
    this.say('');
    this.go({ mode: 'atlas', climb: loaded, custom: { climbId: climb.climbId, version, boardWorldId: board } }, true);
  }

  // Into the climb. A real one counts as a climb pick for the video rule (ads/ads.ts); a test-play doesn't.
  private go(data: ClimbSceneData, pick = false): void {
    this.ready = false;
    let started = false;
    const start = () => {
      if (started) return;
      started = true;
      this.scene.start(SCENE_KEYS.climb, data);
    };
    if (!pick || !noteClimbPicked()) return start();
    void showVideo(this.game).then(start);
    this.time.delayedCall(ADS.videoFallbackTapMs, () => this.input.once(Phaser.Input.Events.POINTER_DOWN, start));
  }

  // ---- Layout ----

  private layout(): void {
    if (!this.title) return;
    const { width, height } = this.scale;
    const cfg = CUSTOM_CLIMBS.screen;
    fitCamera(this);
    coverImage(this.background, width, height);
    this.shade.setSize(width, height);
    const insets = safeAreaInsets(this.scale);
    const scale = Math.min(width, (height * 9) / 16) / LOGICAL_WIDTH;
    const barY = insets.top + (cfg.margin + cfg.barHeight / 2) * scale;
    this.back.setScale(scale).setPosition(cfg.margin * scale + (cfg.backSize / 2) * scale, barY);
    this.create_.setScale(scale).setPosition(width - cfg.margin * scale - (cfg.createWidth / 2) * scale, barY);
    this.title.setScale(scale).setPosition(width / 2, barY + (cfg.barHeight / 2 + 12) * scale);
    const top = this.title.y + this.title.displayHeight + 20 * scale;
    const bannerRoom = adsEnabled ? ADS.bannerRoomPx * this.scale.displayScale.y : 0;
    const bottom = height - insets.bottom - bannerRoom - 20 * scale;
    this.status.setScale(scale).setPosition(width / 2, top);
    const statusRoom = this.status.text ? this.status.displayHeight + 20 * scale : 0;
    const { height: h, gap } = cfg.card;
    const n = this.cards.length;
    const needed = (n * h + Math.max(0, n - 1) * gap) * scale;
    const fit = n ? Math.min(1, (bottom - top - statusRoom) / needed) : 1;
    this.layoutScale = scale * fit;
    const cardWidth = cfg.card.width * this.layoutScale;
    const cardScale = cardWidth > width - 32 ? (width - 32) / cfg.card.width : this.layoutScale;
    this.cards.forEach(({ container }, i) => container.setScale(cardScale).setPosition(width / 2, top + statusRoom + (h / 2 + i * (h + gap)) * cardScale));
  }
}
