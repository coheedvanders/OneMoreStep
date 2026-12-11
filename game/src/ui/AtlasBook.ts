import { adsEnabled, hideBanner, showBanner } from '../ads/ads';
import { ADS } from '../config/adConfig';
import { safeAreaInsets } from './safeArea';
import Phaser from 'phaser';
import type { PetUltimate, WorldContent } from '../../../shared/src/content/schema';
import { OPENING } from '../config/openingConfig';
import { RUN } from '../config/runConfig';
import { allPets, currentWorld, loadImage, npcContent, textureKey } from '../content/content';
import { getPetVisual, petAnimKey } from '../pets/petAtlas';
import type { PetId } from '../pets/petIds';
import { bakeFrames, type BakedFrames } from './bakeFrames';
import { Celebration } from './celebration';
import { ensureHudFont, fitWidth } from './hudFont';
import { scorePill } from './scorePill';
import type { ItemArt } from './itemArt';
import { preparePreviews, previewTexture, type AtlasPage } from './atlasPreviews';
import { drawUltimateIcon } from './ultimateIcons';
import { StoryReader } from './StoryReader';
import { allows } from '../state/limitedPlay';

// The world's atlas (owner, 2026-10-26): the book found at the top of an atlas climb,
// and opened from there or later from the run's menu (Open atlas). The art is the
// world's atlas sheet (world.json `atlas`), baked small once: the opening plays its
// `open` poses (1 → 6), closing plays them backwards (6 → 1). Opened, it shows the
// directory: Story and Characters (to come), then the world's Platforms, Store,
// Interactive ambients and Dangers, each with the names and descriptions world.json
// gives them. Look and wording TEMPORARY (RUN.atlas, RUN.copy.atlas), in the run menu's
// style. Screen-fixed, above the menu; the run is paused around it by the scene.

const DEPTH = 220;
const BOX_W = 620;
// The open book's page, in the same units as BOX_W: the spine takes the left side.
const PAGE_LEFT = -BOX_W / 2 + 42;
const PAGE_RIGHT = BOX_W / 2 - 14;
const PAGE_MIDDLE = (PAGE_LEFT + PAGE_RIGHT) / 2;
const COLORS = { primary: 0x3f7a5a, plain: 0x7a6a55, ink: '#3f2a1a', muted: '#7a6a55' } as const;

function bakedKey(world: string): string {
  return `atlas:${world}`;
}

// Queue the world's atlas sheet (call in preload; the current world by default).
// Nothing for a world without one.
export function loadAtlasArt(scene: Phaser.Scene, world: WorldContent = currentWorld()): void {
  const atlas = world.atlas;
  if (atlas && !scene.textures.exists(bakedKey(world.id))) loadImage(scene, atlas.image);
}

// Bake it once per world and free the source. Null without an atlas or if it failed to load.
export function prepareAtlasArt(scene: Phaser.Scene, world: WorldContent = currentWorld()): BakedFrames | null {
  const atlas = world.atlas;
  if (!atlas) return null;
  const key = bakedKey(world.id);
  if (!scene.textures.exists(key) && !scene.textures.exists(textureKey(atlas.image))) return null;
  return bakeFrames(scene, textureKey(atlas.image), atlas.frames, key, RUN.atlas.bakeHeight, true);
}

function textStyle(size: number, color: string = OPENING.text.promptColor, stroke = true, wrap = 0): Phaser.Types.GameObjects.Text.TextStyle {
  return {
    fontFamily: OPENING.text.fontFamily,
    fontStyle: 'bold',
    fontSize: `${size}px`,
    color,
    stroke: OPENING.text.promptStroke,
    strokeThickness: stroke ? Math.round(size * 0.16) : 0,
    ...(wrap ? { wordWrap: { width: wrap }, align: 'left' as const } : {}),
  };
}

// Printed words: serif ink on parchment.
function inkStyle(size: number, color: string = RUN.atlas.book.ink, fontStyle = 'bold'): Phaser.Types.GameObjects.Text.TextStyle {
  return { fontFamily: RUN.atlas.book.font, fontStyle, fontSize: `${size}px`, color };
}

type Placed = Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Transform & Phaser.GameObjects.Components.Visible & Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth;

// A screen-fixed layer of objects placed relative to the screen's centre.
class Layer {
  private readonly items: { o: Placed; dx: number; dy: number }[] = [];
  private cx = 360;
  private cy = 640;

  constructor(private readonly scene: Phaser.Scene) {}

  add<T extends Placed>(o: T, dx: number, dy: number): T {
    o.setScrollFactor(0).setDepth(DEPTH);
    this.items.push({ o, dx, dy });
    o.setPosition(this.cx + dx, this.cy + dy);
    return o;
  }

  layout(width: number, height: number): void {
    this.cx = width / 2;
    this.cy = height / 2;
    for (const { o, dx, dy } of this.items) o.setPosition(this.cx + dx, this.cy + dy);
  }

  clear(): void {
    for (const { o } of this.items) o.destroy();
    this.items.length = 0;
  }

  discard(objects: readonly Placed[]): void {
    for (const o of objects) o.destroy();
    const gone = new Set<Placed>(objects);
    for (let i = this.items.length - 1; i >= 0; i--) if (gone.has(this.items[i].o)) this.items.splice(i, 1);
  }

  button(label: string, color: number, dx: number, dy: number, w: number, onPress: () => void): void {
    const h = 64;
    const bg = this.add(this.scene.add.graphics(), dx, dy);
    bg.fillStyle(color, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 24);
    bg.lineStyle(4, 0xfff6e6, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 24);
    this.add(this.scene.add.text(0, 0, label, textStyle(28, '#ffffff')).setOrigin(0.5), dx, dy);
    this.add(this.scene.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true }), dx, dy).on(Phaser.Input.Events.POINTER_DOWN, onPress);
  }

}

export interface AtlasFoundInfo {
  pet: PetId;
  treat: ItemArt['treat'];
  // The first time: the whole moment. Shown again (after the book): settled at once.
  celebrate: boolean;
  // SHARE, under the card, showing the score (null: this run isn't shared).
  share: string | null;
}

// "You obtained {world} Atlas!" with OPEN and CLOSE, after the pet finds it. Finding the
// atlas is a moment like a new best (owner, 2026-10-31: "worth it, like the new best"):
// the card pops in with the pet celebrating on it, the book spins in over a soft golden
// glow, an ATLAS FOUND! ribbon stamps on with a jolt, confetti and treats burst out and
// sun rays turn behind the card (ui/celebration.ts, the new best's own pieces); then the
// words and the buttons come in, OPEN breathing. Values RUN.atlas.found and the new
// best's RUN.gameOver; words RUN.copy.atlas.
export class AtlasFoundPanel {
  private readonly root: Phaser.GameObjects.Container;
  private readonly fx: Celebration;
  private ready = false; // the buttons answer once they are shown
  private shares = false;

  constructor(scene: Phaser.Scene, world: WorldContent, art: BakedFrames | null, info: AtlasFoundInfo, handlers: { open(): void; close(): void; share(): void }) {
    const cfg = RUN.atlas.found;
    const copy = RUN.copy.atlas;
    ensureHudFont(scene);
    const { width: w, height: h, radius: r } = cfg.card;
    const root = (this.root = scene.add.container(0, 0).setScrollFactor(0).setDepth(DEPTH));
    const shade = scene.add.rectangle(0, 0, 4000, 4000, 0x1d3a2b, 0.55).setScrollFactor(0).setInteractive();
    root.add(shade);
    const card = scene.add.container(0, 0);
    root.add(card);
    this.fx = new Celebration(scene, root, card, info.treat, -h / 2);
    if (info.celebrate) this.fx.addRays();
    const box = scene.add.graphics();
    box.fillStyle(0xfff6e6, 0.97).fillRoundedRect(-w / 2, -h / 2, w, h, r);
    box.lineStyle(7, COLORS.primary, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, r);
    card.add(box);

    // The pet stands on the card's top edge, celebrating.
    const visual = getPetVisual(scene, info.pet);
    const celebrateKey = petAnimKey(info.pet, 'celebrate');
    const useCelebrate = !!visual.extra && scene.anims.exists(celebrateKey);
    const pv = useCelebrate ? visual.extra! : visual;
    const pet = scene.add.sprite(0, -h / 2 + 6, pv.textureKey).setOrigin(pv.originX, pv.originY).setScale(pv.spriteScale * RUN.gameOver.petScale);
    if (useCelebrate) pet.play({ key: celebrateKey, repeat: -1, repeatDelay: 500 });
    else pet.play(petAnimKey(info.pet, 'idle'));
    card.add(pet);

    // The book over a soft golden glow that breathes.
    const glow = scene.add.circle(0, cfg.bookDy, RUN.atlas.panelBookHeight * cfg.glowScale, RUN.gameOver.colors.rays, cfg.glowAlpha);
    scene.tweens.add({ targets: glow, scale: 1.12, alpha: cfg.glowAlpha * 0.6, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    card.add(glow);
    const book = art ? scene.add.image(0, cfg.bookDy, art.key, art.frames[(world.atlas?.display ?? 1) - 1]).setScale(RUN.atlas.panelBookHeight / art.height) : null;
    if (book) card.add(book);

    const title = scene.add.text(0, cfg.titleDy, copy.found(world.name), textStyle(38, OPENING.text.titleColor, true, w - 80)).setOrigin(0.5).setAlign('center');
    title.setStroke(OPENING.text.titleStroke, 7);
    const unlocked = scene.add.text(0, cfg.unlockedDy, copy.unlocked, textStyle(24, COLORS.ink, false)).setOrigin(0.5);
    const open = this.button(scene, copy.open, COLORS.primary, -cfg.button.apart, cfg.buttonsDy, handlers.open);
    const close = this.button(scene, copy.close, COLORS.plain, cfg.button.apart, cfg.buttonsDy, handlers.close);
    card.add([title, unlocked, open, close]);
    const share = info.share ? scorePill(scene, info.share, h / 2 + 62, () => this.ready && handlers.share()) : null;
    this.shares = !!share;
    if (share) card.add(share);

    const ribbonY = -h / 2 + cfg.ribbonBelowTop;
    if (!info.celebrate) {
      this.fx.stamp(ribbonY, copy.foundRibbon, undefined, true);
      this.ready = true;
      this.layout(scene.scale.width, scene.scale.height);
      return;
    }
    // The moment: the card pops in, the book spins in, the ribbon stamps, then the words.
    card.setScale(0.6).setAlpha(0);
    scene.tweens.add({ targets: card, scale: 1, alpha: 1, duration: 360, ease: 'Back.Out' });
    for (const o of [title, unlocked, open, close]) o.setAlpha(0);
    share?.setAlpha(0);
    if (book) {
      const scale = book.scale;
      book.setScale(0).setAngle(-25);
      scene.tweens.add({ targets: book, scale, angle: 0, delay: cfg.bookDelayMs, duration: cfg.bookMs, ease: 'Back.Out' });
    }
    scene.time.delayedCall(cfg.stampAtMs, () =>
      this.fx.stamp(ribbonY, copy.foundRibbon, () => {
        const m = cfg.revealMs;
        scene.tweens.add({ targets: title, alpha: 1, y: { from: cfg.titleDy + 22, to: cfg.titleDy }, duration: m, ease: 'Quad.Out' });
        scene.tweens.add({ targets: unlocked, alpha: 1, duration: m, delay: 120 });
        scene.tweens.add({ targets: share ? [open, close, share] : [open, close], alpha: 1, duration: m, delay: 240, onComplete: () => (this.ready = true) });
        scene.tweens.add({ targets: open, scale: 1.06, duration: 620, delay: 600, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      }),
    );
    this.layout(scene.scale.width, scene.scale.height);
  }

  // A rounded button, its label always inside it; it answers only once the card has settled.
  private button(scene: Phaser.Scene, label: string, color: number, x: number, y: number, onPress: () => void): Phaser.GameObjects.Container {
    const { width: w, height: h, labelSize, padX } = RUN.atlas.found.button;
    const g = scene.add.graphics();
    g.fillStyle(color, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 24);
    g.lineStyle(4, 0xfff6e6, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 24);
    const zone = scene.add.zone(0, 0, w, h).setScrollFactor(0).setInteractive({ useHandCursor: true });
    zone.on(Phaser.Input.Events.POINTER_DOWN, () => this.ready && onPress());
    return scene.add.container(x, y, [g, fitWidth(scene.add.text(0, 0, label, textStyle(labelSize, '#ffffff')).setOrigin(0.5), w - padX * 2), zone]);
  }

  layout(width: number, height: number): void {
    // Shrunk to fit a short or narrow screen, centred a little high (the pet stands on top).
    const { width: w, height: h } = RUN.atlas.found.card;
    const under = this.shares ? 100 : 0;
    const s = Math.min(1, (width - 40) / w, (height - 160) / (h + 140 + under));
    this.root.setScale(s).setPosition(width / 2, height * 0.5 + (30 - under / 2) * s);
  }

  destroy(): void {
    this.fx.destroy();
    if (this.root.active) this.root.destroy();
  }
}

type Page = 'directory' | 'story' | 'characters' | 'platforms' | 'store' | 'ambients' | 'dangers';

export class AtlasBook {
  private readonly scene: Phaser.Scene;
  private readonly world: WorldContent;
  private readonly art: BakedFrames | null;
  private readonly onClosed: () => void;
  private readonly base: Layer;
  private readonly pages: Layer;
  private book: Phaser.GameObjects.Image | null = null;
  private closing = false;
  private page: Page | null = null;
  private reader: StoryReader | null = null;
  private previewsReady = false;

  // `ultimate`: the pet's, for the store's ultimate card (its icon is drawn in code).
  constructor(scene: Phaser.Scene, world: WorldContent, art: BakedFrames | null, onClosed: () => void, private readonly ultimate: PetUltimate | null = null) {
    this.scene = scene;
    this.world = world;
    this.art = art;
    this.onClosed = onClosed;
    showBanner();
    // The pages' pictures load while the book opens; a page already shown gets them when ready.
    preparePreviews(scene, world, () => {
      this.previewsReady = true;
      if (this.page && this.page !== 'directory' && !this.closing) this.show(this.page);
    });
    this.base = new Layer(scene);
    this.pages = new Layer(scene);
    this.base.add(scene.add.rectangle(0, 0, 4000, 4000, 0x1d3a2b, 0.7).setInteractive(), 0, 0);
    if (art) {
      this.book = this.base.add(scene.add.image(0, 0, art.key, this.poseFrame(0)).setScale(RUN.atlas.bookHeight / art.height), 0, RUN.atlas.bookDy);
      this.play(this.openPoses(), () => this.show('directory'));
    } else this.show('directory');
  }

  // Centred in the room above the banner.
  layout(width: number, height: number): void {
    const room = height - safeAreaInsets(this.scene.scale).bottom - (adsEnabled ? ADS.bannerRoomPx * this.scene.scale.displayScale.y : 0);
    this.base.layout(width, room);
    this.pages.layout(width, room);
  }

  // The poses the opening plays (world.json `atlas.open`), as frame names.
  private openPoses(): string[] {
    return (this.world.atlas?.open ?? [1]).map((n) => this.art!.frames[n - 1]);
  }

  private poseFrame(i: number): string {
    return this.openPoses()[i] ?? this.art!.frames[0];
  }

  // Step the book through `poses` at the atlas's fps, then call done.
  private play(poses: string[], done: () => void): void {
    const fps = this.world.atlas?.fps ?? 12;
    poses.forEach((frame, i) => this.scene.time.delayedCall((i * 1000) / fps, () => this.book?.setFrame(frame)));
    this.scene.time.delayedCall((poses.length * 1000) / fps, done);
  }

  // The story in the in-game reader, over the book (which stays on its directory).
  private readStory(url: string): void {
    if (this.reader || this.closing) return;
    this.reader = new StoryReader(url, RUN.copy.atlas.sections.story, () => (this.reader = null));
    // Never left over a scene that ends meanwhile.
    this.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.reader?.close());
  }

  private close(): void {
    this.reader?.close();
    if (this.closing) return;
    this.closing = true;
    this.pages.clear();
    if (!this.book) return this.finish();
    this.play([...this.openPoses()].reverse(), () => this.finish());
  }

  private finish(): void {
    this.pages.clear();
    this.base.clear();
    hideBanner();
    this.onClosed();
  }

  private show(page: Page): void {
    if (this.closing) return;
    const turned = this.page !== null && this.page !== page;
    this.page = page;
    this.pages.clear();
    const s = this.scene;
    const copy = RUN.copy.atlas;
    const book = RUN.atlas.book;
    const l = this.pages;
    const top = RUN.atlas.pagesDy;
    const boxH = RUN.atlas.pagesHeight;
    this.leaves(top, boxH);
    const sections: Page[] = ['story', 'characters', 'platforms', 'store', 'ambients', 'dangers'];
    const middle = PAGE_MIDDLE;
    const title = page === 'directory' ? copy.title(this.world.name) : copy.sections[page];
    fitWidth(l.add(s.add.text(0, 0, title, inkStyle(40)).setOrigin(0.5), middle, top + 66), PAGE_RIGHT - PAGE_LEFT - 144);
    const rule = l.add(s.add.graphics(), middle, top + 102);
    rule.lineStyle(3, book.gold, 1).lineBetween(-170, 0, -16, 0).lineBetween(16, 0, 170, 0);
    rule.fillStyle(book.gold, 1).fillTriangle(-9, 0, 0, -9, 9, 0).fillTriangle(-9, 0, 0, 9, 9, 0);
    const number = page === 'directory' ? 1 : sections.indexOf(page) + 2;
    l.add(s.add.text(0, 0, copy.pageNumber(number), inkStyle(22, book.faded)).setOrigin(0.5), middle, top + boxH - 118);
    const bottom = top + boxH - 62;
    if (page === 'directory') {
      l.add(s.add.text(0, 0, copy.contentsHeading, inkStyle(28, book.faded, 'italic')).setOrigin(0.5), middle, top + 134);
      // Story opens the world's manga when it has one (owner, 2026-10-27; world.json
      // `atlas.story`); Story without one is still to come.
      // The story is a web page: not in the limited play mode (owner, 2026-12-12), where it reads as still to come.
      const story = allows('webPages') ? this.world.atlas?.story : undefined;
      sections.forEach((p, i) => this.chapter(p, top + book.rowFirstDy + i * book.rowStep, i + 2, p !== 'story' || !!story, () => (p === 'story' && story ? this.readStory(story) : this.show(p))));
      l.button(copy.closeBook, book.cover, middle, bottom, 300, () => this.close());
    } else {
      const entries = this.entries(page);
      const first = top + 134;
      const room = boxH - 134 - 150; // down to above the page number
      if (entries.length === 0) l.add(s.add.text(0, 0, copy.comingSoon, inkStyle(28, book.faded, 'italic')).setOrigin(0.5), middle, first + 60);
      // Each entry: its picture on the left (owner, 2026-10-27), its words beside it. A long
      // page shrinks until it fits.
      const a = RUN.atlas;
      for (const k of [1, 0.88, 0.76, 0.66]) {
        const placed: Placed[] = [];
        let y = first;
        const picW = Math.round(a.previewW * k);
        const picH = Math.round(a.previewH * k);
        const textX = PAGE_LEFT + 24 + picW + 16;
        const wrap = PAGE_RIGHT - 24 - textX;
        for (const e of entries) {
          const name = l.add(s.add.text(0, 0, e.name, inkStyle(Math.round(27 * k))).setOrigin(0, 0), textX, y);
          const desc = l.add(s.add.text(0, 0, e.description, { ...inkStyle(Math.round(20 * k), book.faded, 'normal'), wordWrap: { width: wrap }, align: 'left' }).setOrigin(0, 0), textX, y + name.height + 2);
          placed.push(name, desc);
          const h = Math.max(picH, name.height + 2 + desc.height);
          const pic = this.picture(page, e.key, picW, picH);
          if (pic) placed.push(l.add(pic, PAGE_LEFT + 24 + picW / 2, y + Math.min(h, picH + 20) / 2));
          y += h + Math.round(14 * k);
        }
        if (y - first <= room || k === 0.66) break;
        l.discard(placed);
      }
      l.button(copy.contents, book.cover, middle, bottom, 280, () => this.show('directory'));
    }
    if (turned) this.turn(top, boxH);
  }

  // The open book itself: cover, stitched spine, the stack of page edges, the page and a ribbon.
  private leaves(top: number, height: number): void {
    const book = RUN.atlas.book;
    const g = this.pages.add(this.scene.add.graphics(), 0, top);
    const half = BOX_W / 2;
    g.fillStyle(0x000000, 0.3).fillRoundedRect(-half - 6, 4, BOX_W + 22, height + 10, 26);
    g.fillStyle(book.cover, 1).fillRoundedRect(-half - 10, -14, BOX_W + 20, height + 22, 24);
    g.lineStyle(3, book.gold, 0.9).strokeRoundedRect(-half - 3, -7, BOX_W + 6, height + 8, 18);
    g.fillStyle(book.spine, 1).fillRoundedRect(-half - 10, -14, 52, height + 22, { tl: 24, bl: 24, tr: 0, br: 0 });
    g.fillStyle(book.gold, 1);
    for (let y = 26; y < height - 20; y += 44) g.fillRoundedRect(-half + 6, y, 16, 5, 2);
    for (let i = 3; i >= 1; i--) {
      g.fillStyle(i % 2 ? book.edge : book.paper, 1).fillRoundedRect(PAGE_LEFT, 6 + i * 4, PAGE_RIGHT - PAGE_LEFT + i * 4, height - 18, 10);
    }
    g.fillStyle(book.paper, 1).fillRoundedRect(PAGE_LEFT, 6, PAGE_RIGHT - PAGE_LEFT, height - 18, 10);
    // The page curves into the spine.
    for (let i = 0; i < 8; i++) g.fillStyle(0x7a5a30, 0.2 - i * 0.025).fillRect(PAGE_LEFT + i * 5, 6, 5, height - 18);
    g.lineStyle(2, 0x8a6a45, 0.55).strokeRect(PAGE_LEFT + 18, 24, PAGE_RIGHT - PAGE_LEFT - 34, height - 56);
    g.fillStyle(book.ribbon, 1).fillRect(PAGE_RIGHT - 62, -14, 28, 96);
    g.fillTriangle(PAGE_RIGHT - 62, 82, PAGE_RIGHT - 62, 108, PAGE_RIGHT - 48, 82).fillTriangle(PAGE_RIGHT - 34, 82, PAGE_RIGHT - 34, 108, PAGE_RIGHT - 48, 82);
    // The page itself swallows taps, so none reach the run behind.
    this.pages.add(this.scene.add.zone(0, 0, BOX_W, height).setInteractive(), 0, top + height / 2);
  }

  // A page turning over to the spine, uncovering the one just drawn.
  private turn(top: number, height: number): void {
    const book = RUN.atlas.book;
    const width = PAGE_RIGHT - PAGE_LEFT;
    const sheet = this.pages.add(this.scene.add.graphics(), PAGE_LEFT, top);
    sheet.fillStyle(book.paper, 1).fillRect(0, 6, width, height - 18);
    sheet.fillStyle(0x000000, 0.18).fillRect(width - 34, 6, 34, height - 18);
    sheet.fillStyle(0xffffff, 0.5).fillRect(width - 10, 6, 10, height - 18);
    this.scene.tweens.add({ targets: sheet, scaleX: 0, duration: book.turnMs, ease: 'Sine.InOut', onComplete: () => sheet.setVisible(false) });
  }

  // One line of the contents: its stamp, its name, dots, its page.
  private chapter(page: Page, dy: number, number: number, ready: boolean, onPress: () => void): void {
    const s = this.scene;
    const book = RUN.atlas.book;
    const copy = RUN.copy.atlas;
    const stamp = book.stamps[page];
    const r = book.stampRadius;
    const left = PAGE_LEFT + 40;
    const right = PAGE_RIGHT - 40;
    const glow = this.pages.add(s.add.graphics(), 0, dy);
    glow.fillStyle(book.gold, 0.35).fillRoundedRect(left - 12, -44, right - left + 24, 88, 16);
    glow.setAlpha(0);
    const circle = this.pages.add(s.add.graphics(), left + r, dy);
    circle.fillStyle(ready ? stamp.color : 0x9c8a6a, 0.22).fillCircle(0, 0, r);
    circle.lineStyle(4, ready ? stamp.color : 0x9c8a6a, 1).strokeCircle(0, 0, r);
    circle.lineStyle(1.5, ready ? stamp.color : 0x9c8a6a, 1).strokeCircle(0, 0, r - 7);
    this.pages.add(s.add.text(0, 0, stamp.icon, { fontSize: '36px', padding: { x: 4, y: 8 } }).setOrigin(0.5), left + r, dy);
    const words = `${copy.sections[page]}${ready ? '' : ` (${copy.soon})`}`;
    const name = this.pages.add(s.add.text(0, 0, words, inkStyle(31, ready ? book.ink : book.faded)).setOrigin(0, 0.5), left + r * 2 + 18, dy);
    fitWidth(name, right - (left + r * 2 + 18) - 52);
    const folio = this.pages.add(s.add.text(0, 0, String(number), inkStyle(28, book.faded)).setOrigin(1, 0.5), right, dy);
    const from = left + r * 2 + 30 + name.displayWidth;
    const dots = this.pages.add(s.add.graphics(), 0, dy);
    dots.fillStyle(0x8a6a45, 0.8);
    for (let x = from; x < right - folio.width - 12; x += 13) dots.fillCircle(x, 9, 2);
    const zone = this.pages.add(s.add.zone(0, 0, right - left + 24, 90).setInteractive({ useHandCursor: true }), (left + right) / 2, dy);
    zone.on(Phaser.Input.Events.POINTER_DOWN, () => {
      zone.disableInteractive();
      s.tweens.add({ targets: glow, alpha: 1, duration: 110, yoyo: true, onComplete: () => {
        if (zone.scene) zone.setInteractive({ useHandCursor: true });
        if (glow.scene) onPress();
      } });
    });
  }

  // A page's names and descriptions, from world.json (World Builder editable).
  private entries(page: Page): { key: string; name: string; description: string }[] {
    // The pets, then the world's NPCs: words from pet.json and npc.json (owner, 2026-11-03).
    if (page === 'characters') {
      const npcs = (this.world.npcs ?? []).flatMap((id) => npcContent(id) ?? []);
      return [...allPets(), ...npcs].map((c) => ({ key: c.id, name: c.name, description: c.description ?? '' }));
    }
    const info = this.world.info;
    if (!info) return [];
    const list = page === 'platforms' ? info.platforms : page === 'store' ? info.store : page === 'ambients' ? info.ambients : page === 'dangers' ? info.dangers : null;
    return list ? Object.entries(list).map(([key, e]) => ({ key, ...e })) : [];
  }

  // An entry's picture fitted to w × h, or null (still loading, or no art for it).
  private picture(page: Page, key: string, w: number, h: number): Placed | null {
    if (page === 'store' && key === 'ultimate') {
      if (!this.ultimate) return null;
      const g = this.scene.add.graphics();
      const r = Math.min(w, h) * 0.4;
      g.fillStyle(0x3f7a5a, 1).fillCircle(0, 0, r * 1.15);
      drawUltimateIcon(g, this.ultimate, 0, 0, r * 0.8, 0xfff6e6, 1);
      return g;
    }
    if (!this.previewsReady || page === 'directory' || page === 'story') return null;
    const texture = previewTexture(this.scene, this.world, page as AtlasPage, key);
    if (!texture) return null;
    const img = this.scene.add.image(0, 0, texture, '0');
    return img.setScale(Math.min(w / img.width, h / img.height));
  }
}
