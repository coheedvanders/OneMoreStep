import Phaser from 'phaser';
import type { Rect, WorldContent } from '../../../shared/src/content/schema';
import { allPets, GAME, loadImage, npcContent, textureKey } from '../content/content';
import { RUN } from '../config/runConfig';
import { bakeFrames } from './bakeFrames';

// The pictures on the atlas book's pages (owner, 2026-10-27: "add the preview image for
// the assets of platforms, store items, interactive ambients, dangers"). Each entry's
// art is the world's own (world.json), its first pose or measured box, baked small once
// per world. The sheets most of them come from were freed after the run baked its own
// copies, so they are loaded again when the book first opens (not at the run's start),
// baked, and freed; a page shows its pictures as soon as they are ready. The ultimate's
// store card has no art: the book draws the pet's ultimate icon in code, as the store does.

export type AtlasPage = 'platforms' | 'store' | 'ambients' | 'dangers' | 'characters';

interface Spec {
  image: string;
  rect: Rect;
}

// The entry keys are those of world.json's names and descriptions (WorldInfo).
function specs(world: WorldContent): Record<AtlasPage, Record<string, Spec>> {
  const pl = world.platforms;
  const box = (image: string, rect: Rect): Spec => ({ image, rect });
  const first = (art: { image: string; frames: readonly Rect[] } | undefined): Spec | undefined => (art?.frames[0] ? box(art.image, art.frames[0]) : undefined);
  const platforms: Record<string, Spec | undefined> = {
    standard: box(pl.standard.image, pl.standard.bbox),
    moving: box(pl.moving.image, pl.moving.bbox),
    bouncy: first(pl.bouncy),
    temporary: first(pl.temporary),
    wallbounce: box(pl.wallbounce.image, pl.wallbounce.bbox),
    // The stall open and lit (its open poses' last).
    store: pl.store ? box(pl.store.image, pl.store.frames[(pl.store.open.at(-1) ?? 1) - 1] ?? pl.store.frames[0]) : undefined,
    'side-anchor': pl.sideAnchor ? box(pl.sideAnchor.image, pl.sideAnchor.bbox) : undefined,
  };
  const items = GAME.items;
  const store: Record<string, Spec | undefined> = {
    mana: box(items.manaFlask.image, items.manaFlask.visibleBox),
    doubleJump: box(items.doubleJump.image, items.doubleJump.visibleBox),
  };
  const ambients: Record<string, Spec | undefined> = { falling: first(world.effects.falling), floating: first(world.effects.floating) };
  const dangers: Record<string, Spec | undefined> = {
    punisher: first(world.storm),
    chaser: first(world.chaser),
    'pusher-blocker': world.pusher ? box(world.pusher.arm.image, world.pusher.arm.box) : undefined,
  };
  // The pets and the world's NPCs (owner, 2026-11-03), in their first standing pose.
  const characters: Record<string, Spec | undefined> = {};
  for (const pet of allPets()) characters[pet.id] = first(pet.sheets.idle);
  for (const id of world.npcs ?? []) characters[id] = first(npcContent(id)?.sheet);
  const defined = (o: Record<string, Spec | undefined>) => Object.fromEntries(Object.entries(o).filter((e): e is [string, Spec] => !!e[1]));
  return { platforms: defined(platforms), store: defined(store), ambients: defined(ambients), dangers: defined(dangers), characters: defined(characters) };
}

function bakedKey(world: string, page: AtlasPage, entry: string): string {
  return `atlas-preview:${world}:${page}:${entry}`;
}

// The baked picture for an entry, or null (not ready yet, or no art for it).
export function previewTexture(scene: Phaser.Scene, world: WorldContent, page: AtlasPage, entry: string): string | null {
  const key = bakedKey(world.id, page, entry);
  return scene.textures.exists(key) ? key : null;
}

// Make every picture of the world's book (once): load the sources not in memory, bake,
// free what this loaded. `ready` is called once they are all there.
export function preparePreviews(scene: Phaser.Scene, world: WorldContent, ready: () => void): void {
  const all = specs(world);
  const todo: { page: AtlasPage; entry: string; spec: Spec }[] = [];
  for (const page of Object.keys(all) as AtlasPage[]) for (const [entry, spec] of Object.entries(all[page])) if (!scene.textures.exists(bakedKey(world.id, page, entry))) todo.push({ page, entry, spec });
  if (todo.length === 0) return ready();
  const loaded = new Set<string>();
  for (const { spec } of todo) {
    const key = textureKey(spec.image);
    if (scene.textures.exists(key)) continue;
    loadImage(scene, spec.image);
    loaded.add(key);
  }
  const bake = () => {
    if (!scene.sys.isActive()) return;
    for (const { page, entry, spec } of todo) {
      const key = textureKey(spec.image);
      if (scene.textures.exists(key)) bakeFrames(scene, key, [spec.rect], bakedKey(world.id, page, entry), RUN.atlas.previewBakeHeight, false);
    }
    // Free only the sources loaded for the book (the run still draws from the others).
    for (const key of loaded) if (scene.textures.exists(key)) scene.textures.remove(key);
    ready();
  };
  if (loaded.size === 0) return bake();
  scene.load.once(Phaser.Loader.Events.COMPLETE, bake);
  scene.load.start();
}
