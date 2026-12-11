import Phaser from 'phaser';
import { ADS } from '../config/adConfig';
import { CUSTOM_CLIMBS } from '../config/customClimbConfig';
import { BACKGROUND_COLOR, LOGICAL_WIDTH } from '../config/gameConfig';
import { OPENING } from '../config/openingConfig';
import { SCENE_KEYS } from '../config/sceneKeys';
import { wordsOutline } from '../state/cardColors';
import { adsEnabled, hideBanner, noteClimbPicked, showBanner, showVideo } from '../ads/ads';
import { loadSounds, playHomeMusic } from '../audio/gameAudio';
import { challengeWelcome } from '../ui/challengeWelcome';
import { fitCount } from '../ui/fitCount';
import { drawGuide } from '../ui/homeGuide';
import { noteTour, tourSeen } from '../state/homeStore';
import { loadPetSources, preparePetVisuals } from '../pets/petAtlas';
import { getSelectedPet } from '../state/petSelectionStore';
import { playWarpOver } from '../ui/homeWarp';
import { assetUrl, GAME, loadImage, textureKey } from '../content/content';
import { TREAT_KEY } from '../loading';
import { TreatPanel } from '../ui/TreatPanel';
import type { WorldContent } from '../../../shared/src/content/schema';
import type { Climb } from '../../../shared/src/levels/climb';
import type { CustomClimbModel } from '../../../shared/src/services/OperationService';
import type { CustomReturn } from '../custom/customTypes';
import { cacheId, ClimbCache, type CachedVersion } from '../custom/climbCache';
import { climbForPlaying } from '../custom/makeClimb';
import { boardWorldId, climbState, mineList } from '../custom/myClimbs';
import type { ApiResult } from '../online/apiCall';
import { getClimbVersion, getFavoriteClimbs, getGifts, waitingGiftCount, getMyClimbs, listClimbs, type ClimbPage as ClimbListPage } from '../online/online';
import { getSelectedWorld, worldsWithAccess } from '../state/worldSelectionStore';
import { ClimbPage } from '../ui/ClimbPage';
import { coverImage, fitCamera } from '../ui/coverImage';
import { HOME } from '../config/homeConfig';
import { TREATS } from '../config/treatConfig';
import { treatBalance } from '../state/treatStore';
import { CustomPanel, failureWords } from '../ui/CustomPanel';
import { FindClimbsPanel } from '../ui/FindClimbsPanel';
import { LeaderboardPanel } from '../ui/LeaderboardPanel';
import { safeAreaInsets } from '../ui/safeArea';
import type { ClimbSceneData } from './ClimbScene';

// Custom Challenge (owner, 2026-11-13): world selection's third tile opens this screen for the
// selected world. Drawn like the home screen (owner, 2026-12-11): round buttons and the treat
// balance on top (back, treats; find and the green + CREATE on the right: the maker,
// ui/CustomPanel.ts), cream tabs and rounded picture cards. Phase 4 (owner, 2026-11-14): tabs MINE (pinned climbs first, then the
// player's own), NEW and MOST CLEARED (the API's public lists, this world's climbs), a list that
// scrolls by dragging with MORE for the next page; FIND searches by name or opens a private climb
// by its code and pass. Tapping a card opens the climb's page (ui/ClimbPage.ts): PLAY there
// sometimes shows a video first, like picking ATLAS or ENDLESS. The banner sits at the bottom.
// Look and words TEMPORARY.

const CREAM = 0xfff6e6;
const EDGE = 0x3f7a5a;
const GOLD = 0xf6c945;
const INK = '#3f2a1a';

type Tab = 'mine' | 'new' | 'cleared' | 'rated';
// TOP RATED: Phase 5 (owner, 2026-11-14), climbs with 5 ratings or more.
const TABS: readonly Tab[] = ['mine', 'new', 'cleared', 'rated'];
// Room above the first card and below the last, so their frames are not cut by the list's edge.
const LIST_PAD = 8;
// Played versions kept on this device (custom/climbCache.ts).
const climbCache = new ClimbCache(CUSTOM_CLIMBS.cachedVersions);

interface Item {
  // null: the MORE button at the end of a list, or a card still loading.
  climb: CustomClimbModel | null;
  skeleton?: boolean;
  container: Phaser.GameObjects.Container;
  height: number;
}

export class CustomClimbsScene extends Phaser.Scene {
  private world!: WorldContent;
  private background!: Phaser.GameObjects.Image;
  private back!: Phaser.GameObjects.Container;
  private find!: Phaser.GameObjects.Container;
  private balance!: Phaser.GameObjects.Container;
  private balanceText!: Phaser.GameObjects.Text;
  private badge!: Phaser.GameObjects.Container;
  private badgeText!: Phaser.GameObjects.Text;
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
  private toTop!: Phaser.GameObjects.Container;
  // The wisp's tour: its layer and the step shown.
  private tourStep: number | null = null;
  private tourLayer: Phaser.GameObjects.Container | null = null;
  private wispAt = { x: -60, y: 400 };

  constructor() {
    super(SCENE_KEYS.customClimbs);
  }

  preload(): void {
    this.world = this.selectedWorld();
    loadImage(this, GAME.opening.petSelect.background);
    loadImage(this, this.world.tiers[0].background);
    loadPetSources(this, [getSelectedPet()]);
    loadSounds(this, ['ultimateOrb', 'skipFloors']);
    loadImage(this, GAME.items.treat.image);
  }

  private selectedWorld(): WorldContent {
    const id = getSelectedWorld();
    const all = worldsWithAccess();
    return (all.find(({ world }) => world.id === id) ?? all[0]).world;
  }

  // data: back from a custom climb (cleared: it reached the top) or a test-play (draftId).
  create(data?: CustomReturn): void {
    // Told once: Phaser keeps a scene's data and would hand it back on the next visit.
    this.sys.settings.data = {};
    const copy = CUSTOM_CLIMBS.copy;
    const cfg = CUSTOM_CLIMBS.screen;
    const { text } = OPENING;
    playHomeMusic(this);
    preparePetVisuals(this, [getSelectedPet()]);
    this.ready = false;
    this.busy = false;
    this.dirty = false;
    this.items = [];
    this.panel = null;
    this.tab = 'mine';
    this.scroll = 0;
    this.drag = null;
    this.background = this.add.image(0, 0, textureKey(GAME.opening.petSelect.background));
    this.buildButtons();
    this.tourStep = null;
    this.tourLayer = null;
    this.buildToTop();
    // Gifts are asked for on arriving and on coming back to the app, as on the home screen.
    const gifts = () => {
      if (document.visibilityState === 'visible') void getGifts();
    };
    document.addEventListener('visibilitychange', gifts);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => document.removeEventListener('visibilitychange', gifts));
    void getGifts();
    this.title = this.add
      .text(0, 0, this.world.name, { fontFamily: text.fontFamily, fontStyle: 'bold', fontSize: `${cfg.titleSize}px`, color: text.titleColor, stroke: text.titleStroke, strokeThickness: 8, align: 'center' })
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
      if (!this.panel && this.tourStep === null) this.scrollTo(this.scroll - dy);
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
    this.arrive();
    // Not on the way back to a draft's editor, which covers the screen.
    if (!data?.draftId) {
      challengeWelcome(this);
      if (!data?.cleared && !data?.open) this.time.delayedCall(CUSTOM_CLIMBS.guide.startDelayMs, () => this.startTour());
    }
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_IN_COMPLETE, () => {
      this.ready = true;
      if (data?.draftId) this.openMaker(data.draftId, data.build);
      // Back from reaching a climb's top: its page, with the rating sheet (Phase 5).
      else if (data?.cleared && data.climbId) this.openPage({ climbId: data.climbId, name: data.name } as CustomClimbModel, true, data.score);
      else if (data?.open && data.climbId) this.openPage({ climbId: data.climbId, name: data.name } as CustomClimbModel);
    });
  }

  private fitBalance(): void {
    const half = CUSTOM_CLIMBS.screen.chip.width / 2;
    fitCount(this.balanceText, 24, -half + 90, half - 16);
  }

  // The balance and the gifts waiting can change while the screen is up.
  update(): void {
    if (!this.balanceText?.scene) return;
    const now = String(treatBalance());
    if (this.balanceText.text !== now) {
      this.balanceText.setText(now);
      this.fitBalance();
    }
    const waiting = waitingGiftCount();
    const { max } = TREATS.badge;
    const count = waiting > max ? `${max}+` : String(waiting);
    this.badge.setVisible(waiting > 0);
    if (waiting > 0 && this.badgeText.text !== count) this.badgeText.setText(count);
  }

  // ---- The top bar, tabs and CREATE ----

  private pill(label: string, width: number, height: number, fill: number, size: number, color = '#ffffff'): Phaser.GameObjects.Container {
    const g = this.add.graphics();
    g.fillStyle(fill, 1).fillRoundedRect(-width / 2, -height / 2, width, height, height / 2);
    g.lineStyle(5, fill === CREAM ? EDGE : CREAM, 1).strokeRoundedRect(-width / 2, -height / 2, width, height, height / 2);
    const words = this.add.text(0, 0, label, { fontFamily: OPENING.text.fontFamily, fontStyle: 'bold', fontSize: `${size}px`, color, align: 'center', lineSpacing: -4 }).setOrigin(0.5, 0.52);
    // A label wider than its pill (four tabs in a row, Phase 5) is scaled down to fit.
    const room = width - height / 2;
    if (words.width > room) words.setScale(room / words.width);
    const button = this.add.container(0, 0, [g, words]).setDepth(5);
    button.setSize(width, height).setInteractive({ useHandCursor: true });
    return button;
  }

  private pressable(button: Phaser.GameObjects.Container, onPress: () => void): Phaser.GameObjects.Container {
    button.on(Phaser.Input.Events.POINTER_DOWN, () => {
      if (!this.ready || this.panel || this.tourStep !== null) return;
      this.tweens.add({ targets: button, scaleX: button.scaleX * 0.92, scaleY: button.scaleY * 0.92, duration: 70, yoyo: true });
      onPress();
    });
    return button;
  }

  private roundButton(icon: Phaser.GameObjects.Graphics, onPress: () => void): Phaser.GameObjects.Container {
    const r = CUSTOM_CLIMBS.screen.round / 2;
    const g = this.add.graphics().fillStyle(CREAM, 0.97).fillCircle(0, 0, r).lineStyle(7, EDGE, 1).strokeCircle(0, 0, r - 3.5);
    const button = this.add.container(0, 0, [g, icon]).setDepth(5);
    button.setSize(r * 2, r * 2).setInteractive({ useHandCursor: true });
    return this.pressable(button, onPress);
  }

  private buildButtons(): void {
    const cfg = CUSTOM_CLIMBS.screen;
    const arrow = this.add.graphics().lineStyle(12, EDGE, 1);
    arrow.beginPath().moveTo(10, -24).lineTo(-16, 0).lineTo(10, 24).strokePath();
    this.back = this.roundButton(arrow, () => this.leave());
    const glass = this.add.graphics().lineStyle(10, EDGE, 1).strokeCircle(-6, -6, 21).lineBetween(10, 10, 27, 27);
    this.find = this.roundButton(glass, () => this.openFind());

    // The treat balance, as on the home screen.
    const { width: w, height: h } = cfg.chip;
    const chip = this.add.graphics().fillStyle(CREAM, 0.97).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2).lineStyle(7, EDGE, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    const treat = this.add.image(-w / 2 + 52, 0, textureKey(GAME.items.treat.image));
    const [x1, y1, x2, y2] = GAME.items.treat.frames[0];
    treat.setCrop(x1, y1, x2 - x1, y2 - y1).setScale(62 / (x2 - x1));
    treat.setPosition(-w / 2 + 52 + (treat.width / 2 - (x1 + x2) / 2) * treat.scale, (treat.height / 2 - (y1 + y2) / 2) * treat.scale);
    this.balanceText = this.add.text(24, 0, String(treatBalance()), { fontFamily: OPENING.text.fontFamily, fontStyle: 'bold', fontSize: '46px', color: INK }).setOrigin(0.5);
    this.fitBalance();
    // As on the home screen: a red count of gifts waiting, and a tap opens Treats.
    const dot = TREATS.badge;
    const circle = this.add.graphics().fillStyle(dot.color, 1).fillCircle(0, 0, dot.radius).lineStyle(3, 0xffffff, 1).strokeCircle(0, 0, dot.radius);
    this.badgeText = this.add.text(0, 0, '', { fontFamily: OPENING.text.fontFamily, fontStyle: 'bold', fontSize: `${dot.fontSize}px`, color: '#ffffff' }).setOrigin(0.5);
    this.badge = this.add.container(-w / 2 + 88, -h / 2 + 8, [circle, this.badgeText]).setVisible(false);
    this.balance = this.add.container(0, 0, [chip, treat, this.balanceText, this.badge]).setDepth(5);
    this.balance.setSize(w, h).setInteractive({ useHandCursor: true });
    this.pressable(this.balance, () => this.askTreats(() => {}));

    // CREATE: a green + beside the search, its word on a tag under it.
    const r = cfg.round / 2;
    const plus = this.add.graphics().fillStyle(0x46a566, 1).fillCircle(0, 0, r).lineStyle(7, CREAM, 1).strokeCircle(0, 0, r - 3.5);
    plus.fillStyle(0xffffff, 1).fillRoundedRect(-27, -7, 54, 14, 7).fillRoundedRect(-7, -27, 14, 54, 7);
    const word = this.add.text(0, r - 4, CUSTOM_CLIMBS.copy.createButton, { fontFamily: OPENING.text.fontFamily, fontStyle: 'bold', fontSize: '22px', color: INK }).setOrigin(0.5);
    const tag = this.add.graphics().fillStyle(GOLD, 1).fillRoundedRect(-word.width / 2 - 12, r - 21, word.width + 24, 34, 17);
    this.create_ = this.add.container(0, 0, [plus, tag, word]).setDepth(5);
    this.create_.setSize(r * 2, r * 2).setInteractive({ useHandCursor: true });
    this.pressable(this.create_, () => this.openMaker());
  }

  private tabButton(label: string, tab: Tab): Phaser.GameObjects.Container {
    const t = CUSTOM_CLIMBS.screen.tabs;
    const width = (t.width - (TABS.length - 1) * t.gap) / TABS.length;
    // Two pills in one place: green when it is the chosen tab, cream otherwise.
    const off = this.pill(label, width, t.height, CREAM, t.size, INK).disableInteractive();
    const on = this.pill(label, width, t.height, EDGE, t.size).disableInteractive();
    const button = this.add.container(0, 0, [off, on]).setDepth(5);
    button.setSize(width, t.height).setInteractive({ useHandCursor: true });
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
    for (const button of this.tabButtons) {
      const on = button.getData('tab') === this.tab;
      const [cream, green] = button.list as Phaser.GameObjects.Container[];
      cream.setVisible(!on);
      green.setVisible(on);
    }
  }

  // Everything pops in, from the top down.
  private arrive(): void {
    const parts = [this.back, this.balance, this.find, ...this.tabButtons, this.create_];
    parts.forEach((part, i) => {
      const { scaleX, scaleY } = part;
      part.setScale(scaleX * HOME.entrance.fromScale, scaleY * HOME.entrance.fromScale).setAlpha(0);
      this.tweens.add({ targets: part, scaleX, scaleY, alpha: 1, duration: HOME.entrance.popMs, delay: i * HOME.entrance.stepMs, ease: 'Back.Out' });
    });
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
    this.balanceText.setText(String(treatBalance()));
    this.fitBalance();
    showBanner();
    if (this.dirty) {
      this.dirty = false;
      void this.loadTab();
    }
  }

  private openMaker(draftId?: string, build?: boolean): void {
    if (!this.ready || this.panel) return;
    this.opened(
      new CustomPanel(this.world, draftId, {
        treatIcon: this.textures.exists(TREAT_KEY) ? this.textures.getBase64(TREAT_KEY) : null,
        onOpenClimb: (climb) => {
          this.panel?.close();
          this.openPage(climb);
        },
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
        onAskTreats: () => this.askTreats(() => this.openMaker(draftId)),
        onEarn: (mode) => this.earn(mode),
      }, build),
    );
  }

  // The Treats window over this screen; closing it goes back to where the player was.
  private askTreats(back: () => void): void {
    this.panel?.close();
    hideBanner();
    this.opened(
      new TreatPanel(() => {
        this.panelClosed();
        if (this.scene.isActive()) back();
      }, null, this.textures.exists(TREAT_KEY) ? this.textures.getBase64(TREAT_KEY) : null),
    );
  }

  // Off to earn treats in the world's own climbs.
  private earn(mode: 'atlas' | 'endless'): void {
    this.panel?.close();
    this.go({ mode }, true);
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

  private openPage(climb: CustomClimbModel, justCleared = false, score?: CustomReturn['score']): void {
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
          onAskTreats: () => this.askTreats(() => this.openPage(climb)),
          onEarn: (mode) => this.earn(mode),
        },
        { scene: assetUrl(this.world.tiers[Math.min(1, this.world.tiers.length - 1)].background), card: assetUrl(this.world.tiers[0].background), treat: this.textures.exists(TREAT_KEY) ? this.textures.getBase64(TREAT_KEY) : null },
        justCleared,
        score,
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
    for (const item of this.items) {
      this.tweens.killTweensOf(item.container);
      item.container.destroy(true);
    }
    this.items = [];
    this.cursor = null;
    this.scroll = 0;
  }

  private async loadTab(message?: string): Promise<void> {
    const copy = CUSTOM_CLIMBS.copy;
    const no = ++this.loadNo;
    const tab = this.tab;
    this.clearList();
    this.addSkeletons();
    this.say('');
    if (tab === 'mine') {
      const [own, pinned] = await Promise.all([getMyClimbs(), getFavoriteClimbs()]);
      if (no !== this.loadNo || !this.scene.isActive()) return;
      this.dropPlaceholders();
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
    this.dropPlaceholders();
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

  // The MORE button and any cards still loading.
  private dropPlaceholders(): void {
    for (const item of this.items) {
      if (item.climb !== null) continue;
      this.tweens.killTweensOf(item.container);
      item.container.destroy(true);
    }
    this.items = this.items.filter((item) => item.climb !== null);
  }

  // Empty cards in the shape of real ones while a list loads.
  private addSkeletons(): void {
    const { width: w, height: h, radius: r } = CUSTOM_CLIMBS.screen.card;
    const { cards, from, to, ms } = CUSTOM_CLIMBS.skeleton;
    for (let i = 0; i < cards; i++) {
      const g = this.add.graphics().fillStyle(CREAM, 1).fillRoundedRect(-w / 2, -h / 2, w, h, r);
      // Where the name, the two lines and the floor count will be.
      g.fillStyle(0x9fb8a5, 1)
        .fillRoundedRect(-w / 2 + 24, h / 2 - 116, w * 0.52, 36, 18)
        .fillRoundedRect(-w / 2 + 24, h / 2 - 64, w * 0.34, 22, 11)
        .fillRoundedRect(-w / 2 + 24, h / 2 - 34, w * 0.25, 18, 9)
        .fillRoundedRect(w / 2 - 150, -h / 2 + 20, 128, 30, 15);
      const card = this.add.container(0, 0, [g]).setSize(w, h).setAlpha(from);
      this.list.add(card);
      this.items.push({ climb: null, skeleton: true, container: card, height: h });
      this.tweens.add({ targets: card, alpha: to, duration: ms, delay: i * 120, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    }
  }

  private addMore(): void {
    const button = this.pill(CUSTOM_CLIMBS.copy.more, 260, 80, 0x3f7a5a, 34).setDepth(0);
    button.disableInteractive();
    this.list.add(button);
    this.items.push({ climb: null, container: button, height: 80 });
  }

  // The world's first stage cut to the card's rounded shape, tinted with the climb's own colour
  // and darkened (or coloured) towards its bottom, baked once per look into a texture.
  private cardArt(cardColor: string, overlayColor: string): string {
    const { width: w, height: h, radius: r } = CUSTOM_CLIMBS.screen.card;
    const path = this.world.tiers[0].background;
    const key = `challenge-card:${path}:${cardColor}:${overlayColor}`;
    if (!this.textures.exists(key)) {
      const canvas = this.textures.createCanvas(key, w, h)!;
      const context = canvas.getContext();
      const source = this.textures.get(textureKey(path)).getSourceImage() as HTMLImageElement;
      context.beginPath();
      context.roundRect(0, 0, w, h, r);
      context.clip();
      const cropW = Math.min(source.width, (source.height * w) / h);
      const cropH = (cropW * h) / w;
      context.drawImage(source, (source.width - cropW) / 2, (source.height - cropH) / 2, cropW, cropH, 0, 0, w, h);
      if (overlayColor) {
        context.globalAlpha = CUSTOM_CLIMBS.cardLook.tint;
        context.fillStyle = overlayColor;
        context.fillRect(0, 0, w, h);
        context.globalAlpha = 1;
      }
      const band = cardColor || CUSTOM_CLIMBS.cardLook.plain;
      const shade = context.createLinearGradient(0, h - 140, 0, h);
      shade.addColorStop(0, `${band}00`);
      shade.addColorStop(0.35, `${band}${cardColor ? 'd9' : '99'}`);
      shade.addColorStop(1, `${band}${cardColor ? 'f2' : 'bf'}`);
      context.fillStyle = shade;
      context.fillRect(0, h - 140, w, 140);
      canvas.refresh();
    }
    return key;
  }

  private buildCard(climb: CustomClimbModel): Phaser.GameObjects.Container {
    const copy = CUSTOM_CLIMBS.copy;
    const { width: w, height: h, radius: r } = CUSTOM_CLIMBS.screen.card;
    const font = OPENING.text.fontFamily;
    // A colour the server sent is used only if it is one.
    const own = (color: string | null | undefined) => (color && /^#[0-9a-fA-F]{6}$/.test(color) ? color : '');
    const cardColor = own(climb.cardColor);
    const art = this.add.image(0, 0, this.cardArt(cardColor, own(climb.overlayColor)));
    const textColor = own(climb.textColor);
    const borderColor = own(climb.borderColor) || cardColor;
    const title = `${climb.isFavorite ? copy.pinnedMark : ''}${climb.name ?? ''}`;
    const name = this.add.text(-w / 2 + 24, h / 2 - 96, title, { fontFamily: font, fontStyle: 'bold', fontSize: '40px', color: textColor || OPENING.text.titleColor, stroke: textColor ? wordsOutline(textColor) : OPENING.text.titleStroke, strokeThickness: 6 }).setOrigin(0, 0.5);
    let lines: string;
    if (climb.isOwner) {
      const who = [climb.visibility === 'public' ? copy.public : copy.private, ...(climb.pass ? [copy.pass(climb.pass)] : [])].join(' · ');
      const state = climbState(climb);
      const feedback = state === 'live' ? `${copy.states.live.replace(/\.$/, '')} · ${copy.clears(climb.clears ?? 0)}` : copy.states[state];
      lines = `${who}\n${feedback}`;
    } else lines = `${copy.by(climb.ownerName ?? copy.someone)}\n${copy.clears(climb.clears ?? 0)}${climb.rating != null ? ` · ${copy.cardRating(climb.rating)}` : ''}`;
    const text = this.add.text(-w / 2 + 24, h / 2 - 34, lines, { fontFamily: font, fontStyle: 'bold', fontSize: '24px', color: textColor || CUSTOM_CLIMBS.cardLook.words, lineSpacing: 2 }).setOrigin(0, 0.5);
    const floors = this.add.text(w / 2 - 22, -h / 2 + 20, copy.floors(climb.floors ?? 0), { fontFamily: font, fontStyle: 'bold', fontSize: '34px', color: '#ffffff', stroke: '#10261b', strokeThickness: 6 }).setOrigin(1, 0);
    const frame = this.add.graphics();
    frame.lineStyle(9, borderColor ? Phaser.Display.Color.HexStringToColor(borderColor).color : CREAM, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, r);
    // No play mark (owner, 2026-12-11): the whole card opens the climb.
    const card = this.add.container(0, 0, [art, name, text, floors, frame]);
    card.setSize(w, h);
    this.list.add(card);
    return card;
  }

  // ---- Dragging, and taps on the list ----

  private inList(pointer: Phaser.Input.Pointer): boolean {
    return pointer.y >= this.listTop && pointer.y <= this.listBottom;
  }

  private onDown(pointer: Phaser.Input.Pointer): void {
    if (!this.ready || this.panel || this.tourStep !== null || !this.inList(pointer)) return;
    // The scroll-to-top button sits over the list.
    if (this.toTop.visible && Phaser.Math.Distance.Between(pointer.x, pointer.y, this.toTop.x, this.toTop.y) <= (this.toTop.width * this.toTop.scaleX) / 2) return;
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
    if (!item || item.skeleton) return;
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
    // Offered once a card or two has gone past.
    this.toTop.setVisible(-this.scroll > CUSTOM_CLIMBS.screen.card.height * 1.5 * this.cardScale);
  }

  private buildToTop(): void {
    const r = CUSTOM_CLIMBS.screen.round / 2;
    const g = this.add.graphics().fillStyle(0x46a566, 1).fillCircle(0, 0, r).lineStyle(7, CREAM, 1).strokeCircle(0, 0, r - 3.5);
    g.fillStyle(0xffffff, 1).fillTriangle(-24, -2, 24, -2, 0, -30).fillRect(-8, -4, 16, 20);
    const words = this.add.text(0, 30, CUSTOM_CLIMBS.copy.toTop, { fontFamily: OPENING.text.fontFamily, fontStyle: 'bold', fontSize: '22px', color: '#ffffff' }).setOrigin(0.5);
    this.toTop = this.add.container(0, 0, [g, words]).setDepth(6).setVisible(false);
    this.toTop.setSize(r * 2, r * 2).setInteractive({ useHandCursor: true });
    this.pressable(this.toTop, () => {
      const from = { y: this.scroll };
      this.tweens.add({ targets: from, y: 0, duration: 350, ease: 'Cubic.Out', onUpdate: () => this.scrollTo(from.y) });
    });
  }

  // ---- The wisp's tour (the first time here) ----

  private startTour(): void {
    if (!this.ready || this.panel || this.tourStep !== null || tourSeen('challenge')) return;
    this.tourStep = 0;
    this.wispAt = { x: -60, y: 400 };
    this.drawTour();
  }

  private drawTour(): void {
    this.tourLayer?.destroy(true);
    this.tourLayer = null;
    if (this.tourStep === null) return;
    const step = CUSTOM_CLIMBS.guide.challenge[this.tourStep];
    const { width, height } = this.scale;
    const s = Math.min(width, (height * 9) / 16) / LOGICAL_WIDTH;
    const left = (width - LOGICAL_WIDTH * s) / 2;
    const around = (...parts: Phaser.GameObjects.Container[]) =>
      parts
        .map((p) => new Phaser.Geom.Rectangle(p.x - (p.width * p.scaleX) / 2, p.y - (p.height * p.scaleY) / 2, p.width * p.scaleX, p.height * p.scaleY))
        .reduce((a, b) => Phaser.Geom.Rectangle.Union(a, b));
    const spots = {
      tabs: () => around(...this.tabButtons),
      list: () => new Phaser.Geom.Rectangle(left + 24 * s, this.listTop, (LOGICAL_WIDTH - 48) * s, Math.min(this.listBottom - this.listTop, CUSTOM_CLIMBS.screen.card.height * this.cardScale + 24 * s)),
      find: () => around(this.find),
      treats: () => around(this.balance),
      create: () => around(this.create_),
    };
    const rect = spots[step.spot]();
    const columnHeight = height / s;
    this.tourLayer = this.add.container(left, 0).setScale(s).setDepth(60);
    this.wispAt = drawGuide(this, this.tourLayer, {
      box: { x: (rect.centerX - left) / s, y: rect.centerY / s, w: rect.width / s, h: rect.height / s },
      text: step.text,
      from: this.wispAt,
      columnHeight,
      skipY: columnHeight * 0.8,
      onSkip: () => this.endTour(),
      onTap: () => {
        if (this.tourStep === null) return;
        if (this.tourStep >= CUSTOM_CLIMBS.guide.challenge.length - 1) return this.endTour();
        this.tourStep++;
        this.drawTour();
      },
    });
  }

  private endTour(): void {
    noteTour('challenge');
    // After the tap that ended it has been handled.
    this.time.delayedCall(0, () => {
      this.tourStep = null;
      this.drawTour();
    });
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

  // Into the climb. A real one, and a try from the builder (owner, 2026-12-11), counts as a climb
  // pick for the video rule (ads/ads.ts). Only a real one warps in.
  private go(data: ClimbSceneData, pick = false): void {
    this.ready = false;
    let started = false;
    const start = () => {
      if (started) return;
      started = true;
      this.scene.start(SCENE_KEYS.climb, pick ? { ...data, warp: true } : data);
    };
    const afterVideo = () => {
      if (!noteClimbPicked()) return start();
      void showVideo(this.game).then(start);
      this.time.delayedCall(ADS.videoFallbackTapMs, () => this.input.once(Phaser.Input.Events.POINTER_DOWN, start));
    };
    // Entering a challenge: the warp, then sometimes a video.
    if (pick) return playWarpOver(this, afterVideo);
    if (data.trial) return afterVideo();
    start();
  }

  // ---- Layout ----

  private layout(): void {
    if (!this.title) return;
    const { width, height } = this.scale;
    const cfg = CUSTOM_CLIMBS.screen;
    fitCamera(this);
    coverImage(this.background, width, height);
    const insets = safeAreaInsets(this.scale);
    const scale = Math.min(width, (height * 9) / 16) / LOGICAL_WIDTH;
    const barY = insets.top + (cfg.margin + cfg.barHeight / 2) * scale;
    this.back.setScale(scale).setPosition((cfg.margin + cfg.round / 2) * scale, barY);
    this.balance.setScale(scale).setPosition((cfg.margin + cfg.round + 16 + cfg.chip.width / 2) * scale, barY);
    const createX = width - (cfg.margin + cfg.round / 2) * scale;
    this.create_.setScale(scale).setPosition(createX, barY);
    this.find.setScale(scale).setPosition(createX - (cfg.round + 16) * scale, barY);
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
    this.toTop.setScale(scale).setPosition(width - (cfg.margin + cfg.round / 2) * scale, bottom - (cfg.round / 2 + 8) * scale);
    this.scrollTo(this.scroll);
    if (this.tourStep !== null) this.drawTour();
  }
}
