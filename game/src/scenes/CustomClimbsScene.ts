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
import { cacheId, ClimbCache, type CachedVersion } from '../custom/climbCache';
import { climbForPlaying } from '../custom/makeClimb';
import { boardWorldId, climbState, mineList } from '../custom/myClimbs';
import type { ApiResult } from '../online/apiCall';
import { getClimbVersion, getFavoriteClimbs, getMyClimbs, listClimbs, type ClimbPage as ClimbListPage } from '../online/online';
import { getSelectedWorld, worldsWithAccess } from '../state/worldSelectionStore';
import { ClimbPage } from '../ui/ClimbPage';
import { coverImage, fitCamera } from '../ui/coverImage';
import { CustomPanel, failureWords } from '../ui/CustomPanel';
import { FindClimbsPanel } from '../ui/FindClimbsPanel';
import { LeaderboardPanel } from '../ui/LeaderboardPanel';
import { safeAreaInsets } from '../ui/safeArea';
import type { ClimbSceneData } from './ClimbScene';

// Custom Challenge (owner, 2026-11-13): world selection's third tile opens this screen for the
// selected world. Top left [<] back to world selection, top right FIND and CREATE (the maker,
// ui/CustomPanel.ts). Phase 4 (owner, 2026-11-14): tabs MINE (pinned climbs first, then the
// player's own), NEW and MOST CLEARED (the API's public lists, this world's climbs), a list that
// scrolls by dragging with MORE for the next page; FIND searches by name or opens a private climb
// by its code and pass. Tapping a card opens the climb's page (ui/ClimbPage.ts): PLAY there
// sometimes shows a video first, like picking ATLAS or ENDLESS. The banner sits at the bottom.
// Look and words TEMPORARY.

type Tab = 'mine' | 'new' | 'cleared' | 'rated';
// TOP RATED: Phase 5 (owner, 2026-11-14), climbs with 5 ratings or more.
const TABS: readonly Tab[] = ['mine', 'new', 'cleared', 'rated'];
// Room above the first card and below the last, so their frames are not cut by the list's edge.
const LIST_PAD = 8;
// Played versions kept on this device (custom/climbCache.ts).
const climbCache = new ClimbCache(CUSTOM_CLIMBS.cachedVersions);

interface Item {
  // null: the MORE button at the end of a list.
  climb: CustomClimbModel | null;
  container: Phaser.GameObjects.Container;
  height: number;
}

export class CustomClimbsScene extends Phaser.Scene {
  private world!: WorldContent;
  private background!: Phaser.GameObjects.Image;
  private shade!: Phaser.GameObjects.Rectangle;
  private back!: Phaser.GameObjects.Container;
  private find!: Phaser.GameObjects.Container;
  private create_!: Phaser.GameObjects.Container;
  private title!: Phaser.GameObjects.Text;
  private tabButtons: Phaser.GameObjects.Container[] = [];
  private status!: Phaser.GameObjects.Text;
  private list!: Phaser.GameObjects.Container;
  private maskShape!: Phaser.GameObjects.Graphics;
  private items: Item[] = [];
  private tab: Tab = 'mine';
  private cursor: string | null = null;
  // Each load gets a number, so an answer for a tab left meanwhile is dropped.
  private loadNo = 0;
  private ready = false;
  private busy = false;
  private dirty = false;
  private panel: { close(): void } | null = null;
  private listTop = 0;
  private listBottom = 0;
  private cardScale = 1;
  private scroll = 0;
  private drag: { y: number; scroll: number; moved: boolean } | null = null;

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
    const cfg = CUSTOM_CLIMBS.screen;
    const { text } = OPENING;
    playHomeMusic(this);
    this.ready = false;
    this.busy = false;
    this.dirty = false;
    this.items = [];
    this.panel = null;
    this.tab = 'mine';
    this.scroll = 0;
    this.drag = null;
    this.background = this.add.image(0, 0, textureKey(GAME.opening.petSelect.background));
    this.shade = this.add.rectangle(0, 0, 10, 10, 0x1d3a2b, 0.45).setOrigin(0);
    this.back = this.barButton('<', cfg.backSize, () => this.leave());
    this.find = this.barButton(copy.findButton, cfg.findWidth, () => this.openFind());
    this.create_ = this.barButton(copy.createButton, cfg.createWidth, () => this.openMaker());
    this.title = this.add
      .text(0, 0, `${copy.screenTitle}\n${this.world.name}`, { fontFamily: text.fontFamily, fontStyle: 'bold', fontSize: `${cfg.titleSize}px`, color: text.titleColor, stroke: text.titleStroke, strokeThickness: 8, align: 'center' })
      .setOrigin(0.5, 0);
    this.tabButtons = TABS.map((tab, i) => this.tabButton(copy.tabs[i], tab));
    this.status = this.add
      .text(0, 0, '', { fontFamily: text.fontFamily, fontStyle: 'bold', fontSize: '30px', color: '#fff6e6', stroke: '#10261b', strokeThickness: 6, align: 'center', wordWrap: { width: cfg.card.width } })
      .setOrigin(0.5, 0)
      .setInteractive({ useHandCursor: true });
    this.status.on(Phaser.Input.Events.POINTER_DOWN, () => {
      if (this.ready && !this.panel && this.status.getData('retry')) void this.loadTab();
    });
    this.list = this.add.container(0, 0);
    this.maskShape = this.add.graphics().setVisible(false);
    this.list.setMask(this.maskShape.createGeometryMask());
    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onDown, this);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this.onMove, this);
    this.input.on(Phaser.Input.Events.POINTER_UP, this.onUp, this);
    this.input.on(Phaser.Input.Events.POINTER_WHEEL, (_p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => {
      if (!this.panel) this.scrollTo(this.scroll - dy);
    });
    this.input.keyboard?.on('keydown-ESC', () => this.leave());
    this.markTabs();
    this.layout();
    showBanner();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      hideBanner();
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
      this.panel?.close();
    });
    void this.loadTab(data?.cleared ? copy.cleared : undefined);

    const fade = Phaser.Display.Color.HexStringToColor(BACKGROUND_COLOR);
    this.cameras.main.fadeIn(OPENING.worldSelect.fadeInMs, fade.red, fade.green, fade.blue);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_IN_COMPLETE, () => {
      this.ready = true;
      if (data?.draftId) this.openMaker(data.draftId);
      // Back from reaching a climb's top: its page, with the rating sheet (Phase 5).
      else if (data?.cleared && data.climbId) this.openPage({ climbId: data.climbId, name: data.name } as CustomClimbModel, true);
    });
  }

  // ---- The top bar and tabs ----

  private pill(label: string, width: number, height: number, fill: number, size: number): Phaser.GameObjects.Container {
    const g = this.add.graphics();
    g.fillStyle(fill, 1).fillRoundedRect(-width / 2, -height / 2, width, height, height / 2);
    g.lineStyle(5, 0xfff6e6, 1).strokeRoundedRect(-width / 2, -height / 2, width, height, height / 2);
    const words = this.add.text(0, 0, label, { fontFamily: OPENING.text.fontFamily, fontStyle: 'bold', fontSize: `${size}px`, color: '#ffffff', stroke: OPENING.text.promptStroke, strokeThickness: 5, align: 'center', lineSpacing: -4 }).setOrigin(0.5, 0.55);
    // A label wider than its pill (four tabs in a row, Phase 5) is scaled down to fit.
    const room = width - height / 2;
    if (words.width > room) words.setScale(room / words.width);
    const button = this.add.container(0, 0, [g, words]).setDepth(5);
    button.setSize(width, height).setInteractive({ useHandCursor: true });
    return button;
  }

  private barButton(label: string, width: number, onPress: () => void): Phaser.GameObjects.Container {
    const h = CUSTOM_CLIMBS.screen.backSize;
    const button = this.pill(label, width, h, 0x3f7a5a, label.length === 1 ? 48 : 36);
    button.on(Phaser.Input.Events.POINTER_DOWN, () => {
      if (!this.ready || this.panel) return;
      this.tweens.add({ targets: button, scaleX: button.scaleX * 0.94, scaleY: button.scaleY * 0.94, duration: 70, yoyo: true });
      onPress();
    });
    return button;
  }

  private tabButton(label: string, tab: Tab): Phaser.GameObjects.Container {
    const t = CUSTOM_CLIMBS.screen.tabs;
    const width = (t.width - (TABS.length - 1) * t.gap) / TABS.length;
    const button = this.pill(label, width, t.height, 0x3f7a5a, t.size);
    button.setData('tab', tab);
    button.on(Phaser.Input.Events.POINTER_DOWN, () => {
      if (!this.ready || this.panel || this.tab === tab) return;
      this.tab = tab;
      this.markTabs();
      void this.loadTab();
    });
    return button;
  }

  private markTabs(): void {
    for (const button of this.tabButtons) button.setAlpha(button.getData('tab') === this.tab ? 1 : 0.55);
  }

  private leave(): void {
    if (!this.ready || this.panel) return;
    this.ready = false;
    this.scene.start(SCENE_KEYS.worldSelect);
  }

  // A DOM panel over the screen: the banner hides while a field is typed in (the maker only).
  private opened<T extends { close(): void }>(panel: T): T {
    this.panel = panel;
    return panel;
  }

  private panelClosed(): void {
    this.panel = null;
    if (!this.scene.isActive()) return;
    showBanner();
    if (this.dirty) {
      this.dirty = false;
      void this.loadTab();
    }
  }

  private openMaker(draftId?: string): void {
    if (!this.ready || this.panel) return;
    this.opened(
      new CustomPanel(this.world, draftId, {
        onPlay: (data) => {
          this.panel?.close();
          this.go(data);
        },
        onCreated: () => {
          this.tab = 'mine';
          this.markTabs();
          void this.loadTab(CUSTOM_CLIMBS.copy.created);
        },
        onTyping: (typing) => {
          if (!this.scene.isActive()) return;
          if (typing) hideBanner();
          else showBanner();
        },
        onClosed: () => this.panelClosed(),
      }),
    );
  }

  private openFind(): void {
    if (!this.ready || this.panel) return;
    const find = this.opened(
      new FindClimbsPanel(
        this.world.id,
        (climb, entered) => {
          if (entered) this.dirty = true;
          find.close();
          this.openPage(climb);
        },
        () => this.panelClosed(),
      ),
    );
  }

  private openPage(climb: CustomClimbModel, justCleared = false): void {
    if (!this.ready || this.panel) return;
    const page = this.opened(
      new ClimbPage(
        climb,
        this.world.name,
        {
          onPlay: (c, version) => {
            page.close();
            void this.play(c, version);
          },
          onBoard: (c) => {
            page.close();
            this.openBoard(c);
          },
          onChanged: () => {
            this.dirty = true;
          },
          onClosed: () => this.panelClosed(),
        },
        justCleared,
      ),
    );
  }

  // The climb's playable version's board; closing it goes back to the climb's page.
  private openBoard(climb: CustomClimbModel): void {
    if (!this.ready || this.panel || !climb.climbId || climb.playableVersion == null) return;
    this.opened(
      new LeaderboardPanel(boardWorldId(climb.climbId, climb.playableVersion), climb.name ?? '', () => {
        this.panelClosed();
        this.openPage(climb);
      }, 'Atlas'),
    );
  }

  // ---- The list ----

  private say(words: string, retry = false): void {
    this.status.setText(words).setData('retry', retry);
    this.layout();
  }

  private clearList(): void {
    for (const item of this.items) item.container.destroy(true);
    this.items = [];
    this.cursor = null;
    this.scroll = 0;
  }

  private async loadTab(message?: string): Promise<void> {
    const copy = CUSTOM_CLIMBS.copy;
    const no = ++this.loadNo;
    const tab = this.tab;
    this.clearList();
    this.say(copy.loading);
    if (tab === 'mine') {
      const [own, pinned] = await Promise.all([getMyClimbs(), getFavoriteClimbs()]);
      if (no !== this.loadNo || !this.scene.isActive()) return;
      if (!own.ok) return this.say(`${failureWords(own.failure)}\n${copy.tryAgain}`, true);
      // Pins that fail to load leave the player's own climbs showing.
      const climbs = mineList(own.value ?? [], pinned.ok ? pinned.value : [], this.world.id);
      this.addClimbs(climbs);
      return this.say(message ?? (climbs.length ? '' : copy.noMine));
    }
    await this.loadPage(no, null, message);
  }

  private async loadPage(no: number, cursor: string | null, message?: string): Promise<void> {
    const copy = CUSTOM_CLIMBS.copy;
    const result: ApiResult<ClimbListPage> = await listClimbs(this.tab === 'mine' ? 'new' : this.tab, cursor);
    if (no !== this.loadNo || !this.scene.isActive()) return;
    this.busy = false;
    this.items.find((item) => item.climb === null)?.container.destroy(true);
    this.items = this.items.filter((item) => item.climb !== null);
    if (!result.ok) {
      if (cursor) this.addMore();
      return this.say(`${failureWords(result.failure)}\n${copy.tryAgain}`, !cursor);
    }
    // The lists hold every world's climbs; this screen shows the selected world's.
    this.addClimbs(result.value.climbs.filter((c) => c.baseWorldId === this.world.id));
    this.cursor = result.value.nextCursor;
    if (this.cursor) this.addMore();
    this.say(message ?? (this.items.some((i) => i.climb) ? '' : this.cursor ? '' : copy.noneListed));
  }

  private addClimbs(climbs: CustomClimbModel[]): void {
    const h = CUSTOM_CLIMBS.screen.card.height;
    for (const climb of climbs) this.items.push({ climb, container: this.buildCard(climb), height: h });
  }

  private addMore(): void {
    const button = this.pill(CUSTOM_CLIMBS.copy.more, 260, 80, 0x3f7a5a, 34).setDepth(0);
    button.disableInteractive();
    this.list.add(button);
    this.items.push({ climb: null, container: button, height: 80 });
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
    const title = `${climb.isFavorite ? copy.pinnedMark : ''}${climb.name ?? ''}`;
    const name = this.add.text(-w / 2 + 24, h / 2 - 96, title, { fontFamily: font, fontStyle: 'bold', fontSize: '40px', color: OPENING.text.titleColor, stroke: OPENING.text.titleStroke, strokeThickness: 6 }).setOrigin(0, 0.5);
    let lines: string;
    if (climb.isOwner) {
      const who = [climb.visibility === 'public' ? copy.public : copy.private, ...(climb.pass ? [copy.pass(climb.pass)] : [])].join(' · ');
      const state = climbState(climb);
      const feedback = state === 'live' ? `${copy.states.live.replace(/\.$/, '')} · ${copy.clears(climb.clears ?? 0)}` : copy.states[state];
      lines = `${who}\n${feedback}`;
    } else lines = `${copy.by(climb.ownerName ?? copy.someone)}\n${copy.clears(climb.clears ?? 0)}${climb.rating != null ? ` · ${copy.cardRating(climb.rating)}` : ''}`;
    const text = this.add.text(-w / 2 + 24, h / 2 - 34, lines, { fontFamily: font, fontStyle: 'bold', fontSize: '24px', color: '#fff6e6', lineSpacing: 2 }).setOrigin(0, 0.5);
    const floors = this.add.text(w / 2 - 22, -h / 2 + 20, copy.floors(climb.floors ?? 0), { fontFamily: font, fontStyle: 'bold', fontSize: '34px', color: '#ffffff', stroke: '#10261b', strokeThickness: 6 }).setOrigin(1, 0);
    const frame = this.add.graphics();
    frame.lineStyle(7, 0xfff6e6, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, r);
    const card = this.add.container(0, 0, [art, strip, name, text, floors, frame]);
    card.setSize(w, h);
    this.list.add(card);
    return card;
  }

  // ---- Dragging, and taps on the list ----

  private inList(pointer: Phaser.Input.Pointer): boolean {
    return pointer.y >= this.listTop && pointer.y <= this.listBottom;
  }

  private onDown(pointer: Phaser.Input.Pointer): void {
    if (!this.ready || this.panel || !this.inList(pointer)) return;
    this.drag = { y: pointer.y, scroll: this.scroll, moved: false };
  }

  private onMove(pointer: Phaser.Input.Pointer): void {
    if (!this.drag || !pointer.isDown) return;
    const dy = pointer.y - this.drag.y;
    if (Math.abs(dy) > CUSTOM_CLIMBS.screen.tapSlop * this.cardScale) this.drag.moved = true;
    if (this.drag.moved) this.scrollTo(this.drag.scroll + dy);
  }

  private onUp(pointer: Phaser.Input.Pointer): void {
    const drag = this.drag;
    this.drag = null;
    if (!drag || drag.moved || !this.ready || this.panel || !this.inList(pointer)) return;
    const item = this.items.find(({ container: c }) => {
      const w = (c.width || 260) * this.cardScale;
      const h = (c.height || 80) * this.cardScale;
      const x = this.list.x + c.x;
      const y = this.list.y + c.y;
      return Math.abs(pointer.x - x) <= w / 2 && Math.abs(pointer.y - y) <= h / 2;
    });
    if (!item) return;
    this.tweens.add({ targets: item.container, scaleX: this.cardScale * 0.96, scaleY: this.cardScale * 0.96, duration: 70, yoyo: true });
    if (item.climb) this.openPage(item.climb);
    else if (!this.busy && this.cursor) {
      this.busy = true;
      item.container.setAlpha(0.5);
      void this.loadPage(this.loadNo, this.cursor);
    }
  }

  // The list's height in screen px, and the scroll kept between its top and its end.
  private listHeight(): number {
    const gap = CUSTOM_CLIMBS.screen.card.gap;
    return this.items.reduce((sum, item, i) => sum + (item.height + (i ? gap : 0)) * this.cardScale, 2 * LIST_PAD * this.cardScale);
  }

  private scrollTo(value: number): void {
    const room = this.listBottom - this.listTop;
    const min = Math.min(0, room - this.listHeight());
    this.scroll = Phaser.Math.Clamp(value, min, 0);
    this.list.y = this.listTop + this.scroll;
  }

  // ---- Playing ----

  // A version from the device's cache or the API, then the climb (sometimes a video first).
  private async play(climb: CustomClimbModel, version: number): Promise<void> {
    if (!this.ready || this.busy || !climb.climbId) return;
    const climbId = climb.climbId;
    // The API checked its format when it was uploaded; checked again here, as anything from outside.
    // A saved copy in the wrong shape can throw there; it counts as bad, never as a crash.
    const check = (value: CachedVersion | null) => {
      try {
        return value?.climb ? climbForPlaying(value.climb as Climb, this.world.id) : null;
      } catch {
        return null;
      }
    };
    let board: string | undefined;
    let loaded: Climb | null = null;
    const saved = climbCache.get(climbId, version);
    if (saved) {
      loaded = check(saved);
      if (loaded) board = saved.boardWorldId;
      else climbCache.forget(cacheId(climbId, version));
    }
    if (!loaded) {
      this.busy = true;
      this.say(CUSTOM_CLIMBS.copy.loading);
      const result = await getClimbVersion(climbId, version);
      this.busy = false;
      if (!this.scene.isActive()) return;
      if (!result.ok) return this.say(failureWords(result.failure));
      board = result.value?.boardWorldId;
      const fetched = board && result.value?.climb ? { climb: result.value.climb, boardWorldId: board } : null;
      loaded = check(fetched);
      if (loaded && fetched) climbCache.put(climbId, version, fetched);
    }
    if (!loaded || !board) return this.say(CUSTOM_CLIMBS.copy.badClimb);
    this.say('');
    this.go({ mode: 'atlas', climb: loaded, custom: { climbId: climb.climbId, version, boardWorldId: board, name: climb.name ?? undefined } }, true);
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
    const createX = width - cfg.margin * scale - (cfg.createWidth / 2) * scale;
    this.create_.setScale(scale).setPosition(createX, barY);
    this.find.setScale(scale).setPosition(createX - ((cfg.createWidth + cfg.findWidth) / 2 + 14) * scale, barY);
    this.title.setScale(scale).setPosition(width / 2, barY + (cfg.barHeight / 2 + 12) * scale);
    const t = cfg.tabs;
    const tabScale = Math.min(scale, (width - 32) / t.width);
    const tabY = this.title.y + this.title.displayHeight + (16 + t.height / 2) * tabScale;
    const tabW = (t.width - (TABS.length - 1) * t.gap) / TABS.length;
    this.tabButtons.forEach((b, i) => b.setScale(tabScale).setPosition(width / 2 + (i - (TABS.length - 1) / 2) * (tabW + t.gap) * tabScale, tabY));
    const top = tabY + (t.height / 2 + 16) * tabScale;
    const bannerRoom = adsEnabled ? ADS.bannerRoomPx * this.scale.displayScale.y : 0;
    const bottom = height - insets.bottom - bannerRoom - 12 * scale;
    this.status.setScale(scale).setPosition(width / 2, top);
    const statusRoom = this.status.text ? this.status.displayHeight + 16 * scale : 0;
    this.listTop = top + statusRoom;
    this.listBottom = bottom;
    this.cardScale = Math.min(scale, (width - 32) / cfg.card.width);
    this.maskShape.clear().fillStyle(0xffffff, 1).fillRect(0, this.listTop, width, Math.max(0, bottom - this.listTop));
    this.list.x = width / 2;
    let y = LIST_PAD * this.cardScale;
    this.items.forEach((item, i) => {
      if (i) y += cfg.card.gap * this.cardScale;
      const h = item.height * this.cardScale;
      item.container.setScale(this.cardScale).setPosition(0, y + h / 2);
      y += h;
    });
    this.scrollTo(this.scroll);
  }
}
