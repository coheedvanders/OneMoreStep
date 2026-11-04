import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  AURA_STAGES,
  crossCheck,
  gameAssetPaths,
  petAssetPaths,
  pictureChoices,
  pictureCrop,
  profilePictureOf,
  randomProfilePicture,
  validateGame,
  npcAssetPaths,
  npcProblems,
  validateDialogue,
  validateNpc,
  validatePet,
  validatePetDialogue,
  validateWorld,
  worldAssetPaths,
  type PetContent,
  type Rect,
  type WorldContent,
} from '../shared/src/content/schema.ts';
import { fallLineProblems } from '../shared/src/levels/fallLines.ts';
import { CLIMB_TYPES, climbFileName, climbTypeOf, CLIMBS_PER_WORLD, planLength, planProblems, type Climb } from '../shared/src/levels/climb.ts';

// Every content file (content/**), checked the way the game loads it, plus what only
// the files on disk can tell: the assets exist and frame boxes fit their images.

const root = new URL('../', import.meta.url);
const read = (path: string): unknown => JSON.parse(readFileSync(new URL(path, root), 'utf8'));
const dirs = (path: string) => readdirSync(new URL(path, root), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);

const game = validateGame(read('game/content/game.json'), 'content/game.json');
const worlds: WorldContent[] = dirs('game/content/worlds/').map((id) => validateWorld(read(`game/content/worlds/${id}/world.json`), `content/worlds/${id}/world.json`));
const pets: PetContent[] = dirs('game/content/pets/').map((id) => validatePet(read(`game/content/pets/${id}/pet.json`), `content/pets/${id}/pet.json`));

// Width and height of a PNG, from its IHDR chunk.
function pngSize(path: string): [number, number] {
  const b = readFileSync(new URL(`assets/${path}`, root));
  assert.equal(b.toString('ascii', 12, 16), 'IHDR', `${path} is not a PNG`);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

function assertBoxesFit(path: string, boxes: readonly Rect[], label: string): void {
  if (!path.endsWith('.png')) return;
  const [w, h] = pngSize(path);
  boxes.forEach(([x0, y0, x1, y1], i) => assert.ok(x0 >= 0 && y0 >= 0 && x1 <= w && y1 <= h, `${label} box ${i + 1} [${x0}, ${y0}, ${x1}, ${y1}] is outside ${path} (${w} × ${h})`));
}

test('content files validate, and ids match their folders', () => {
  assert.ok(worlds.length >= 1 && pets.length >= 1);
  for (const id of dirs('game/content/worlds/')) assert.equal(worlds.find((w) => w.id === id)?.id, id, `content/worlds/${id}: world.json id should be "${id}"`);
  for (const id of dirs('game/content/pets/')) assert.equal(pets.find((p) => p.id === id)?.id, id, `content/pets/${id}: pet.json id should be "${id}"`);
  assert.deepEqual(crossCheck(game, worlds, pets), []);
});

test('the shop limits per climb: ultimate 4, mana 6, double jump 25', () => {
  const items = worlds.find((w) => w.id === 'the-sprout-trail')?.store?.items ?? [];
  assert.deepEqual(Object.fromEntries(items.map((item) => [item.id, item.limit])), { mana: 6, doubleJump: 25, ultimate: 4 });
});

test('profile pictures: names the API accepts, and boxes that fit where there are boxes', () => {
  const names = Object.keys(game.profilePictures).sort();
  assert.ok(names.length > 0);
  for (const name of names) {
    assert.ok(name.length <= 64 && !/[,/\\:]/.test(name), name);
    const { image, box } = game.profilePictures[name];
    if (!box) continue;
    assertBoxesFit(image, [box], `profilePictures.${name}`);
    assert.equal(box[2] - box[0], box[3] - box[1], `profilePictures.${name} should be square`);
  }
});

test('profile pictures: a file in the folder is {name}-{increment}.jpg, listed under that name', () => {
  const withEntry = (name: string, picture: object) => {
    const g = JSON.parse(JSON.stringify(read('game/content/game.json')));
    g.profilePictures[name] = picture;
    return g;
  };
  assert.throws(() => validateGame(withEntry('choco-9', { image: 'profile-pictures/choco-2.jpg' }), 'broken.json'), /profilePictures\.choco-9\.image/);
  assert.throws(() => validateGame(withEntry('choco', { image: 'profile-pictures/choco.jpg' }), 'broken.json'), /profilePictures\.choco/);
  assert.throws(() => validateGame(withEntry('choco-9', { image: 'profile-pictures/choco-9.png' }), 'broken.json'), /profilePictures\.choco-9\.image/);
  assert.throws(() => validateGame(withEntry('choco-9', { image: 'pets/choco/choco-idle.png' }), 'broken.json'), /profilePictures\.choco-9\.box/);
});

test('profile pictures: drawn from the box, or the largest centred square', () => {
  assert.deepEqual(pictureCrop({ image: 'x', box: [1, 2, 3, 4] }, 100, 100), [1, 2, 3, 4]);
  assert.deepEqual(pictureCrop({ image: 'x' }, 300, 300), [0, 0, 300, 300]);
  assert.deepEqual(pictureCrop({ image: 'x' }, 400, 200), [100, 0, 300, 200]);
  assert.deepEqual(pictureCrop({ image: 'x' }, 200, 401), [0, 100, 200, 300]);
});

test('profile pictures: an exact, case-sensitive key into the map, or nothing', () => {
  const { profilePictures: map } = game;
  assert.equal(profilePictureOf(map, 'choco-1'), map['choco-1']);
  for (const ref of [null, undefined, '', 'choco', 'Choco-1', 'CHOCO-1', 'choco-1 ', 'pawquake', 'constructor', '__proto__', 'toString', '../choco']) assert.equal(profilePictureOf(map, ref), null, String(ref));
});

test('profile pictures: a new player gets any name in the map, or none from an empty map', () => {
  const { profilePictures: map } = game;
  const names = Object.keys(map);
  assert.equal(randomProfilePicture(map, () => 0), names[0]);
  assert.equal(randomProfilePicture(map, () => 0.999999), names[names.length - 1]);
  assert.equal(randomProfilePicture({}, () => 0.5), null);
});

test('profile pictures: the chooser offers every name, marking only an exact match', () => {
  const { profilePictures: map } = game;
  const names = Object.keys(map);
  assert.deepEqual(pictureChoices(map, 'boba-1').map((c) => c.name), names);
  assert.deepEqual(pictureChoices(map, 'boba-1').filter((c) => c.current).map((c) => c.name), ['boba-1']);
  for (const ref of [null, undefined, '', 'Boba-1', 'pawquake', 'constructor']) assert.ok(pictureChoices(map, ref).every((c) => !c.current), String(ref));
});

test('profile pictures: a name the API would refuse, a bad box or a bad colour fails validation', () => {
  const copy = () => JSON.parse(JSON.stringify(game));
  const picture = { image: 'pets/choco/choco-idle.png', box: [0, 0, 10, 10], background: '#ffffff' };
  for (const name of ['a,b', 'a/b', 'a\\b', 'a:b', 'x'.repeat(65)]) {
    const g = copy();
    g.profilePictures[name] = picture;
    assert.throws(() => validateGame(g, 'broken.json'), /profilePictures/, name);
  }
  const several = copy();
  several.profilePictures['choco-2'] = picture; // a character can have several pictures
  assert.equal(profilePictureOf(validateGame(several, 'several.json').profilePictures, 'choco-2'), picture);
  const box = copy();
  box.profilePictures['choco-1'].box = [1, 2];
  assert.throws(() => validateGame(box, 'broken.json'), /profilePictures\.choco-1\.box/);
  const colour = copy();
  colour.profilePictures['choco-1'].background = 'red';
  assert.throws(() => validateGame(colour, 'broken.json'), /profilePictures\.choco-1\.background/);
  const none = copy();
  delete none.profilePictures;
  assert.throws(() => validateGame(none, 'broken.json'), /profilePictures/);
});

test('dialogue validates, belongs to its world, and every pet speaks', () => {
  for (const w of worlds) {
    const path = `game/content/worlds/${w.id}/dialogue.json`;
    if (!existsSync(new URL(path, root))) continue;
    const d = validateDialogue(read(path), path);
    assert.equal(d.world, w.id);
    for (const pet of pets) assert.equal(d.speakers[pet.id]?.kind, 'pet', `${path}: ${pet.id}`);
  }
});

test('every assets/npc folder with a standing sheet has its npc.json, and every name resolves', () => {
  const folders = dirs('assets/npc/').filter((id) => existsSync(new URL(`assets/npc/${id}/${id}-standing.png`, root)));
  assert.ok(folders.length >= 1);
  const npcs = dirs('game/content/npcs/').map((id) => validateNpc(read(`game/content/npcs/${id}/npc.json`), `content/npcs/${id}/npc.json`));
  for (const id of folders) assert.ok(npcs.some((n) => n.id === id), `no game/content/npcs/${id}/npc.json`);
  for (const n of npcs) for (const p of npcAssetPaths(n)) assert.ok(existsSync(new URL(`assets/${p}`, root)), p);
  const dialogues = worlds.flatMap((w) => {
    const path = `game/content/worlds/${w.id}/dialogue.json`;
    return existsSync(new URL(path, root)) ? [validateDialogue(read(path), path)] : [];
  });
  assert.deepEqual(npcProblems(worlds, npcs, dialogues, pets), []);
});

test('every pet and NPC has a short description for the atlas', () => {
  const npcs = dirs('game/content/npcs/').map((id) => validateNpc(read(`game/content/npcs/${id}/npc.json`), id));
  for (const c of [...pets, ...npcs]) {
    assert.ok(c.description && c.description.length <= 125, `${c.id}: ${c.description?.length}`);
  }
});

test('every pet has its own reward and momentum lines', () => {
  for (const pet of pets) {
    const path = `game/content/pets/${pet.id}/dialogue.json`;
    assert.equal(validatePetDialogue(read(path), path).pet, pet.id);
  }
});

test('every asset a content file names exists under assets/', () => {
  const missing: string[] = [];
  const check = (file: string, paths: string[]) => {
    for (const p of paths) if (!existsSync(new URL(`assets/${p}`, root))) missing.push(`${file}: assets/${p}`);
  };
  check('content/game.json', gameAssetPaths(game));
  for (const w of worlds) check(`content/worlds/${w.id}/world.json`, worldAssetPaths(w));
  for (const p of pets) check(`content/pets/${p.id}/pet.json`, petAssetPaths(p));
  assert.deepEqual(missing, []);
});

test('frame boxes fit inside their images', () => {
  assertBoxesFit(game.opening.home.logo.image, [game.opening.home.logo.visibleBox], 'logo');
  for (const p of pets) for (const [name, sheet] of Object.entries(p.sheets)) assertBoxesFit(sheet.image, sheet.frames, `${p.id} ${name}`);
  for (const p of pets) if (p.skillArt) assertBoxesFit(p.skillArt.image, [p.skillArt.box], `${p.id} skillArt`);
  for (const p of pets) if (p.ultimateArt) assertBoxesFit(p.ultimateArt.image, p.ultimateArt.frames, `${p.id} ultimateArt`);
  for (const w of worlds) {
    const pl = w.platforms;
    assertBoxesFit(pl.standard.image, [pl.standard.bbox], `${w.id} standard`);
    assertBoxesFit(pl.moving.image, [pl.moving.bbox], `${w.id} moving`);
    assertBoxesFit(pl.bouncy.image, pl.bouncy.frames, `${w.id} bouncy`);
    assertBoxesFit(pl.temporary.image, pl.temporary.frames, `${w.id} temporary`);
    assertBoxesFit(pl.wallbounce.image, [pl.wallbounce.bbox], `${w.id} wallbounce`);
    for (const [role, e] of Object.entries(w.effects)) assertBoxesFit(e!.image, e!.frames, `${w.id} ${role}`);
    if (pl.store) assertBoxesFit(pl.store.image, pl.store.frames, `${w.id} store`);
    if (w.storm) assertBoxesFit(w.storm.image, w.storm.frames, `${w.id} storm`);
    if (w.chaser) assertBoxesFit(w.chaser.image, w.chaser.frames, `${w.id} chaser`);
    if (w.atlas) assertBoxesFit(w.atlas.image, w.atlas.frames, `${w.id} atlas`);
    if (pl.sideAnchor) {
      const a = pl.sideAnchor;
      assertBoxesFit(a.image, [a.bbox], `${w.id} side-anchor`);
      assert.equal(a.solidX[0], a.bbox[0], `${w.id} side-anchor solid from its bare end`);
      assert.ok(a.solidX[1] >= a.surfaceX[1] && a.solidX[1] <= a.bbox[2], `${w.id} side-anchor solid within its art`);
    }
    if (w.pusher) assertBoxesFit(w.pusher.arm.image, [w.pusher.arm.box], `${w.id} pusher arm`);
    if (w.pusher?.base) assertBoxesFit(w.pusher.base.image, [w.pusher.base.box], `${w.id} pusher base`);
  }
  const { treat, manaFlask, doubleJump } = game.items;
  assertBoxesFit(treat.image, treat.frames, 'items.treat');
  assertBoxesFit(manaFlask.image, [manaFlask.visibleBox], 'items.manaFlask');
  assertBoxesFit(doubleJump.image, [doubleJump.visibleBox], 'items.doubleJump');
  if (game.aura) for (const stage of AURA_STAGES) assertBoxesFit(game.aura[stage].image, game.aura[stage].frames, `aura.${stage}`);
});

test('saved climbs belong to their world, use its tiers, are named by type, and number at most 10 of each type', () => {
  for (const w of worlds) {
    const folder = `game/content/worlds/${w.id}/climb/`;
    if (!existsSync(new URL(folder, root))) continue;
    const files = readdirSync(new URL(folder, root)).filter((f) => f.endsWith('.json'));
    for (const type of CLIMB_TYPES) {
      const count = files.filter((f) => f.startsWith(`${w.id}-${type}-`)).length;
      assert.ok(count <= CLIMBS_PER_WORLD, `${folder}: ${count} ${type} climbs, at most ${CLIMBS_PER_WORLD}`);
    }
    for (const file of files) {
      const climb = read(folder + file) as Climb;
      const where = folder + file;
      assert.equal(climb.version, 1, where);
      assert.equal(climb.world, w.id, `${where}: world should be "${w.id}"`);
      assert.ok(CLIMB_TYPES.includes(climbTypeOf(climb)), `${where}: type should be atlas or endless`);
      assert.equal(climbFileName(climb), file, `${where}: the file should be named <world>-<type>-<id>.json`);
      // Any of the world's tiers, the endless one too (an evenly split climb's last fifth).
      const tierIds = w.tiers.map((t) => t.id);
      for (const t of climb.plan) assert.ok(tierIds.includes(t.tier), `${where}: tier "${t.tier}" is not one of ${w.id}'s tiers`);
      assert.deepEqual(planProblems(climb.plan), [], where);
      assert.equal(climb.platforms.length, planLength(climb.plan), `${where}: platform count should match the plan`);
      for (const [i, p] of climb.platforms.entries()) if (p.store) assert.ok(p.kind === 'standard' && !p.mover && !p.mushroom, `${where}: store platform #${i + 1} should be a plain standard platform`);
      assert.deepEqual(fallLineProblems(climb.fallLines ?? []), [], `${where}: falling lines`);
      for (const [i, t] of (climb.treats ?? []).entries()) assert.ok(Number.isFinite(t.x) && t.x >= 0 && t.x <= 720 && Number.isFinite(t.h), `${where}: treats[${i}] should have x in 0–720 and a height`);
    }
  }
});

test('the validators reject broken files with the field that is wrong', () => {
  const world = structuredClone(worlds[0]) as unknown as Record<string, unknown>;
  (world.tiers as Record<string, unknown>[]).at(-1)!.endless = false;
  assert.throws(() => validateWorld(world, 'broken.json'), /tiers\[4\]\.endless/);
  // The world file itself (version 2, the owner's structure, 2026-10-26).
  const file = read('game/content/worlds/the-sprout-trail/world.json') as Record<string, any>;
  assert.equal(file.version, 2);
  const badKey = structuredClone(file);
  badKey.platform.lava = badKey.platform.standard;
  assert.throws(() => validateWorld(badKey, 'broken.json'), /platform\.lava: is not a platform type/);
  const twice = structuredClone(file);
  twice.stages[1].index = twice.stages[0].index;
  assert.throws(() => validateWorld(twice, 'broken.json'), /stages\[1\]\.index: is used twice/);
  const noCollide = structuredClone(file);
  delete noCollide.falling[0].collide_asset;
  assert.throws(() => validateWorld(noCollide, 'broken.json'), /falling\[0\]\.collide_asset/);
  const pet = structuredClone(pets[0]) as unknown as { animations: Record<string, unknown> };
  delete pet.animations.trick;
  assert.throws(() => validatePet(pet, 'broken.json'), /animations\.trick: is missing/);
  const g = structuredClone(game) as unknown as { opening: { home: { logo: { image: string } } } };
  g.opening.home.logo.image = '../outside.png';
  assert.throws(() => validateGame(g, 'broken.json'), /opening\.home\.logo\.image/);
});

// The atlas's manga story (owner, 2026-10-27): an https web address, or none.
test('an atlas story is an https web address (The Sprout Trail has its own)', () => {
  const sprout = worlds.find((w) => w.id === 'the-sprout-trail');
  assert.equal(sprout?.atlas?.story, 'https://onemorestep-adventurereader.pages.dev/adventures/1');
  const file = 'game/content/worlds/the-sprout-trail/world.json';
  const raw = () => read(file) as { atlas: Record<string, unknown> };
  for (const bad of ['http://example.com/story', 'not a link', 42, 'https://has space/x']) {
    const w = raw();
    w.atlas.story = bad;
    assert.throws(() => validateWorld(w, file), /atlas\.story/, String(bad));
  }
  const none = raw();
  delete none.atlas.story;
  assert.equal(validateWorld(none, file).atlas?.story, undefined, 'left out: no story');
});
