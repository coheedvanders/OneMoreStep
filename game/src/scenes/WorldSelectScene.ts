import { ADS } from '../config/adConfig';
import Phaser from 'phaser';
import { BACKGROUND_COLOR, LOGICAL_WIDTH } from '../config/gameConfig';
import { OPENING } from '../config/openingConfig';
import { SCENE_KEYS } from '../config/sceneKeys';
import { playHomeMusic } from '../audio/gameAudio';
import { GAME, loadImage, textureKey } from '../content/content';
import type { WorldAccess } from '../../../shared/src/content/worldOrder';
import type { WorldContent } from '../../../shared/src/content/schema';
import { climbsFor } from '../levels/climbLibrary';
import { loadAtlasArt, prepareAtlasArt } from '../ui/AtlasBook';
import { reportLoadErrors, showLoading } from '../loading';
import { loadBestPlatforms } from '../state/bestPlatformStore';
import { hasAtlas } from '../state/atlasStore';
import type { ClimbType } from '../../../shared/src/levels/climb';
import { getSelectedWorld, setSelectedWorld, worldsWithAccess } from '../state/worldSelectionStore';
import { coverImage, fitCamera } from '../ui/coverImage';
import { safeAreaInsets } from '../ui/safeArea';
import { OnlineButtons } from '../ui/OnlineButtons';
import { onlineEnabled } from '../online/online';
import { ProfilePanel } from '../ui/ProfilePanel';
import { GameMenuPanel } from '../ui/GameMenuPanel';
import { WorldTopButtons } from '../ui/WorldTopButtons';
import { ONLINE } from '../config/apiConfig';
import { adsEnabled, dailyGiftReady, hideBanner, noteClimbPicked, showBanner, showDailyGift, showVideo } from '../ads/ads';
import { TREAT_KEY } from '../loading';
import { LeaderboardPanel } from '../ui/LeaderboardPanel';
import { askForRatingOnce } from '../rating/rating';
import { RATING } from '../config/ratingConfig';
import { CUSTOM_CLIMBS } from '../config/customClimbConfig';
import { createMenuButton } from '../ui/menuButton';
import { CustomPanel } from '../ui/CustomPanel';
import type { CustomReturn } from '../custom/customTypes';
import type { ClimbSceneData } from './ClimbScene';

// World selection (owner, 2026-10-22; GAME_DESIGN.md §1 "Worlds", §10.3): its own
// screen after pet selection, always shown (owner, 2026-10-24; it was skipped with one
// world). Every world is a card, in world order: its name over its first tier's
// background, and the player's best floor there (or "No best yet"); after them a
// greyed "Coming soon" card that can't be picked. Worlds open in order (worldOrder.ts); a locked card is
// greyed out with what opens it and can't be picked. The choice is saved at once and
// pre-selected next time. Under the cards (owner, 2026-10-26) ATLAS starts the world's
// atlas climb, its introduction, and ENDLESS its endless climbs, open once the world's
// atlas is found. Since 2026-10-27 (owner: "not just dull buttons") they are two
// picture tiles for the selected world: ATLAS its book bobbing over its first stage
// (closed and glowing until found, then open with "Found!"), ENDLESS its last stage's
// sky with sparkles rising and the best floor; locked, ENDLESS is grey with a padlock,
// and tapping it shakes it and points at the atlas. Existing art only (the atlas sheet,
// the stage backgrounds); the padlock and sparkles are drawn in code. Wording, look, and
// the background are TEMPORARY. Once a world is selected (owner, 2026-10-31) a guide
// points at the tiles: a pulsing gold glow on the ones to pick (ATLAS alone until the
// atlas is found, then both) and a tip-style bubble above them, every visit, until a
// tile is tapped. Presentation only (OPENING.worldSelect.guide). When the game has an API
// (owner, 2026-11-02) the top corners hold Profile and the selected world's Leaderboards, and
// once the selected world's atlas is found (owner, 2026-11-13) CUSTOM over the tiles opens its
// custom climbs (ui/CustomPanel.ts).

const CARD = { width: 600, height: 250, gap: 32, radius: 14 } as const;

interface WorldCard {
  access: WorldAccess;
  container: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Graphics;
}

type Mode = 'atlas' | 'endless';

export class WorldSelectScene extends Phaser.Scene {
  private background!: Phaser.GameObjects.Image;
  private shade!: Phaser.GameObjects.Rectangle;
  private title!: Phaser.GameObjects.Text;
  private cards: WorldCard[] = [];
  private comingSoon!: Phaser.GameObjects.Container;
  // The ATLAS and ENDLESS tiles of the selected world (rebuilt when it changes).
  private tiles: Record<Mode, Phaser.GameObjects.Container> | null = null;
  private tilesFor = '';
  private best: Record<string, number> = {};
  private selected!: string;
  private ready = false;
  private layoutScale = 1;
  // The guide to the tiles: glows inside the tiles it points at, and one bubble.
  private guideGlows: Phaser.GameObjects.Graphics[] = [];
  private guideBubble: Phaser.GameObjects.Container | null = null;
  private guideTimer?: Phaser.Time.TimerEvent;
  private onlineButtons: OnlineButtons | null = null;
  private topButtons!: WorldTopButtons;
  private gift: Phaser.GameObjects.Container | null = null;
  private giftLabel: Phaser.GameObjects.Text | null = null;
  private giftBusy = false;
  private onlinePanel: { close(): void } | null = null;
  // CUSTOM over the tiles: online, and the selected world's atlas found.
  private customButton: Phaser.GameObjects.Container | null = null;

  constructor() {
    super(SCENE_KEYS.worldSelect);
  }

  preload(): void {
    reportLoadErrors(this);
    showLoading(this);
    loadImage(this, GAME.opening.petSelect.background);
    for (const { world } of worldsWithAccess()) {
      loadImage(this, world.tiers[0].background);
      loadImage(this, world.tiers[world.tiers.length - 1].background);
      loadAtlasArt(this, world);
    }
  }

  // askRating: back from a found atlas (ClimbScene), so Google Play's rating card may be asked
  // for, once ever (§2 "Rating and sharing"). custom: back from a custom climb or a test-play,
  // so the Custom panel opens again where it was.
  create(data?: { askRating?: boolean; custom?: CustomReturn }): void {
    playHomeMusic(this);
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
    this.best = best;
    this.cards = worldsWithAccess().map((access) => this.createCard(access, best[access.world.id] ?? null));
    this.comingSoon = this.createComingSoon();
    this.tiles = null;
    this.tilesFor = '';
    this.guideGlows = [];
    this.guideBubble = null;
    this.guideTimer = undefined;
    // Every world's atlas baked now, so its large sheet is freed at once.
    for (const { world } of worldsWithAccess()) prepareAtlasArt(this, world);
    this.onlineButtons = onlineEnabled() ? new OnlineButtons(this, { onProfile: () => this.openProfile(), onBoards: () => this.openBoards() }) : null;
    this.giftBusy = false;
    this.createGift();
    this.topButtons = new WorldTopButtons(this, { onPet: () => this.changePet(), onMenu: () => this.openMenu() });
    this.customButton = onlineEnabled() ? createMenuButton(this, CUSTOM_CLIMBS.copy.button, () => this.openCustom()).setDepth(5).setVisible(false) : null;
    this.layout();
    showBanner();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      dailyGiftReady(null);
      hideBanner();
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
      this.onlinePanel?.close();
      this.onlineButtons?.destroy();
      this.onlineButtons = null;
    });

    // Taps count once the fade-in has finished, so pet selection's START can't also
    // pick a world.
    const fade = Phaser.Display.Color.HexStringToColor(BACKGROUND_COLOR);
    this.cameras.main.fadeIn(OPENING.worldSelect.fadeInMs, fade.red, fade.green, fade.blue);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_IN_COMPLETE, () => {
      this.ready = true;
      this.queueGuide();
      if (data?.askRating) this.time.delayedCall(RATING.askDelayMs, askForRatingOnce);
      if (data?.custom) this.openCustom(data.custom);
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

  // ---- The ATLAS and ENDLESS tiles ----

  private tileText(label: string, size: number, color = '#fff6e6', wrap = 0): Phaser.GameObjects.Text {
    return this.add
      .text(0, 0, label, {
        fontFamily: OPENING.text.fontFamily,
        fontStyle: 'bold',
        fontSize: `${size}px`,
        color,
        stroke: '#10261b',
        strokeThickness: Math.round(size * 0.18),
        align: 'center',
        ...(wrap ? { wordWrap: { width: wrap } } : {}),
      })
      .setOrigin(0.5);
  }

  // A stage background cropped to the tile, darkened towards its bottom for the words.
  private tileBackdrop(path: string, grey: boolean): Phaser.GameObjects.GameObject[] {
    const { width: w, height: h } = OPENING.worldSelect.modeTile;
    const art = this.add.image(0, 0, textureKey(path));
    const cropW = Math.min(art.width, (art.height * w) / h);
    const cropH = (cropW * h) / w;
    art.setCrop((art.width - cropW) / 2, (art.height - cropH) / 2, cropW, cropH).setScale(w / cropW);
    if (grey) art.setTint(0x7d847f);
    const shade = this.add.graphics();
    for (let i = 0; i < 10; i++) shade.fillStyle(0x10261b, 0.07 * i).fillRect(-w / 2, h / 2 - 150 + i * 15, w, 15);
    return [art, shade];
  }

  private buildTiles(world: WorldContent): Record<Mode, Phaser.GameObjects.Container> {
    const cfg = OPENING.worldSelect;
    const t = cfg.modeTile;
    const found = hasAtlas(world.id);

    // ATLAS: the book over the first stage, bobbing; glowing and closed until found,
    // then open.
    const atlasParts: Phaser.GameObjects.GameObject[] = [...this.tileBackdrop(world.tiers[0].background, false)];
    const glow = this.add.graphics();
    for (let i = 5; i >= 1; i--) glow.fillStyle(0xffe9a8, 0.07 * (6 - i)).fillCircle(0, 0, 30 + i * 16);
    glow.setPosition(0, -48);
    atlasParts.push(glow);
    this.tweens.add({ targets: glow, alpha: { from: found ? 0.45 : 0.6, to: found ? 0.75 : 1 }, scale: { from: 0.92, to: 1.08 }, duration: t.bobMs, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    const art = prepareAtlasArt(this, world);
    if (art && world.atlas) {
      const open = world.atlas.open;
      const pose = found ? (open[open.length - 1] ?? world.atlas.display) : world.atlas.display;
      const book = this.add.image(0, -48, art.key, art.frames[pose - 1] ?? art.frames[0]).setScale(t.bookHeight / art.height);
      this.tweens.add({ targets: book, y: -48 - t.bobPx, duration: t.bobMs / 2, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      atlasParts.push(book);
    }
    const floors = climbsFor(world.id, 'atlas')[0]?.platforms.length;
    const atlasHint = found ? cfg.atlasFound : floors ? cfg.atlasHint.replace('{floors}', String(floors)) : cfg.atlasHintPlain;
    atlasParts.push(this.tileText(cfg.atlasButton, 54).setPosition(0, t.height / 2 - 92), this.tileText(atlasHint, 22, found ? '#c9f2c0' : '#fff6e6', t.width - 36).setPosition(0, t.height / 2 - 40));
    const atlas = this.tileContainer(atlasParts, found ? 0xfff6e6 : 0xf6c945, () => this.start('atlas'));

    // ENDLESS: the last stage's sky with sparkles rising, and the best floor; grey with a
    // padlock until the atlas is found.
    const endlessParts: Phaser.GameObjects.GameObject[] = [...this.tileBackdrop(world.tiers[world.tiers.length - 1].background, !found)];
    if (found) {
      for (let i = 0; i < t.sparkles; i++) {
        const x = -t.width / 2 + 30 + ((i * 97) % (t.width - 60));
        const dot = this.add.graphics();
        dot.fillStyle(0xfff6c9, 0.9).fillCircle(0, 0, 5 + (i % 3) * 2);
        dot.fillStyle(0xffffff, 1).fillCircle(0, 0, 2);
        dot.setPosition(x, t.height / 2 - 120);
        this.tweens.add({ targets: dot, y: -t.height / 2 + 20, alpha: { from: 1, to: 0 }, duration: t.sparkleMs, delay: (i * t.sparkleMs) / t.sparkles, repeat: -1, ease: 'Sine.Out' });
        endlessParts.push(dot);
      }
      endlessParts.push(this.tileText('∞', 120, '#fff6e6').setPosition(0, -60).setAlpha(0.95));
    } else endlessParts.push(this.padlock(0, -60));
    const best = this.best[world.id];
    const endlessHint = !found ? cfg.endlessLocked : best ? cfg.endlessBest.replace('{best}', String(best)) : cfg.endlessHint;
    endlessParts.push(this.tileText(cfg.endlessButton, 54, found ? '#fff6e6' : '#d6dcd8').setPosition(0, t.height / 2 - 92), this.tileText(endlessHint, found && best ? 30 : 22, found ? '#ffe28a' : '#fff6e6', t.width - 36).setPosition(0, t.height / 2 - 40));
    const endless = this.tileContainer(endlessParts, found ? 0xfff6e6 : 0x9aa59e, () => (found ? this.start('endless') : this.nudgeToAtlas()));
    return { atlas, endless };
  }

  private tileContainer(parts: Phaser.GameObjects.GameObject[], edge: number, onPress: () => void): Phaser.GameObjects.Container {
    const { width: w, height: h, radius: r } = OPENING.worldSelect.modeTile;
    const frame = this.add.graphics();
    frame.lineStyle(8, edge, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, r);
    const tile = this.add.container(0, 0, [...parts, frame]);
    tile.setSize(w, h).setInteractive({ useHandCursor: true });
    tile.on(Phaser.Input.Events.POINTER_DOWN, () => {
      if (!this.ready) return;
      // A press squashes it a little.
      this.tweens.add({ targets: tile, scaleX: tile.scaleX * 0.95, scaleY: tile.scaleY * 0.95, duration: 70, yoyo: true });
      this.hideGuide();
      onPress();
    });
    return tile;
  }

  // The daily treat gift: a button under the title, shown once its video has loaded.
  private createGift(): void {
    this.gift = null;
    this.giftLabel = null;
    if (!adsEnabled) return;
    const cfg = OPENING.worldSelect.gift;
    const g = this.add.graphics();
    g.fillStyle(0xfff6e6, 0.97).fillRoundedRect(-cfg.width / 2, -cfg.height / 2, cfg.width, cfg.height, cfg.height / 2);
    g.lineStyle(4, 0x3f7a5a, 1).strokeRoundedRect(-cfg.width / 2, -cfg.height / 2, cfg.width, cfg.height, cfg.height / 2);
    const label = this.add
      .text(cfg.treatSize / 2, 0, cfg.offer.replace('{n}', String(ADS.dailyGift.treats)), { fontFamily: OPENING.text.fontFamily, fontStyle: 'bold', fontSize: `${cfg.fontSize}px`, color: '#3f2a1a' })
      .setOrigin(0.5);
    const parts: Phaser.GameObjects.GameObject[] = [g, label];
    if (this.textures.exists(TREAT_KEY)) {
      const treat = this.add.image(label.x - label.width / 2 - cfg.treatSize / 2 - 6, 0, TREAT_KEY);
      treat.setScale(cfg.treatSize / treat.width);
      parts.push(treat);
    }
    this.gift = this.add.container(0, 0, parts).setDepth(10).setVisible(false);
    this.gift.setSize(cfg.width, cfg.height).setInteractive({ useHandCursor: true });
    this.gift.on(Phaser.Input.Events.POINTER_DOWN, () => void this.takeGift());
    this.giftLabel = label;
    const show = () => this.gift?.setVisible(true);
    if (dailyGiftReady(show)) show();
  }

  private async takeGift(): Promise<void> {
    if (!this.ready || this.onlinePanel || this.giftBusy) return;
    this.giftBusy = true;
    const given = await showDailyGift(this.game);
    this.giftBusy = false;
    const gift = this.gift;
    if (!gift || !gift.scene) return;
    if (!given) {
      gift.setVisible(dailyGiftReady(() => gift.scene && gift.setVisible(true)));
      return;
    }
    const cfg = OPENING.worldSelect.gift;
    gift.disableInteractive();
    this.giftLabel?.setText(cfg.got.replace('{n}', String(given)));
    this.time.delayedCall(cfg.gotMs, () => gift.setVisible(false));
  }

  private changePet(): void {
    if (!this.ready || this.onlinePanel) return;
    this.ready = false;
    this.scene.start(SCENE_KEYS.petSelect);
  }

  private openMenu(): void {
    if (!this.ready || this.onlinePanel) return;
    this.onlinePanel = new GameMenuPanel({
      onSound: (on) => {
        this.sound.mute = !on;
      },
      onTyping: (typing) => {
        if (!this.scene.isActive()) return;
        if (typing) hideBanner();
        else showBanner();
      },
      onClosed: () => {
        this.onlinePanel = null;
        if (this.scene.isActive()) showBanner();
      },
    });
  }

  private openProfile(): void {
    if (!this.ready || this.onlinePanel) return;
    this.onlinePanel = new ProfilePanel({
      onPictureChanged: () => this.onlineButtons?.refresh(),
      onPictureChosen: (ref) => this.onlineButtons?.showPictureOf(ref),
      onTyping: (typing) => {
        if (!this.scene.isActive()) return;
        if (typing) hideBanner();
        else showBanner();
      },
      onClosed: () => {
        this.onlinePanel = null;
        this.onlineButtons?.refresh();
        if (this.scene.isActive()) showBanner();
      },
    });
  }

  private openBoards(): void {
    if (!this.ready || this.onlinePanel) return;
    const world = worldsWithAccess().find(({ world: w }) => w.id === this.selected)?.world;
    if (!world) return;
    this.onlinePanel = new LeaderboardPanel(world.id, world.name, () => {
      this.onlinePanel = null;
    });
  }

  // The selected world's custom climbs (owner, 2026-11-13). PLAY or TEST-PLAY starts the climb.
  private openCustom(back?: CustomReturn): void {
    if (!this.ready || this.onlinePanel || !this.customShown()) return;
    const world = worldsWithAccess().find(({ world: w }) => w.id === this.selected)?.world;
    if (!world) return;
    this.hideGuide();
    const panel = new CustomPanel(world, back, {
      onPlay: (data: ClimbSceneData) => {
        this.ready = false;
        setSelectedWorld(this.selected);
        panel.close();
        this.scene.start(OPENING.worldSelect.destination, data);
      },
      onTyping: (typing) => {
        if (!this.scene.isActive()) return;
        if (typing) hideBanner();
        else showBanner();
      },
      onClosed: () => {
        this.onlinePanel = null;
        if (this.scene.isActive()) showBanner();
      },
    });
    this.onlinePanel = panel;
  }

  private customShown(): boolean {
    return !!this.customButton && hasAtlas(this.selected);
  }

  // A padlock drawn in code (no art for it).
  private padlock(x: number, y: number): Phaser.GameObjects.Graphics {
    const g = this.add.graphics();
    g.lineStyle(14, 0xe9ece6, 1).beginPath().arc(0, -18, 30, Math.PI, 0).strokePath();
    g.lineBetween(-30, -18, -30, 4).lineBetween(30, -18, 30, 4);
    g.fillStyle(0xe9ece6, 1).fillRoundedRect(-46, 0, 92, 72, 14);
    g.fillStyle(0x55615a, 1).fillCircle(0, 28, 10).fillRect(-4, 30, 8, 22);
    return g.setPosition(x, y);
  }

  // ENDLESS tapped before the atlas is found: it shakes, and the ATLAS tile pulses.
  private nudgeToAtlas(): void {
    const tiles = this.tiles;
    if (!tiles) return;
    const x = tiles.endless.x;
    this.tweens.add({ targets: tiles.endless, x: { from: x - 10, to: x + 10 }, duration: 50, yoyo: true, repeat: 3, onComplete: () => tiles.endless.setX(x) });
    const s = tiles.atlas.scaleX;
    this.tweens.add({ targets: tiles.atlas, scaleX: s * 1.08, scaleY: s * 1.08, duration: 160, yoyo: true, repeat: 1, ease: 'Sine.InOut' });
  }

  private choose(access: WorldAccess): void {
    if (!this.ready || !access.unlocked) return;
    const changed = access.world.id !== this.selected;
    if (changed) this.hideGuide();
    this.selected = access.world.id;
    setSelectedWorld(this.selected);
    this.refresh();
    if (changed) this.queueGuide();
  }

  // ---- The guide to the tiles ----

  private queueGuide(): void {
    this.guideTimer?.remove();
    this.guideTimer = this.time.delayedCall(OPENING.worldSelect.guide.delayMs, () => this.showGuide());
  }

  private showGuide(): void {
    const tiles = this.tiles;
    if (!tiles || this.guideBubble) return;
    const g = OPENING.worldSelect.guide;
    const t = OPENING.worldSelect.modeTile;
    const found = hasAtlas(this.selected);

    // A gold glow round each tile to pick: rings fading outwards, pulsing.
    for (const tile of found ? [tiles.atlas, tiles.endless] : [tiles.atlas]) {
      const glow = this.add.graphics();
      for (let i = g.rings; i >= 1; i--) {
        const out = i * g.ringSpread;
        glow.lineStyle(g.ringWidth, g.color, 1 - (i - 1) / g.rings);
        glow.strokeRoundedRect(-t.width / 2 - out, -t.height / 2 - out, t.width + out * 2, t.height + out * 2, t.radius + out);
      }
      tile.add(glow);
      glow.setAlpha(0);
      this.tweens.add({ targets: glow, alpha: { from: g.minAlpha, to: 1 }, scale: { from: 1, to: 1 + g.pulseScale }, duration: g.pulseMs, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      this.guideGlows.push(glow);
    }

    // The bubble, drawn like the run's tips, its arrow pointing down at the tiles.
    const b = g.bubble;
    const words = this.add
      .text(0, 0, found ? g.pick : g.atlasFirst, { fontFamily: OPENING.text.fontFamily, fontStyle: 'bold', fontSize: `${b.fontSize}px`, color: '#3f2a1a', align: 'center' })
      .setOrigin(0.5);
    const w = words.width + b.padding * 2;
    const h = words.height + b.padding * 2;
    const box = this.add.graphics();
    box.fillStyle(0xfff6e6, 0.97).lineStyle(4, 0x3f7a5a, 1);
    box.fillRoundedRect(-w / 2, -b.arrow - h, w, h, 18).strokeRoundedRect(-w / 2, -b.arrow - h, w, h, 18);
    box.fillTriangle(-16, -b.arrow, 16, -b.arrow, 0, 0);
    box.lineBetween(-16, -b.arrow, 0, 0).lineBetween(16, -b.arrow, 0, 0);
    words.setPosition(0, -b.arrow - h / 2);
    const bob = this.add.container(0, 0, [box, words]);
    this.tweens.add({ targets: bob, y: -b.bobPx, duration: b.bobMs / 2, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    this.guideBubble = this.add.container(0, 0, [bob]).setDepth(10).setAlpha(0).setScale(0.85);
    this.placeGuide();
    const scale = this.guideBubble.scaleX;
    this.guideBubble.setScale(scale * 0.85);
    this.tweens.add({ targets: this.guideBubble, alpha: 1, scale, duration: 180, ease: 'Back.Out' });
  }

  // The bubble above the middle of the tiles it points at.
  private placeGuide(): void {
    const bubble = this.guideBubble;
    if (!bubble || !this.tiles) return;
    const t = OPENING.worldSelect.modeTile;
    const { scale } = this.tileArea;
    const x = hasAtlas(this.selected) ? this.scale.width / 2 : this.tiles.atlas.x;
    const y = this.tileArea.y - (t.height / 2 + OPENING.worldSelect.guide.bubble.gap + this.customRoom()) * scale;
    bubble.setPosition(x, y).setScale(scale);
  }

  private hideGuide(): void {
    this.guideTimer?.remove();
    this.guideTimer = undefined;
    for (const glow of this.guideGlows) {
      this.tweens.killTweensOf(glow);
      glow.destroy();
    }
    this.guideGlows = [];
    if (this.guideBubble) {
      this.tweens.killTweensOf([this.guideBubble, ...this.guideBubble.list]);
      this.guideBubble.destroy(true);
      this.guideBubble = null;
    }
  }

  private start(mode: ClimbType): void {
    if (!this.ready) return;
    // Endless opens with the world's atlas.
    if (mode === 'endless' && !hasAtlas(this.selected)) return;
    this.ready = false;
    // Saving here too means a first-time player who keeps the start world is remembered.
    setSelectedWorld(this.selected);
    let started = false;
    const go = () => {
      if (started) return;
      started = true;
      this.scene.start(OPENING.worldSelect.destination, { mode });
    };
    // Sometimes a video first (ads/ads.ts). If it never reports its end, a tap still goes on.
    if (!noteClimbPicked()) return go();
    void showVideo(this.game).then(go);
    this.time.delayedCall(ADS.videoFallbackTapMs, () => this.input.once(Phaser.Input.Events.POINTER_DOWN, go));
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
    this.layoutTiles();
  }

  // The selected world's tiles, side by side under the cards (rebuilt for another world).
  private tileArea = { y: 0, scale: 1 };

  private layoutTiles(): void {
    if (this.tilesFor !== this.selected) {
      for (const tile of this.tiles ? [this.tiles.atlas, this.tiles.endless] : []) {
        this.tweens.killTweensOf([tile, ...tile.list]);
        tile.destroy();
      }
      const access = this.cards.find((c) => c.access.world.id === this.selected)?.access;
      this.tiles = access ? this.buildTiles(access.world) : null;
      this.tilesFor = this.selected;
    }
    if (!this.tiles) return;
    const t = OPENING.worldSelect.modeTile;
    const { y, scale } = this.tileArea;
    const half = ((t.width + t.gap) / 2) * scale;
    this.tiles.atlas.setScale(scale).setPosition(this.scale.width / 2 - half, y);
    this.tiles.endless.setScale(scale).setPosition(this.scale.width / 2 + half, y);
    const shown = this.customShown();
    this.customButton?.setVisible(shown);
    if (shown) this.customButton?.setScale(scale * CUSTOM_CLIMBS.buttonScale).setPosition(this.scale.width / 2, y - (t.height / 2 + CUSTOM_CLIMBS.buttonGap + this.customButtonHeight() / 2) * scale);
    this.placeGuide();
  }

  // The CUSTOM button's height in the tiles' logical px, and the room it takes above them.
  private customButtonHeight(): number {
    return (this.customButton?.height ?? 0) * CUSTOM_CLIMBS.buttonScale;
  }

  private customRoom(): number {
    return this.customShown() ? this.customButtonHeight() + CUSTOM_CLIMBS.buttonGap : 0;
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
    // The cup in the corner, then the menu, then the pet.
    this.onlineButtons?.layout(width, insets, scale, 2 * (ONLINE.buttons.size + 12));
    this.topButtons.layout(width, insets, scale, !!this.onlineButtons);
    // The ATLAS and ENDLESS tiles at the bottom (two side by side fit the logical width).
    const t = OPENING.worldSelect.modeTile;
    const tileScale = Math.min(scale, (width - 32) / (2 * t.width + t.gap));
    const bannerRoom = adsEnabled ? (ADS.bannerRoomPx + ADS.worldTilesExtraRoomPx) * this.scale.displayScale.y : 0;
    const tilesY = height - insets.bottom - bannerRoom - (t.height / 2 + 36) * tileScale;
    this.tileArea = { y: tilesY, scale: tileScale };

    // One card per row between the title and the tiles, shrunk to fit when there are
    // more worlds than room.
    const rows = this.cards.length + 1; // and the coming-soon card
    // The gift's button, when ads are on, sits in its own row under the title.
    const giftRoom = this.gift ? OPENING.worldSelect.gift.roomPx * scale : 0;
    this.gift?.setScale(scale).setPosition(width / 2, this.title.y + this.title.displayHeight + (10 + OPENING.worldSelect.gift.height / 2) * scale);
    const top = this.title.y + this.title.displayHeight + 30 * scale + giftRoom;
    const bottom = tilesY - (t.height / 2 + 30 + this.customRoom()) * tileScale;
    const fit = Math.min(1, (bottom - top) / ((rows * CARD.height + (rows - 1) * CARD.gap) * scale));
    this.layoutScale = scale * fit;
    const stepY = (CARD.height + CARD.gap) * this.layoutScale;
    const midY = (top + bottom) / 2;
    this.cards.forEach((card, i) => card.container.setPosition(width / 2, midY + (i - (rows - 1) / 2) * stepY));
    this.comingSoon.setScale(this.layoutScale * 0.96).setPosition(width / 2, midY + (rows - 1 - (rows - 1) / 2) * stepY);
    this.refresh();
  }
}
