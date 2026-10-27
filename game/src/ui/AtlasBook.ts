import Phaser from 'phaser';
import type { PetUltimate, WorldContent } from '../../../shared/src/content/schema';
import { OPENING } from '../config/openingConfig';
import { RUN } from '../config/runConfig';
import { currentWorld, loadImage, textureKey } from '../content/content';
import { bakeFrames, type BakedFrames } from './bakeFrames';
import { preparePreviews, previewTexture, type AtlasPage } from './atlasPreviews';
import { drawUltimateIcon } from './ultimateIcons';
import { StoryReader } from './StoryReader';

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

  box(dy: number, h: number): void {
    const g = this.add(this.scene.add.graphics(), 0, dy);
    g.fillStyle(0xfff6e6, 0.97).fillRoundedRect(-BOX_W / 2, -h / 2, BOX_W, h, 36);
    g.lineStyle(6, 0x3f7a5a, 1).strokeRoundedRect(-BOX_W / 2, -h / 2, BOX_W, h, 36);
  }
}

// "You obtained {world} Atlas!" with OPEN and CLOSE, after the pet finds it.
export class AtlasFoundPanel {
  private readonly layer: Layer;

  constructor(scene: Phaser.Scene, world: WorldContent, art: BakedFrames | null, handlers: { open(): void; close(): void }) {
    this.layer = new Layer(scene);
    const copy = RUN.copy.atlas;
    const l = this.layer;
    l.add(scene.add.rectangle(0, 0, 4000, 4000, 0x1d3a2b, 0.55).setInteractive(), 0, 0);
    l.box(40, 460);
    if (art) l.add(scene.add.image(0, 0, art.key, art.frames[(world.atlas?.display ?? 1) - 1]).setScale(RUN.atlas.panelBookHeight / art.height), 0, -140);
    const title = l.add(scene.add.text(0, 0, copy.found(world.name), textStyle(40, OPENING.text.titleColor, true, BOX_W - 80)).setOrigin(0.5).setAlign('center'), 0, 40);
    title.setStroke(OPENING.text.titleStroke, 7);
    l.add(scene.add.text(0, 0, copy.unlocked, textStyle(24, COLORS.ink, false)).setOrigin(0.5), 0, 120);
    l.button(copy.open, COLORS.primary, -130, 200, 220, handlers.open);
    l.button(copy.close, COLORS.plain, 130, 200, 220, handlers.close);
  }

  layout(width: number, height: number): void {
    this.layer.layout(width, height);
  }

  destroy(): void {
    this.layer.clear();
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

  layout(width: number, height: number): void {
    this.base.layout(width, height);
    this.pages.layout(width, height);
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
    this.onClosed();
  }

  private show(page: Page): void {
    if (this.closing) return;
    this.page = page;
    this.pages.clear();
    const s = this.scene;
    const copy = RUN.copy.atlas;
    const l = this.pages;
    const top = RUN.atlas.pagesDy;
    const boxH = RUN.atlas.pagesHeight;
    l.box(top + boxH / 2, boxH);
    const heading = l.add(s.add.text(0, 0, page === 'directory' ? copy.title(this.world.name) : copy.sections[page], textStyle(38, OPENING.text.titleColor)).setOrigin(0.5), 0, top + 52);
    heading.setStroke(OPENING.text.titleStroke, 7);
    if (page === 'directory') {
      const sections: Page[] = ['story', 'characters', 'platforms', 'store', 'ambients', 'dangers'];
      // Story opens the world's manga when it has one (owner, 2026-10-27; world.json
      // `atlas.story`); Story without one, and Characters, are still to come.
      const story = this.world.atlas?.story;
      const ready = (p: Page) => (p === 'story' ? !!story : p !== 'characters');
      sections.forEach((p, i) => l.button(copy.sections[p], ready(p) ? COLORS.primary : COLORS.plain, 0, top + 130 + i * 74, 440, () => (p === 'story' && story ? this.readStory(story) : this.show(p))));
      l.button(copy.close, COLORS.plain, 0, top + boxH - 56, 260, () => this.close());
      return;
    }
    const entries = this.entries(page);
    const first = top + 104;
    const room = boxH - 104 - 110; // down to above BACK
    if (entries.length === 0) l.add(s.add.text(0, 0, copy.comingSoon, textStyle(28, COLORS.muted, false)).setOrigin(0.5), 0, first + 60);
    // Each entry: its picture on the left (owner, 2026-10-27), its words beside it. A long
    // page shrinks until it fits above BACK.
    const a = RUN.atlas;
    for (const k of [1, 0.88, 0.76, 0.66]) {
      const placed: Placed[] = [];
      let y = first;
      const picW = Math.round(a.previewW * k);
      const picH = Math.round(a.previewH * k);
      const textX = -BOX_W / 2 + 40 + picW + 16;
      const wrap = BOX_W / 2 - 36 - textX;
      for (const e of entries) {
        const name = l.add(s.add.text(0, 0, e.name, textStyle(Math.round(26 * k), COLORS.ink, false)).setOrigin(0, 0), textX, y);
        const desc = l.add(s.add.text(0, 0, e.description, { ...textStyle(Math.round(20 * k), COLORS.muted, false, wrap), fontStyle: 'normal' }).setOrigin(0, 0), textX, y + name.height + 2);
        placed.push(name, desc);
        const h = Math.max(picH, name.height + 2 + desc.height);
        const pic = this.picture(page, e.key, picW, picH);
        if (pic) placed.push(l.add(pic, -BOX_W / 2 + 40 + picW / 2, y + Math.min(h, picH + 20) / 2));
        y += h + Math.round(14 * k);
      }
      if (y - first <= room || k === 0.66) break;
      l.discard(placed);
    }
    l.button(copy.back, COLORS.plain, 0, top + boxH - 56, 260, () => this.show('directory'));
  }

  // A page's names and descriptions, from world.json (World Builder editable).
  private entries(page: Page): { key: string; name: string; description: string }[] {
    const info = this.world.info;
    if (!info) return [];
    const list = page === 'platforms' ? info.platforms : page === 'store' ? info.store : page === 'ambients' ? info.ambients : page === 'dangers' ? info.dangers : null;
    // Story and characters: given later.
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
    if (!this.previewsReady || (page !== 'platforms' && page !== 'store' && page !== 'ambients' && page !== 'dangers')) return null;
    const texture = previewTexture(this.scene, this.world, page as AtlasPage, key);
    if (!texture) return null;
    const img = this.scene.add.image(0, 0, texture, '0');
    return img.setScale(Math.min(w / img.width, h / img.height));
  }
}
