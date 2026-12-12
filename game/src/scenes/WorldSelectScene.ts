import type { Score } from '../rating/shareMessage';
import { HELP } from '../config/helpConfig';
import { atlasFails, helpClaim, setHelpClaim, setToldHelper, toldHelper } from '../state/helpStore';
import { askHelpPanel, assistPanel, cancelHelpPanel, helpNotice, helperCard, thanksCard } from '../ui/HelpPanel';
import { closeMyHelp, completeHelp, myHelp, releaseHelp, type HelpDone } from '../online/online';
import type { HelpRequestModel } from '../../../shared/src/services/OperationService.ts';
import type { OnlinePanel } from '../ui/OnlinePanel';
import Phaser from 'phaser';
import { ADS } from '../config/adConfig';
import { BACKGROUND_COLOR, LOGICAL_WIDTH } from '../config/gameConfig';
import { fitCount } from '../ui/fitCount';
import { HOME } from '../config/homeConfig';
import { OPENING } from '../config/openingConfig';
import { RATING } from '../config/ratingConfig';
import { SCENE_KEYS } from '../config/sceneKeys';
import { TREATS } from '../config/treatConfig';
import { loadSounds, playHomeMusic, playSound } from '../audio/gameAudio';
import { playEntrance } from '../ui/homeEntrance';
import { playWarp } from '../ui/homeWarp';
import { drawGuide, type Box, type GuideSpot } from '../ui/homeGuide';
import { GAME, loadImage, textureKey } from '../content/content';
import type { WorldContent } from '../../../shared/src/content/schema';
import type { ClimbType } from '../../../shared/src/levels/climb';
import { loadAtlasArt, prepareAtlasArt } from '../ui/AtlasBook';
import { reportLoadErrors, showLoading, TREAT_KEY } from '../loading';
import { loadBestPlatforms } from '../state/bestPlatformStore';
import { treatBalance } from '../state/treatStore';
import { allows, isLimited } from '../state/limitedPlay';
import { hasAtlas, markAtlasFound } from '../state/atlasStore';
import { atlasBestTime, guideSeen, noteRateOpened, playMode, rateOpened, saveClimbMode, savedClimbMode, setGuideSeen, type ClimbMode } from '../state/homeStore';
import { formatRunTime } from '../state/runRecordsStore';
import { shareRewardDue } from '../state/shareStore';
import { getSelectedPet } from '../state/petSelectionStore';
import { getSelectedWorld, setSelectedWorld, worldsWithAccess } from '../state/worldSelectionStore';
import { getPetVisual, loadPetSources, petAnimKey, preparePetVisuals } from '../pets/petAtlas';
import { petIds, type PetId } from '../pets/petIds';
import { coverImage, fitCamera } from '../ui/coverImage';
import { safeAreaInsets } from '../ui/safeArea';
import { holdToOpen, hourglass } from '../ui/holdPress';
import { ProfileBadge } from '../ui/ProfileBadge';
import { ProfilePanel } from '../ui/ProfilePanel';
import { GameMenuPanel } from '../ui/GameMenuPanel';
import { LeaderboardPanel } from '../ui/LeaderboardPanel';
import { TreatPanel } from '../ui/TreatPanel';
import { WorldPanel } from '../ui/WorldPanel';
import { adsEnabled, dailyGiftReady, hideBanner, showBanner, showDailyGift } from '../ads/ads';
import { openPrivacyOptions } from '../ads/consent';
import { askForRatingOnce, ratingEnabled, shareEnabled, shareGame } from '../rating/rating';
import { getGifts, onlineEnabled, waitingGiftCount } from '../online/online';
import { onTreatLink, takeClimbLink, takeHelpLink, takeTreatCode } from '../online/treatInbox';
import { enterClimb, getClimb } from '../online/online';
import { failureWords } from '../ui/CustomPanel';
import { CUSTOM_CLIMBS } from '../config/customClimbConfig';

// The home screen (world selection; owner, 2026-12-11, GAME_DESIGN.md §10.3), built so a young
// child can find their way: top, the treats, the daily share and gift, and the menu; then the
// player's picture and name; the pet with a button to switch it; the world's name (tap for every
// world); ATLAS, ENDLESS and CHALLENGE, which only choose; and a large PLAY that starts the
// chosen one, after a short warp. ATLAS is the only choice until the world's atlas is found.
// Padlocked buttons (share, profile, rate) open after a 1-second hold. It is drawn whole on every change, in a
// 720-wide column. Icons are drawn in code; the art is the content's. Look TEMPORARY.

const INK = '#3f2a1a';
const CREAM = 0xfff6e6;
const EDGE = 0x3f7a5a;
const GOLD = 0xffd35c;
const MODES: readonly ClimbMode[] = ['atlas', 'endless', 'custom'];

export class WorldSelectScene extends Phaser.Scene {
  private background!: Phaser.GameObjects.Image;
  private shade!: Phaser.GameObjects.Rectangle;
  // Everything but the background, in logical px of a 720-wide column.
  private root!: Phaser.GameObjects.Container;
  private tiles: Partial<Record<ClimbMode, Phaser.GameObjects.Container>> = {};
  private best: Record<string, number> = {};
  private selected!: string;
  private ready = false;
  private columnHeight = 0;
  private profile: ProfileBadge | null = null;
  private balanceText!: Phaser.GameObjects.Text;
  // The red counter over the treat icon: gifts waiting to be claimed.
  private badge!: Phaser.GameObjects.Container;
  private badgeText!: Phaser.GameObjects.Text;
  private toast: Phaser.GameObjects.Container | null = null;
  private giftReady = false;
  private giftBusy = false;
  private giftGot = 0;
  private shareBusy = false;
  private onlinePanel: { close(): void } | null = null;
  // This visit shows the Rate star.
  private rateStar = false;
  // The warp is playing: nothing is redrawn under it.
  private warping = false;
  private pet: Phaser.GameObjects.Sprite | null = null;
  // Where the things the wisp points at were drawn.
  private spots: Partial<Record<GuideSpot, Box>> = {};
  private guideStep: number | null = null;
  private wispAt = { x: LOGICAL_WIDTH / 2, y: 0 };

  constructor() {
    super(SCENE_KEYS.worldSelect);
  }

  preload(): void {
    reportLoadErrors(this);
    showLoading(this);
    loadPetSources(this, petIds());
    loadSounds(this, ['landSoft', 'ultimateOrb', 'skipFloors']);
    for (const { world } of worldsWithAccess()) {
      for (const tier of world.tiers) loadImage(this, tier.background);
      loadAtlasArt(this, world);
    }
  }

  // askRating: back from a found atlas (ClimbScene), so Google Play's rating card may be asked
  // for, once ever (§2 "Rating and sharing").
  create(data?: { askRating?: boolean; helped?: string; done?: HelpDone | null; helpEnded?: 'time' | 'lost'; score?: Score }): void {
    // Told once: Phaser keeps a scene's data and would hand it back on the next visit.
    this.sys.settings.data = {};
    playHomeMusic(this);
    preparePetVisuals(this, petIds());
    this.selected = getSelectedWorld();
    this.ready = false;
    this.best = loadBestPlatforms(GAME.startWorld);
    this.tiles = {};
    this.toast = null;
    this.giftBusy = false;
    this.giftGot = 0;
    this.shareBusy = false;
    this.warping = false;
    this.pet = null;
    this.spots = {};
    this.guideStep = null;
    // Never on a new player's first look at the screen.
    this.rateStar = (ratingEnabled || import.meta.env.DEV) && guideSeen() && !rateOpened() && Math.random() < HOME.rate.chance;
    // Every world's atlas baked now, so its large sheet is freed at once.
    for (const { world } of worldsWithAccess()) prepareAtlasArt(this, world);

    this.background = this.add.image(0, 0, textureKey(this.world().tiers[0].background));
    this.shade = this.add.rectangle(0, 0, 10, 10, 0x1d3a2b, HOME.shade).setOrigin(0);
    this.root = this.add.container(0, 0);
    this.profile = onlineEnabled() ? new ProfileBadge(this) : null;
    this.giftReady =
      adsEnabled &&
      dailyGiftReady(() => {
        this.giftReady = true;
        this.build();
      });
    this.layout();
    playEntrance(this, this.root, this.pet, () => playSound(this, 'landSoft'));
    // The limited play mode has no tour: it points at things that mode doesn't have (temporary).
    if (!guideSeen() && !isLimited()) this.time.delayedCall(HOME.guide.startDelayMs, () => this.startGuide());
    showBanner();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    // A gift may have arrived while the app was in the background.
    const seen = () => {
      if (document.visibilityState === 'visible') void getGifts();
    };
    document.addEventListener('visibilitychange', seen);
    void getGifts();
    onTreatLink(() => this.openTreatLink());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      dailyGiftReady(null);
      onTreatLink(null);
      document.removeEventListener('visibilitychange', seen);
      hideBanner();
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
      this.onlinePanel?.close();
      this.profile?.destroy();
      this.profile = null;
    });

    // Taps count once the fade-in has finished, so pet selection's START can't also
    // press something here.
    const fade = Phaser.Display.Color.HexStringToColor(BACKGROUND_COLOR);
    this.cameras.main.fadeIn(OPENING.worldSelect.fadeInMs, fade.red, fade.green, fade.blue);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_IN_COMPLETE, () => {
      this.ready = true;
      this.openTreatLink();
      if (data?.helped) {
        const { helped, done, score } = data;
        this.showHelpPanel((closed) => thanksCard(helped, done ?? null, closed, score));
      }
      if (data?.helpEnded === 'time') this.notice(HELP.copy.timeoutTitle, HELP.copy.timeoutWords(HELP.runMinutes));
      if (data?.helpEnded === 'lost') this.notice(HELP.copy.lostTitle, HELP.copy.lostWords);
      this.helpKnown = false;
      this.settleHelp();
      // Asked again only while there is a request, or until the first answer (server cost).
      this.time.addEvent({
        delay: HELP.pollMs,
        loop: true,
        callback: () => {
          if (!this.helpKnown || this.myRequest) this.checkMyHelp();
        },
      });
      if (data?.askRating && allows('ratingCard')) this.time.delayedCall(RATING.askDelayMs, askForRatingOnce);
    });
  }

  // The player's own request for help, as last heard from the server.
  private myRequest: HelpRequestModel | null = null;
  private helpKnown = false;

  private world(): WorldContent {
    const worlds = worldsWithAccess();
    return (worlds.find((a) => a.world.id === this.selected) ?? worlds[0]).world;
  }

  private mode(): ClimbMode {
    // The limited play mode has the atlas climb only (owner, 2026-12-12).
    if (isLimited()) return 'atlas';
    return playMode(hasAtlas(this.selected), onlineEnabled(), savedClimbMode());
  }

  private layout(): void {
    const { width, height } = this.scale;
    fitCamera(this);
    this.background.setTexture(textureKey(this.world().tiers[0].background));
    coverImage(this.background, width, height);
    this.shade.setSize(width, height);
    // A column as wide as a portrait screen would be, in the middle of a wider one.
    const scale = Math.min(width, (height * 9) / 16) / LOGICAL_WIDTH;
    this.root.setScale(scale).setPosition(width / 2 - (LOGICAL_WIDTH / 2) * scale, 0);
    this.columnHeight = height / scale;
    this.build();
  }

  // ---- Drawing ----

  private build(): void {
    if (!this.root?.scene || this.warping) return;
    this.tweens.killAll();
    this.root.removeAll(true);
    this.tiles = {};
    this.toast = null;
    this.spots = {};

    const scale = this.root.scaleX;
    const insets = safeAreaInsets(this.scale);
    const top = insets.top / scale;
    const banner = adsEnabled ? (ADS.bannerRoomPx * this.scale.displayScale.y) / scale : 0;
    const bottom = this.columnHeight - insets.bottom / scale - banner;
    const tall = bottom + banner - top >= HOME.tallFrom;
    const middle = LOGICAL_WIDTH / 2;
    const found = hasAtlas(this.selected);
    // The limited mode has one climb, so no padlocked ones and no label about unlocking them.
    const settled = found || isLimited();

    const topY = top + HOME.margin + HOME.top.size / 2;
    this.buildTopRow(topY);

    // From the bottom up: help, PLAY, the unlock label, the climbs, the world's name.
    const gap = tall ? HOME.gap.tall : HOME.gap.short;
    // Where the pet would be squeezed (a new player's screen has one more row), PLAY, the climbs
    // and the room between them take the short sizes; the room above the banner stays.
    const size = tall ? HOME.who.tall : HOME.who.short;
    const petFrom = topY + HOME.top.size / 2 + (this.profile ? HOME.who.gap + size : 0);
    const under = (onlineEnabled() ? HELP.button.height + HELP.button.gap * 2 : 0) + gap;
    const u = HOME.unlock;
    // Between the climbs and PLAY: the unlock label with its own room, or just the gap.
    const unlockRow = u.gap + u.height + u.below;
    const used = under + (tall ? HOME.play.tall + HOME.tiles.tall : HOME.play.short + HOME.tiles.short) + (settled ? gap : unlockRow) + HOME.worldChip.gap + HOME.worldChip.height;
    const snug = bottom - used - petFrom < HOME.pet.comfort;
    const playHeight = tall && !snug ? HOME.play.tall : HOME.play.short;
    // Help with the atlas (owner, 2026-12-11): under PLAY, only while ATLAS is what PLAY starts.
    // Its room is kept on the other climbs, so PLAY doesn't jump when the climb changes.
    // The wider gap goes under it, away from the banner; the narrow one between it and PLAY.
    let playBottom = bottom - gap;
    if (onlineEnabled()) {
      const below = bottom - gap + HELP.button.gap;
      const helpTop = this.mode() === 'atlas' ? this.buildHelp(middle, below) : below - HELP.button.gap - HELP.button.height;
      playBottom = helpTop - HELP.button.gap * 2;
    }
    const playY = playBottom - playHeight / 2;
    this.buildPlay(middle, playY, playHeight);
    const tileHeight = tall && !snug ? HOME.tiles.tall : HOME.tiles.short;
    const playTop = playY - playHeight / 2;
    const tilesY = playTop - (settled ? (snug ? HOME.gap.short : gap) : unlockRow) - tileHeight / 2;
    this.buildTiles(tilesY, tileHeight);
    if (!settled) {
      // A label under ENDLESS and CHALLENGE, the two it is about.
      const label = this.pill(u.text, u.fontSize, u.height, u.padding, INK);
      const underLocked = middle + (HOME.tiles.width + HOME.tiles.gap) / 2;
      label.container.setPosition(Math.min(LOGICAL_WIDTH - HOME.margin - label.width / 2, underLocked), playTop - u.below - u.height / 2);
      this.root.add(label.container);
    }
    const above = tilesY - tileHeight / 2;
    const chip = HOME.worldChip;
    const chipY = above - chip.gap - chip.height / 2;
    // The limited mode has the first world only: its name, with nothing to open.
    const name = this.pill(isLimited() ? this.world().name : `${this.world().name} ▾`, chip.fontSize, chip.height, chip.padding, '#3f7a5a');
    name.container.setPosition(middle, chipY);
    if (allows('otherWorlds')) this.press(name.container, name.width, chip.height, () => this.openWorlds());
    this.root.add(name.container);

    // The player, then the pet in the room that is left.
    let petTop = topY + HOME.top.size / 2;
    const rowY = petTop + HOME.who.gap + size / 2;
    if (this.profile) {
      const y = rowY;
      const nameRoom = LOGICAL_WIDTH - HOME.margin * 2 - size - HOME.who.nameGap;
      this.profile.draw(this.root, HOME.margin, y, size, nameRoom, () => this.openProfile(), () => this.say(HOME.holdHint));
      petTop = y + size / 2;
    }
    this.buildPet(petTop, chipY - chip.height / 2, size);

    const t = HOME.tiles;
    this.spots.treats = { x: HOME.margin + HOME.top.chipWidth / 2, y: topY, w: HOME.top.chipWidth, h: HOME.top.chipHeight };
    this.spots.menu = { x: LOGICAL_WIDTH - HOME.margin - HOME.top.size / 2, y: topY, w: HOME.top.size, h: HOME.top.size };
    const climbs = isLimited() ? 1 : 3;
    this.spots.tiles = { x: middle, y: tilesY, w: t.width * climbs + t.gap * (climbs - 1), h: tileHeight };
    this.spots.play = { x: middle, y: playY, w: HOME.play.width, h: playHeight };
    if (this.guideStep !== null) this.showGuide();
  }

  // A cream pill with a green edge, around its words.
  private pill(words: string, fontSize: number, height: number, padding: number, color: string): { container: Phaser.GameObjects.Container; width: number } {
    const text = this.add.text(0, 0, words, { fontFamily: OPENING.text.fontFamily, fontStyle: 'bold', fontSize: `${fontSize}px`, color }).setOrigin(0.5);
    const width = text.width + padding * 2;
    const g = this.add.graphics();
    g.fillStyle(CREAM, 0.97).fillRoundedRect(-width / 2, -height / 2, width, height, height / 2);
    g.lineStyle(5, EDGE, 1).strokeRoundedRect(-width / 2, -height / 2, width, height, height / 2);
    return { container: this.add.container(0, 0, [g, text]), width };
  }

  private label(words: string, size: number, color = '#fff6e6'): Phaser.GameObjects.Text {
    return this.add
      .text(0, 0, words, { fontFamily: OPENING.text.fontFamily, fontStyle: 'bold', fontSize: `${size}px`, color, stroke: '#10261b', strokeThickness: Math.round(size * 0.2) })
      .setOrigin(0.5);
  }

  private press(target: Phaser.GameObjects.Container, width: number, height: number, onPress: () => void): void {
    target.setSize(width, height).setInteractive({ useHandCursor: true });
    target.on(Phaser.Input.Events.POINTER_DOWN, () => {
      if (this.ready && !this.onlinePanel) onPress();
    });
  }

  private circle(radius: number, edge = EDGE): Phaser.GameObjects.Graphics {
    const g = this.add.graphics();
    g.fillStyle(CREAM, 0.97).fillCircle(0, 0, radius);
    g.lineStyle(7, edge, 1).strokeCircle(0, 0, radius - 3.5);
    return g;
  }

  // A small coloured tag with white words, on a button's lower edge.
  private tag(words: string, y: number): Phaser.GameObjects.GameObject[] {
    const text = this.add.text(0, y, words, { fontFamily: OPENING.text.fontFamily, fontStyle: 'bold', fontSize: '26px', color: '#ffffff' }).setOrigin(0.5);
    const w = text.width + 22;
    const g = this.add.graphics();
    g.fillStyle(0xe8684a, 1).fillRoundedRect(-w / 2, y - 19, w, 38, 19);
    g.lineStyle(4, 0xffffff, 1).strokeRoundedRect(-w / 2, y - 19, w, 38, 19);
    return [g, text];
  }

  private buildTopRow(y: number): void {
    const t = HOME.top;
    this.buildBalance(HOME.margin + t.chipWidth / 2, y);

    // Right to left: the menu, the gift when its video is ready, the share while it pays.
    let x = LOGICAL_WIDTH - HOME.margin - t.size / 2;
    const r = t.size / 2;
    const bars = this.add.graphics().fillStyle(EDGE, 1);
    for (const at of [-26, -5, 16]) bars.fillRoundedRect(-30, at, 60, 10, 5);
    const menu = this.add.container(x, y, [this.circle(r), bars]);
    this.press(menu, t.size, t.size, () => this.openMenu());
    this.root.add(menu);
    x -= t.size + t.gap;

    if (this.giftReady || this.giftGot) {
      const g = this.add.graphics();
      g.fillStyle(0xe8684a, 1).fillRoundedRect(-30, -30, 60, 42, 6).fillStyle(0xc94f35, 1).fillRoundedRect(-34, -36, 68, 14, 5);
      g.fillStyle(GOLD, 1).fillRect(-6, -36, 12, 48).fillCircle(-10, -42, 8).fillCircle(10, -42, 8);
      const words = this.giftGot ? HOME.gift.got.replace('{n}', String(this.giftGot)) : HOME.gift.reward.replace('{n}', String(ADS.dailyGift.treats));
      const caption = this.add.text(0, 34, words, { fontFamily: OPENING.text.fontFamily, fontStyle: 'bold', fontSize: '24px', color: INK }).setOrigin(0.5);
      const gift = this.add.container(x, y, [this.circle(r), g, caption]);
      this.press(gift, t.size, t.size, () => void this.takeGift());
      this.root.add(gift);
      x -= t.size + t.gap;
    }

    if (shareEnabled && allows('treatReward') && shareRewardDue(new Date())) {
      const icon = this.add.graphics();
      icon.lineStyle(8, EDGE, 1).lineBetween(-20, -6, 18, -28).lineBetween(-20, -6, 18, 16);
      icon.fillStyle(EDGE, 1).fillCircle(-20, -6, 14).fillCircle(18, -28, 14).fillCircle(18, 16, 14);
      const lock = hourglass(this, r - 18, -r + 16, 0.34);
      const inner = this.add.container(0, 0, [this.circle(r, 0xe8684a), icon, lock, ...this.tag(HOME.share.reward.replace('{n}', String(TREATS.shareReward)), r - 6)]);
      this.tweens.add({ targets: inner, scale: 1 + HOME.share.pulseScale, duration: HOME.share.pulseMs, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      const share = this.add.container(x, y, [inner]);
      holdToOpen(this, share, r, () => void this.takeShareReward(), () => this.say(HOME.holdHint));
      this.root.add(share);
    }
  }

  // The Rate star (owner, 2026-12-11): held to open, as it leaves the game for the Play Store.
  private buildRate(y: number, size: number): void {
    const r = size / 2;
    const star = this.add.star(0, -8, 5, r * 0.26, r * 0.56, 0xe0a92e);
    const words = this.add.text(0, r * 0.52, HOME.rate.label, { fontFamily: OPENING.text.fontFamily, fontStyle: 'bold', fontSize: '22px', color: INK }).setOrigin(0.5);
    const lock = hourglass(this, r - 16, -r + 14, 0.3);
    const inner = this.add.container(0, 0, [this.circle(r, GOLD), star, words, lock]);
    this.tweens.add({ targets: inner, angle: { from: -5, to: 5 }, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    const rate = this.add.container(LOGICAL_WIDTH - HOME.margin - r, y, [inner]);
    const open = () => {
      if (!this.ready || this.onlinePanel) return;
      noteRateOpened();
      this.rateStar = false;
      window.open(RATING.storeUrl, '_blank', 'noopener');
      this.build();
    };
    holdToOpen(this, rate, r, open, () => this.say(HOME.holdHint), true);
    this.root.add(rate);
  }

  // The treat balance (owner, 2026-12-11), with the count of gifts waiting.
  private buildBalance(x: number, y: number): void {
    const { chipWidth: w, chipHeight: h } = HOME.top;
    const g = this.add.graphics();
    g.fillStyle(CREAM, 0.97).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    g.lineStyle(7, EDGE, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    this.balanceText = this.add.text(36, 0, String(treatBalance()), { fontFamily: OPENING.text.fontFamily, fontStyle: 'bold', fontSize: '56px', color: INK }).setOrigin(0.5);
    this.fitBalance();
    const parts: Phaser.GameObjects.GameObject[] = [g, this.balanceText];
    if (this.textures.exists(TREAT_KEY)) {
      const treat = this.add.image(-w / 2 + 56, 0, TREAT_KEY);
      treat.setScale(78 / treat.width);
      parts.push(treat);
    }
    const dot = TREATS.badge;
    const circle = this.add.graphics();
    circle.fillStyle(dot.color, 1).fillCircle(0, 0, dot.radius);
    circle.lineStyle(3, 0xffffff, 1).strokeCircle(0, 0, dot.radius);
    this.badgeText = this.add.text(0, 0, '', { fontFamily: OPENING.text.fontFamily, fontStyle: 'bold', fontSize: `${dot.fontSize}px`, color: '#ffffff' }).setOrigin(0.5);
    this.badge = this.add.container(-w / 2 + 94, -h / 2 + 8, [circle, this.badgeText]).setVisible(false);
    const chip = this.add.container(x, y, [...parts, this.badge]);
    // The treats panel is the server's (gifts, sending), so the limited mode only shows the balance.
    if (allows('server')) this.press(chip, w, h, () => this.openTreats());
    this.root.add(chip);
    this.update();
  }

  private fitBalance(): void {
    const half = HOME.top.chipWidth / 2;
    fitCount(this.balanceText, 36, -half + 102, half - 16);
  }

  // The chosen pet, large, with a button holding the next pet's picture. Both go to pet selection.
  private buildPet(top: number, bottom: number, size: number): void {
    const room = bottom - top - 16;
    const height = Phaser.Math.Clamp(room, HOME.pet.min, HOME.pet.max);
    const centre = (top + bottom) / 2;
    // The switch button never rides up into the player's picture.
    const swapY = Math.max(centre, top + 8 + size / 2);
    const pet = getSelectedPet();
    const { sprite, cellHeight } = this.petSprite(pet);
    const scale = height / cellHeight;
    sprite.setScale(sprite.scaleX * scale).setPosition(LOGICAL_WIDTH / 2, centre + height / 2 - (1 - sprite.originY) * height);
    const area = this.add.container(LOGICAL_WIDTH / 2, centre);
    this.press(area, height, height, () => this.changePet());
    this.root.add([sprite, area]);
    this.pet = sprite;
    this.spots.pet = { x: LOGICAL_WIDTH / 2, y: centre, w: height, h: height };
    // Right of the pet, level with the switch button across from it and the same size.
    if (this.rateStar) this.buildRate(swapY, size);

    const pets = petIds();
    if (pets.length < 2) return;
    const next = pets[(pets.indexOf(pet) + 1) % pets.length];
    const r = size / 2;
    const picture = this.petSprite(next).sprite;
    picture.anims.pause();
    const fit = (size * 0.82) / Math.max(picture.width, picture.height);
    picture.setOrigin(0.5).setScale(fit).setPosition(0, 0);
    const arrows = this.add.graphics().fillStyle(EDGE, 1).fillCircle(r - 12, r - 12, 24);
    arrows.lineStyle(4, 0xffffff, 1).lineBetween(r - 24, r - 18, r, r - 18).lineBetween(r, r - 18, r - 8, r - 26).lineBetween(r - 24, r - 6, r, r - 6).lineBetween(r - 24, r - 6, r - 16, r + 2);
    this.spots.swap = { x: HOME.margin + r, y: swapY, w: size, h: size };
    const swap = this.add.container(HOME.margin + r, swapY, [this.circle(r), picture, arrows]);
    this.press(swap, size, size, () => this.changePet());
    this.root.add(swap);
  }

  // The pet's selection loop (its idle without one), at the size it has in a run.
  private petSprite(pet: PetId): { sprite: Phaser.GameObjects.Sprite; cellHeight: number } {
    const main = getPetVisual(this, pet);
    const select = main.extra && this.anims.exists(petAnimKey(pet, 'select'));
    const visual = select ? main.extra! : main;
    const sprite = this.add.sprite(0, 0, visual.textureKey).setOrigin(visual.originX, visual.originY).setScale(visual.spriteScale);
    sprite.play(petAnimKey(pet, select ? 'select' : 'idle'));
    return { sprite, cellHeight: sprite.height * visual.spriteScale };
  }

  private buildPlay(x: number, y: number, height: number): void {
    const p = HOME.play;
    const g = this.add.graphics();
    const radius = height * 0.36;
    g.fillStyle(0x46a566, 1).fillRoundedRect(-p.width / 2, -height / 2, p.width, height, radius);
    g.lineStyle(11, CREAM, 1).strokeRoundedRect(-p.width / 2, -height / 2, p.width, height, radius);
    const challenge = this.mode() === 'custom';
    const words = this.label(challenge ? HOME.copy.go : HOME.copy.play, p.fontSize, '#ffffff').setPosition(36, 0);
    const half = p.fontSize * 0.42;
    const left = 36 - words.width / 2 - 28 - half * 1.6;
    // A play triangle; two forward chevrons for the challenge list.
    const triangle = this.add.graphics().fillStyle(0xffffff, 1);
    if (challenge) for (const at of [left - 12, left + half]) triangle.fillTriangle(at, -half, at, half, at + half * 1.2, 0);
    else triangle.fillTriangle(left, -half, left, half, left + half * 1.6, 0);
    // The pulse is on the inner container, so the press area stays put.
    const inner = this.add.container(0, 0, [g, triangle, words]);
    this.tweens.add({ targets: inner, scale: 1 + p.pulseScale, duration: p.pulseMs, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    const play = this.add.container(x, y, [inner]);
    this.press(play, p.width, height, () => this.play());
    this.root.add(play);
  }

  // ASK FOR HELP until the atlas is found, ASSIST OTHERS after. Returns the new top of the stack.
  private buildHelp(x: number, above: number): number {
    const b = HELP.button;
    const copy = HELP.copy;
    const request = this.myRequest;
    const found = hasAtlas(this.selected);
    const fails = atlasFails(this.selected);
    const ready = fails >= HELP.failsNeeded;
    let title = found ? copy.assist : copy.ask;
    let note = found ? copy.assistNote(HELP.cost, HELP.perDay) : ready ? copy.ready(HELP.cost) : copy.locked(fails, HELP.failsNeeded);
    let color = found || ready ? 0xe9892b : 0x7d8a82;
    if (!found && request) {
      const helping = request.status === 'assisting';
      title = helping ? copy.helping(request.helperName ?? copy.someone) : copy.waiting;
      note = helping ? copy.helpingNote : this.myRequest?.code ? copy.waitingPrivate(this.myRequest.code) : copy.waitingNote;
      color = helping ? 0x46a566 : 0x2f7fd0;
    }
    const g = this.add.graphics().fillStyle(color, 1).fillRoundedRect(-b.width / 2, -b.height / 2, b.width, b.height, 28);
    g.lineStyle(7, CREAM, 1).strokeRoundedRect(-b.width / 2, -b.height / 2, b.width, b.height, 28);
    const head = this.label(title, b.titleSize, '#ffffff').setPosition(0, -17);
    const sub = this.label(note, b.noteSize, '#fff6e6').setPosition(0, 23);
    for (const text of [head, sub]) text.setScale(Math.min(1, (b.width - 30) / text.width));
    const y = above - b.gap - b.height / 2;
    const button = this.add.container(x, y, [g, head, sub]);
    this.press(button, b.width, b.height, () => this.pressHelp(found, ready, note));
    this.root.add(button);
    return y - b.height / 2;
  }

  private pressHelp(found: boolean, ready: boolean, note: string, key: string | null = null): void {
    if (!this.ready || this.onlinePanel) return;
    if (found) {
      const climb = (seekerId: string, name: string) => this.climbFor(seekerId, name);
      return this.showHelpPanel((closed) => assistPanel(this.selected, this.world().name, climb, closed, key));
    }
    if (this.myRequest?.status === 'assisting') return this.say(note);
    if (this.myRequest) return this.showHelpPanel((closed) => cancelHelpPanel(this.selected, this.world().name, this.myRequest?.code ?? null, closed));
    if (!ready) return this.say(note);
    this.showHelpPanel((closed) => askHelpPanel(this.selected, this.world().name, closed));
  }

  private showHelpPanel(open: (closed: () => void) => OnlinePanel): void {
    hideBanner();
    this.onlinePanel = open(() => {
      this.onlinePanel = null;
      if (!this.scene.isActive()) return;
      this.build();
      showBanner();
      // The panel may have made or closed a request: ask until the server answers.
      this.helpKnown = false;
      this.checkMyHelp();
    });
  }

  private notice(title: string, words: string): void {
    if (this.onlinePanel) return this.say(words);
    this.showHelpPanel((closed) => helpNotice(title, words, closed));
  }

  private helped(title: string, words: string, request: HelpRequestModel): void {
    if (this.onlinePanel) return this.say(words);
    this.showHelpPanel((closed) => helperCard(title, words, request, closed));
  }

  private climbFor(seekerId: string, name: string): void {
    this.onlinePanel?.close();
    this.ready = false;
    setHelpClaim({ seekerId, name, done: false });
    setSelectedWorld(this.selected);
    this.warp(() => this.scene.start(OPENING.worldSelect.destination, { mode: 'atlas', warp: true, help: { seekerId, name } }));
  }

  // Back on the home screen: a reached top not yet sent is sent; a climb given up goes back on
  // the list. Then the player's own request.
  private settleHelp(): void {
    if (!onlineEnabled()) return;
    const claim = helpClaim();
    if (claim) {
      void (claim.done ? completeHelp(claim.seekerId) : releaseHelp(claim.seekerId)).then((result) => {
        if (result.ok || result.failure.kind !== 'temporary') setHelpClaim(null);
      });
    }
    this.checkMyHelp();
  }

  // The player's own request: taken, done or run out, each told once.
  private checkMyHelp(): void {
    if (!onlineEnabled() || this.onlinePanel || this.warping) return;
    void myHelp().then((result) => {
      if (!result.ok || !this.scene.isActive() || this.warping) return;
      this.helpKnown = true;
      const request = result.value?.request ?? null;
      const copy = HELP.copy;
      const name = request?.helperName ?? copy.someone;
      if (request?.status === 'done') {
        markAtlasFound(request.worldId ?? '');
        setToldHelper(null);
        this.myRequest = null;
        void closeMyHelp();
        this.build();
        return this.helped(copy.doneTitle, copy.doneWords(name), request);
      }
      if (request?.status === 'expired') {
        setToldHelper(null);
        this.myRequest = null;
        this.build();
        return this.notice(copy.expiredTitle, copy.expiredWords(result.value?.cost ?? HELP.cost));
      }
      const changed = request?.status !== this.myRequest?.status || request?.helperName !== this.myRequest?.helperName;
      this.myRequest = request;
      if (changed) this.build();
      if (request?.status === 'assisting' && toldHelper() !== name) {
        setToldHelper(name);
        this.helped(copy.takenTitle, copy.takenWords(name), request);
      }
    });
  }

  // A stage background cropped to the tile's rounded shape and darkened towards its bottom for
  // the words, baked once into a texture.
  private tileBackdrop(path: string, height: number, grey: boolean): Phaser.GameObjects.Image {
    const w = HOME.tiles.width;
    const key = `home-tile:${path}:${height}`;
    if (!this.textures.exists(key)) {
      const canvas = this.textures.createCanvas(key, w, height)!;
      const context = canvas.getContext();
      const source = this.textures.get(textureKey(path)).getSourceImage() as HTMLImageElement;
      context.beginPath();
      context.roundRect(0, 0, w, height, HOME.tiles.radius);
      context.clip();
      const cropW = Math.min(source.width, (source.height * w) / height);
      const cropH = (cropW * height) / w;
      context.drawImage(source, (source.width - cropW) / 2, (source.height - cropH) / 2, cropW, cropH, 0, 0, w, height);
      const shade = context.createLinearGradient(0, height - 96, 0, height);
      shade.addColorStop(0, 'rgba(16, 38, 27, 0)');
      shade.addColorStop(1, 'rgba(16, 38, 27, 0.45)');
      context.fillStyle = shade;
      context.fillRect(0, height - 96, w, 96);
      canvas.refresh();
    }
    const art = this.add.image(0, 0, key);
    return grey ? art.setTint(0x7d847f) : art;
  }

  private buildTiles(y: number, height: number): void {
    const t = HOME.tiles;
    const world = this.world();
    const found = hasAtlas(world.id);
    const online = onlineEnabled();
    const labelY = height / 2 - 62;
    const bestY = height / 2 - 28;
    const signY = -height / 2 + height * 0.3;

    // ATLAS: the book over the first stage, bobbing; closed until found, then open, with the
    // fastest time.
    const atlas: Phaser.GameObjects.GameObject[] = [this.tileBackdrop(world.tiers[0].background, height, false)];
    const art = prepareAtlasArt(this, world);
    if (art && world.atlas) {
      const open = world.atlas.open;
      const pose = found ? (open[open.length - 1] ?? world.atlas.display) : world.atlas.display;
      const bookHeight = Math.min(t.bookHeight, height * 0.42);
      const book = this.add.image(0, signY, art.key, art.frames[pose - 1] ?? art.frames[0]).setScale(bookHeight / art.height);
      this.tweens.add({ targets: book, y: signY - t.bobPx, duration: t.bobMs / 2, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      atlas.push(book);
    }
    const time = found ? atlasBestTime(world.id) : null;
    atlas.push(this.label(HOME.copy.atlas, t.labelSize).setPosition(0, labelY));
    if (time) atlas.push(this.label(HOME.copy.best.replace('{best}', formatRunTime(time)), t.bestSize, '#ffe28a').setPosition(0, bestY));

    const limited = isLimited();
    const parts: Partial<Record<ClimbMode, Phaser.GameObjects.GameObject[]>> = { atlas };
    // The limited play mode has the ATLAS tile alone (owner, 2026-12-12): nothing else is drawn.
    if (!limited) {
      // ENDLESS: the last stage's sky with sparkles rising, and the best floor.
      const endless: Phaser.GameObjects.GameObject[] = [this.tileBackdrop(world.tiers[world.tiers.length - 1].background, height, !found)];
      if (found) {
        for (let i = 0; i < t.sparkles; i++) {
          const dot = this.add.graphics().fillStyle(0xfff6c9, 0.9).fillCircle(0, 0, 4 + (i % 3) * 2);
          dot.setPosition(-t.width / 2 + 24 + ((i * 71) % (t.width - 48)), height / 2 - 80);
          this.tweens.add({ targets: dot, y: -height / 2 + 14, alpha: { from: 1, to: 0 }, duration: t.sparkleMs, delay: (i * t.sparkleMs) / t.sparkles, repeat: -1, ease: 'Sine.Out' });
          endless.push(dot);
        }
        endless.push(this.infinity(0, signY));
      } else endless.push(this.padlock(0, signY - 8, 0.62));
      const floor = found ? this.best[world.id] : 0;
      endless.push(this.label(HOME.copy.endless, t.labelSize, found ? '#fff6e6' : '#d6dcd8').setPosition(0, labelY));
      if (floor) endless.push(this.label(HOME.copy.best.replace('{best}', String(floor)), t.bestSize, '#ffe28a').setPosition(0, bestY));

      // CHALLENGE (the custom climbs): a middle stage with a gold plus; locked until the atlas is
      // found, grey while offline.
      const open = found && online;
      const custom: Phaser.GameObjects.GameObject[] = [this.tileBackdrop(world.tiers[Math.min(1, world.tiers.length - 1)].background, height, !open)];
      custom.push(found ? this.plusBadge(0, signY, open) : this.padlock(0, signY - 8, 0.62));
      custom.push(this.label(HOME.copy.custom, t.labelSize - 4, open ? '#fff6e6' : '#d6dcd8').setPosition(0, labelY));
      parts.endless = endless;
      parts.custom = custom;
    }

    const chosen = this.mode();
    const shown = MODES.filter((mode) => parts[mode]);
    shown.forEach((mode, i) => {
      const frame = this.add.graphics();
      if (mode === chosen) {
        for (let ring = 3; ring >= 1; ring--) frame.lineStyle(8, GOLD, 0.3).strokeRoundedRect(-t.width / 2 - ring * 5, -height / 2 - ring * 5, t.width + ring * 10, height + ring * 10, t.radius + ring * 5);
      }
      frame.lineStyle(mode === chosen ? 12 : 7, mode === chosen ? GOLD : CREAM, 1).strokeRoundedRect(-t.width / 2, -height / 2, t.width, height, t.radius);
      const tile = this.add.container(LOGICAL_WIDTH / 2 + (i - (shown.length - 1) / 2) * (t.width + t.gap), y, [...parts[mode]!, frame]);
      this.press(tile, t.width, height, () => this.pick(mode));
      this.tiles[mode] = tile;
      this.root.add(tile);
    });
  }

  // The infinity sign drawn in code, so it centres exactly (a font's glyph sits low).
  private infinity(x: number, y: number): Phaser.GameObjects.Graphics {
    const points = Array.from({ length: 65 }, (_, i) => {
      const t = (i / 64) * Math.PI * 2;
      const d = 1 + Math.sin(t) ** 2;
      return new Phaser.Math.Vector2((52 * Math.cos(t)) / d, (76 * Math.sin(t) * Math.cos(t)) / d);
    });
    const g = this.add.graphics();
    g.lineStyle(24, 0x10261b, 1).strokePoints(points, true);
    g.lineStyle(12, CREAM, 1).strokePoints(points, true);
    return g.setPosition(x, y);
  }

  // A gold plus in a ring, drawn in code (no art for it).
  private plusBadge(x: number, y: number, open: boolean): Phaser.GameObjects.Graphics {
    const g = this.add.graphics();
    g.fillStyle(open ? 0xf6c945 : 0xb9c0bb, 1).fillCircle(0, 0, 38);
    g.lineStyle(7, CREAM, 1).strokeCircle(0, 0, 38);
    g.fillStyle(CREAM, 1).fillRoundedRect(-6, -23, 12, 46, 5).fillRoundedRect(-23, -6, 46, 12, 5);
    return g.setPosition(x, y);
  }

  // A padlock drawn in code (no art for it).
  private padlock(x: number, y: number, scale: number, color = 0xe9ece6): Phaser.GameObjects.Graphics {
    const g = this.add.graphics();
    g.lineStyle(14, color, 1).beginPath().arc(0, -18, 30, Math.PI, 0).strokePath();
    g.lineBetween(-30, -18, -30, 4).lineBetween(30, -18, 30, 4);
    g.fillStyle(color, 1).fillRoundedRect(-46, 0, 92, 72, 14);
    g.fillStyle(0x55615a, 1).fillCircle(0, 28, 10).fillRect(-4, 30, 8, 22);
    return g.setPosition(x, y).setScale(scale);
  }

  // A short message over the screen.
  private say(words: string): void {
    if (!this.root?.scene) return;
    this.toast?.destroy();
    const text = this.add.text(0, 0, words, { fontFamily: OPENING.text.fontFamily, fontStyle: 'bold', fontSize: `${HOME.toast.fontSize}px`, color: '#fff6e6' }).setOrigin(0.5);
    const w = text.width + 48;
    const g = this.add.graphics().fillStyle(0x3f2a1a, 0.95).fillRoundedRect(-w / 2, -34, w, 68, 22);
    const toast = this.add.container(LOGICAL_WIDTH / 2, this.columnHeight * 0.52, [g, text]);
    this.root.add(toast);
    this.toast = toast;
    this.time.delayedCall(HOME.toast.ms, () => {
      if (this.toast !== toast) return;
      toast.destroy();
      this.toast = null;
    });
  }

  // The balance can change while the screen is up (the gift, the server wallet's answer).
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

  // ---- What the buttons do ----

  // A climb tile only chooses what PLAY starts.
  private pick(mode: ClimbMode): void {
    const found = hasAtlas(this.selected);
    const open = mode === 'atlas' || (found && (mode === 'endless' || onlineEnabled()));
    if (!open) {
      const tile = this.tiles[mode]!;
      const x = tile.x;
      this.tweens.add({ targets: tile, x: { from: x - 10, to: x + 10 }, duration: 50, yoyo: true, repeat: 3, onComplete: () => tile.setX(x) });
      this.say(found ? HOME.copy.offline : HOME.unlock.text);
      return;
    }
    saveClimbMode(mode);
    this.build();
  }

  private play(): void {
    if (!this.ready) return;
    const mode = this.mode();
    if (mode === 'custom' ? !onlineEnabled() || !hasAtlas(this.selected) : mode === 'endless' && !hasAtlas(this.selected)) return;
    this.ready = false;
    // CHALLENGE only opens its list; the warp plays on entering one (owner, 2026-12-11).
    if (mode === 'custom') return this.openCustom();
    this.warp(() => this.start(mode));
  }

  private warp(then: () => void): void {
    this.warping = true;
    this.toast = null;
    playWarp(this, this.root, this.pet, this.columnHeight, then);
  }

  // ---- The wisp's tour ----

  private startGuide(): void {
    if (this.guideStep !== null || this.warping || guideSeen() || isLimited()) return;
    this.guideStep = 0;
    this.wispAt = { x: -60, y: this.columnHeight * 0.4 };
    this.build();
  }

  // Drawn over the screen, and again whenever the screen is redrawn.
  private showGuide(): void {
    const { steps } = HOME.guide;
    const step = steps[this.guideStep!];
    const box = this.spots[step.spot];
    if (!box) return this.endGuide();
    const from = this.wispAt;
    this.wispAt = drawGuide(this, this.root, {
      box,
      text: step.text,
      from,
      columnHeight: this.columnHeight,
      skipY: this.spots.play!.y + this.spots.play!.h / 2 + 46,
      onSkip: () => this.endGuide(),
      onTap: (x, y) => {
        if (!this.ready || this.guideStep === null) return;
        if (this.guideStep < steps.length - 1) {
          this.guideStep++;
          this.build();
          return;
        }
        // The last step: a tap on PLAY plays.
        const onPlay = Math.abs(x - box.x) <= box.w / 2 && Math.abs(y - box.y) <= box.h / 2;
        this.endGuide();
        if (onPlay) this.play();
      },
    });
  }

  private endGuide(): void {
    setGuideSeen(true);
    this.guideStep = null;
    // After the tap that ended it has been handled.
    this.time.delayedCall(0, () => this.build());
  }

  private start(mode: ClimbType): void {
    // Saving here too means a first-time player who keeps the start world is remembered.
    setSelectedWorld(this.selected);
    this.scene.start(OPENING.worldSelect.destination, { mode, warp: true });
  }

  // The selected world's custom climbs (owner, 2026-11-13): their own screen.
  private openCustom(): void {
    setSelectedWorld(this.selected);
    this.scene.start(SCENE_KEYS.customClimbs);
  }

  private changePet(): void {
    if (!this.ready || this.onlinePanel) return;
    this.ready = false;
    this.scene.start(SCENE_KEYS.petSelect);
  }

  private openWorlds(): void {
    if (!this.ready || this.onlinePanel) return;
    hideBanner();
    this.onlinePanel = new WorldPanel(
      worldsWithAccess(),
      this.selected,
      this.best,
      (id) => {
        this.selected = id;
        setSelectedWorld(id);
      },
      () => {
        this.onlinePanel = null;
        if (!this.scene.isActive()) return;
        this.layout();
        showBanner();
      },
    );
  }

  private openTreats(sendTo: string | null = null): void {
    if (!this.ready || this.onlinePanel) return;
    hideBanner();
    this.onlinePanel = new TreatPanel(() => {
      this.onlinePanel = null;
      if (!this.scene.isActive()) return;
      // The panel's own sharing can take today's reward.
      this.build();
      showBanner();
    }, sendTo, this.textures.exists(TREAT_KEY) ? this.textures.getBase64(TREAT_KEY) : null);
  }

  // A treat link opened the app: straight to sending, once this screen is free.
  private openTreatLink(): void {
    // A link waits (untouched) while the limited mode holds: all of its uses call the server.
    if (!this.ready || this.onlinePanel || !allows('server')) return;
    const code = takeTreatCode();
    if (code) return this.openTreats(code);
    const helpLink = takeHelpLink();
    if (helpLink) return this.openHelpLink(helpLink.world, helpLink.code);
    void this.openClimbLink();
  }

  // A shared request for help: that world's list, for a player who has reached its top.
  private openHelpLink(world: string, code: string | null): void {
    if (!worldsWithAccess().some((a) => a.world.id === world)) return;
    this.selected = world;
    setSelectedWorld(world);
    if (!hasAtlas(world)) {
      this.build();
      return this.notice(HELP.copy.listTitle, HELP.copy.linkNotFound);
    }
    saveClimbMode('atlas');
    this.build();
    this.pressHelp(true, false, '', code);
  }

  // A climb's link or QR: its world's challenge screen, on its page. A private one is entered with
  // the pass in the link (free, as FIND does it).
  private async openClimbLink(): Promise<void> {
    const link = takeClimbLink();
    if (!link) return;
    this.say(CUSTOM_CLIMBS.copy.linkLoading);
    let result = link.pass ? await enterClimb(link.climbId, link.pass) : await getClimb(link.climbId);
    // The maker's own link: no entering needed.
    if (link.pass && !result.ok) {
      const own = await getClimb(link.climbId);
      if (own.ok) result = own;
    }
    if (!this.scene.isActive()) return;
    if (!result.ok || !result.value?.baseWorldId) return this.say(result.ok ? CUSTOM_CLIMBS.copy.errors.CLIMB_NOT_FOUND : failureWords(result.failure));
    const world = result.value.baseWorldId;
    if (!worldsWithAccess().some((w) => w.world.id === world)) return this.say(CUSTOM_CLIMBS.copy.linkLocked);
    setSelectedWorld(world);
    this.scene.start(SCENE_KEYS.customClimbs, { climbId: link.climbId, name: result.value.name ?? undefined, open: true });
  }

  // The reward for sharing the game, once a day (owner, 2026-12-11).
  private async takeShareReward(): Promise<void> {
    if (!this.ready || this.onlinePanel || this.shareBusy) return;
    this.shareBusy = true;
    const earned = await shareGame(this.best[this.selected] ?? null);
    this.shareBusy = false;
    if (!earned || !this.scene.isActive()) return;
    this.build();
    this.say(HOME.share.got.replace('{n}', String(earned)));
  }

  // The daily treat gift: shown once its video has loaded.
  private async takeGift(): Promise<void> {
    if (this.giftBusy || this.giftGot) return;
    this.giftBusy = true;
    const given = await showDailyGift(this.game);
    this.giftBusy = false;
    if (!this.scene.isActive()) return;
    this.giftReady = !given && dailyGiftReady(() => {
      this.giftReady = true;
      this.build();
    });
    this.giftGot = given;
    this.build();
    if (given) {
      this.time.delayedCall(HOME.gift.gotMs, () => {
        this.giftGot = 0;
        this.build();
      });
    }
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
        if (!this.scene.isActive()) return;
        // The menu's Share button can take today's reward too.
        this.build();
        showBanner();
        // "Show tips again" brings the wisp back.
        this.startGuide();
      },
      onProfile: () => this.openProfile(),
      onBoards: () => this.openBoards(),
      onAdChoices: () => void this.openAdChoices(),
    });
  }

  // Google's privacy options form (owner, 2026-12-12). The mode follows the answer: the screen is
  // drawn again for the full or the limited game.
  private async openAdChoices(): Promise<void> {
    if (!this.ready || this.onlinePanel) return;
    hideBanner();
    const { changed } = await openPrivacyOptions();
    if (!this.scene.isActive()) return;
    if (changed) return void this.scene.restart();
    showBanner();
  }

  private openProfile(): void {
    if (!this.ready || this.onlinePanel) return;
    this.onlinePanel = new ProfilePanel({
      onPictureChanged: () => this.profile?.refresh(),
      onPictureChosen: (ref) => void this.profile?.showPictureOf(ref),
      onTyping: (typing) => {
        if (!this.scene.isActive()) return;
        if (typing) hideBanner();
        else showBanner();
      },
      onClosed: () => {
        this.onlinePanel = null;
        this.profile?.refresh();
        if (this.scene.isActive()) showBanner();
      },
    });
  }

  private openBoards(): void {
    if (!this.ready || this.onlinePanel) return;
    const world = this.world();
    this.onlinePanel = new LeaderboardPanel(world.id, world.name, () => {
      this.onlinePanel = null;
    });
  }
}
