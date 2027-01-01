import type Phaser from 'phaser';
import { textureShrinkOn } from '../config/textureConfig';
import { restoreSizeWhenLoaded } from '../ui/shrinkTexture';
import {
  crossCheck,
  gameAssetPaths,
  petAssetPaths,
  npcAssetPaths,
  npcProblems,
  validateDialogue,
  validateNpc,
  validateNpcParts,
  validatePetDialogue,
  validateGame,
  validatePet,
  validatePetParts,
  validateWorld,
  worldAssetPaths,
  type DialogueContent,
  type GameContent,
  type NpcContent,
  type PetDialogueContent,
  type PetContent,
  type WorldContent,
} from '../../../shared/src/content/schema';
import { sortWorlds } from '../../../shared/src/content/worldOrder';

// Loads every content file (content/**/*.json, bundled at build time) and resolves
// asset paths to URLs. The only place the game turns a path from the JSON into a
// URL: every image and sound under assets/ is bundled (fingerprinted in builds), and a
// path no file matches fails at startup with the file and field that named it.

const ASSET_URLS = import.meta.glob<string>(['../../../assets/**/*.{png,jpg,JPG,jpeg,webp}', '!../../../assets/app-icon/**', '!../../../assets/admin-icon/**', '!../../../assets/store-registration/**', '!../../../assets/store-screenshots/**'], { eager: true, query: '?url', import: 'default' });
// Derived art (art-3d/, made by its scripts): the pets' packed parts.
const DERIVED_URLS = import.meta.glob<string>('../../../art-3d/*/parts.png', { eager: true, query: '?url', import: 'default' });
const AUDIO_URLS = import.meta.glob<string>('../../../assets/**/*.{mp3,ogg}', { eager: true, query: '?url', import: 'default' });
// Climbs load in levels/climbLibrary.ts; the custom climb phrase list (tests/phrases.test.ts) isn't game content yet, and
// the reaction list loads in custom/reactions.ts (tests/reactions.test.ts).
const CONTENT_FILES = import.meta.glob<unknown>(['../../content/**/*.json', '!../../content/worlds/*/climb/*.json', '!../../content/phrases.json', '!../../content/reactions.json'], { eager: true, import: 'default' });

const ASSET_PREFIX = '../../../assets/';
const CONTENT_PREFIX = '../../content/';

// The smaller copies of the big sheets the iOS build makes (game/ios-art/, git-ignored; empty elsewhere).
const SMALL_URLS = import.meta.glob<string>('../../ios-art/**/*.{png,jpg,jpeg}', { eager: true, query: '?url', import: 'default' });
const SMALL_MANIFEST = Object.values(import.meta.glob<Record<string, { w: number; h: number }>>('../../ios-art/manifest.json', { eager: true, import: 'default' }))[0] ?? {};
const SMALL_PREFIX = '../../ios-art/';
const smallArt = new Map<string, { url: string; width: number; height: number }>();
for (const [key, url] of Object.entries(SMALL_URLS)) {
  const path = key.slice(SMALL_PREFIX.length);
  const original = SMALL_MANIFEST[path];
  if (original) smallArt.set(path, { url, width: original.w, height: original.h });
}

const urlByPath = new Map<string, string>();
for (const [key, url] of Object.entries({ ...ASSET_URLS, ...AUDIO_URLS })) urlByPath.set(key.slice(ASSET_PREFIX.length), url);
// Keyed with their folder, so they can't be mistaken for a file under assets/.
for (const [key, url] of Object.entries(DERIVED_URLS)) urlByPath.set(key.slice('../../../'.length), url);

function load(): { game: GameContent; worlds: Map<string, WorldContent>; pets: PetContent[]; npcs: NpcContent[]; dialogues: Map<string, DialogueContent>; petDialogues: Map<string, PetDialogueContent> } {
  let game: GameContent | null = null;
  const worlds = new Map<string, WorldContent>();
  const pets: PetContent[] = [];
  const npcs: NpcContent[] = [];
  const dialogues = new Map<string, DialogueContent>();
  const petDialogues = new Map<string, PetDialogueContent>();
  const problems: string[] = [];
  const parts = new Map<string, PetContent['parts']>();
  const npcParts = new Map<string, NpcContent['parts']>();
  for (const [key, raw] of Object.entries(CONTENT_FILES)) {
    const file = `content/${key.slice(CONTENT_PREFIX.length)}`;
    try {
      if (file === 'content/game.json') {
        game = validateGame(raw, file);
        continue;
      }
      const world = /^content\/worlds\/([^/]+)\/world\.json$/.exec(file);
      if (world) {
        const w = validateWorld(raw, file);
        if (w.id !== world[1]) problems.push(`${file}: id "${w.id}" should match its folder "${world[1]}"`);
        worlds.set(w.id, w);
        continue;
      }
      const petLines = /^content\/pets\/([^/]+)\/dialogue\.json$/.exec(file);
      if (petLines) {
        const d = validatePetDialogue(raw, file);
        if (d.pet !== petLines[1]) problems.push(`${file}: pet "${d.pet}" should match its folder "${petLines[1]}"`);
        petDialogues.set(d.pet, d);
        continue;
      }
      const npc = /^content\/npcs\/([^/]+)\/npc\.json$/.exec(file);
      if (npc) {
        const n = validateNpc(raw, file);
        if (n.id !== npc[1]) problems.push(`${file}: id "${n.id}" should match its folder "${npc[1]}"`);
        npcs.push(n);
        continue;
      }
      const dialogue = /^content\/worlds\/([^/]+)\/dialogue\.json$/.exec(file);
      if (dialogue) {
        const d = validateDialogue(raw, file);
        if (d.world !== dialogue[1]) problems.push(`${file}: world "${d.world}" should match its folder "${dialogue[1]}"`);
        dialogues.set(d.world, d);
        continue;
      }
      const petParts = /^content\/pets\/([^/]+)\/parts\.json$/.exec(file);
      if (petParts) {
        const d = { ...validatePetParts(raw, file) };
        d.image = `art-3d/${d.image}`;
        if (!urlByPath.has(d.image)) problems.push(`${file}: no such file "${d.image}"`);
        parts.set(petParts[1], d);
        continue;
      }
      const npcCut = /^content\/npcs\/([^/]+)\/parts\.json$/.exec(file);
      if (npcCut) {
        const d = { ...validateNpcParts(raw, file) };
        d.image = `art-3d/${d.image}`;
        if (!urlByPath.has(d.image)) problems.push(`${file}: no such file "${d.image}"`);
        npcParts.set(npcCut[1], d);
        continue;
      }
      const pet = /^content\/pets\/([^/]+)\/pet\.json$/.exec(file);
      if (pet) {
        const p = validatePet(raw, file);
        if (p.id !== pet[1]) problems.push(`${file}: id "${p.id}" should match its folder "${pet[1]}"`);
        pets.push(p);
        continue;
      }
      problems.push(`${file}: not a recognised content file (expected game.json, worlds/<id>/world.json, worlds/<id>/dialogue.json, npcs/<id>/npc.json, pets/<id>/pet.json or pets/<id>/dialogue.json)`);
    } catch (e) {
      problems.push(e instanceof Error ? e.message : String(e));
    }
  }
  for (const p of pets) p.parts = parts.get(p.id);
  for (const n of npcs) n.parts = npcParts.get(n.id);
  if (!game) problems.push('content/game.json is missing');
  if (game) problems.push(...crossCheck(game, [...worlds.values()], pets));
  // Every asset path must name a real file under assets/.
  const check = (file: string, paths: string[]) => {
    for (const path of paths) if (!urlByPath.has(path)) problems.push(`${file}: no such asset "assets/${path}"`);
  };
  if (game) check('content/game.json', gameAssetPaths(game));
  for (const w of worlds.values()) check(`content/worlds/${w.id}/world.json`, worldAssetPaths(w));
  for (const p of pets) check(`content/pets/${p.id}/pet.json`, petAssetPaths(p));
  for (const n of npcs) check(`content/npcs/${n.id}/npc.json`, npcAssetPaths(n));
  problems.push(...npcProblems([...worlds.values()], npcs, [...dialogues.values()], pets));
  if (problems.length) throw new Error(`Content problems:\n${problems.join('\n')}`);
  pets.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  return { game: game!, worlds, pets, npcs, dialogues, petDialogues };
}

export type { WorldContent };

const CONTENT = load();

export const GAME: GameContent = CONTENT.game;

// Every world, in world order (world.json `order`).
export function allWorlds(): WorldContent[] {
  return sortWorlds([...CONTENT.worlds.values()]);
}

export function worldContent(id: string = GAME.startWorld): WorldContent {
  const w = CONTENT.worlds.get(id);
  if (!w) throw new Error(`No world "${id}" in content/worlds`);
  return w;
}

// The world in play: a run makes the player's selected world active
// (worldSelectionStore.ts); a test-play or the World Generator makes the world it
// works on active, so its art, tiers, and effects are the ones drawn.
let activeWorldId = GAME.startWorld;

export function currentWorld(): WorldContent {
  return worldContent(activeWorldId);
}

export function setActiveWorld(id: string): void {
  worldContent(id); // throws for an unknown world
  activeWorldId = id;
}

export function npcContent(id: string): NpcContent | undefined {
  return CONTENT.npcs.find((n) => n.id === id);
}

export function petDialogue(petId: string): PetDialogueContent | undefined {
  return CONTENT.petDialogues.get(petId);
}

export function worldDialogue(worldId: string): DialogueContent | undefined {
  return CONTENT.dialogues.get(worldId);
}

// Pets in selection order.
export function allPets(): readonly PetContent[] {
  return CONTENT.pets;
}

export function petIds(): string[] {
  return CONTENT.pets.map((p) => p.id);
}

export function petContent(id: string): PetContent {
  const p = CONTENT.pets.find((x) => x.id === id);
  if (!p) throw new Error(`No pet "${id}" in content/pets`);
  return p;
}

export function isPetId(value: unknown): value is string {
  return typeof value === 'string' && CONTENT.pets.some((p) => p.id === value);
}

// Every image under assets/, by its path there (the World Builder's asset picker).
export function assetPaths(): string[] {
  return Object.keys(ASSET_URLS)
    .map((key) => key.slice(ASSET_PREFIX.length))
    .sort();
}

export function assetUrl(path: string): string {
  const url = urlByPath.get(path);
  if (!url) throw new Error(`No such asset "assets/${path}"`);
  return url;
}

// Phaser texture key for an asset path (the same image is loaded once).
export function textureKey(path: string): string {
  return `asset:${path}`;
}

// Queue an image for loading unless its texture already exists (call in preload). `smaller`
// (phones only) loads the smaller copy of a big sheet when the build made one
// (tools/ios_assets.py shrink; the texture keeps its original size, ui/shrinkTexture.ts). Give it
// only for art drawn whole or by frame boxes, or cropped by code that multiplies by sourceScale.
export function loadImage(scene: Phaser.Scene, path: string, smaller = false): string {
  const key = textureKey(path);
  if (!scene.textures.exists(key)) {
    const small = smaller && textureShrinkOn() ? smallArt.get(path) : undefined;
    scene.load.image(key, small ? small.url : assetUrl(path));
    if (small) restoreSizeWhenLoaded(scene, key, small.width, small.height);
  }
  return key;
}
