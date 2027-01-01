import Phaser from 'phaser';
import { PET_BODY } from '../config/petConfig';
import { allPets, petContent, textureKey } from '../content/content';
import type { PetParts } from '../../../shared/src/content/schema';
import { frontRig, landing, mix, sidePose, sideRig, type Pose, type Rig } from './partsRig';
import { getPetVisual, petDisplayScale } from './petAtlas';
import type { PetId } from './petIds';

// Draws the pets that have parts (content/pets/<id>/parts.json) over their own sprites,
// on every screen. The sprite still plays its animation, which says what to draw; it is
// hidden for the render only, so nothing that reads or changes it is affected.

const BLEND_S = 0.11; // one animation flows into the next

interface Drawn {
  box: Phaser.GameObjects.Container;
  images: Map<string, Phaser.GameObjects.Image>;
  parent: Phaser.GameObjects.Container | null;
  state: string;
  since: number;
  landed: number; // when it last came down from a jump
  last: Pose | null;
  from: Pose | null;
}

type Sprite = Phaser.GameObjects.Sprite;

export function drawPetParts(game: Phaser.Game): void {
  const drawn = new Map<Sprite, Drawn>();
  let hidden: Sprite[] = [];
  // Animation keys are `<pet>-<state>` (petAtlas.petAnimKey).
  const owners = allPets().filter((p) => p.parts).map((p) => p.id);
  if (!owners.length) return;

  const found = (list: readonly Phaser.GameObjects.GameObject[], out: [Sprite, PetId, string][]) => {
    for (const o of list) {
      if (o instanceof Phaser.GameObjects.Container) found(o.list, out);
      else if (o instanceof Phaser.GameObjects.Sprite && o.visible) {
        const key = o.anims.currentAnim?.key;
        const pet = key && owners.find((id) => key.startsWith(`${id}-`));
        if (pet) out.push([o, pet, key.slice(pet.length + 1)]);
      }
    }
    return out;
  };

  const build = (sprite: Sprite, parts: PetParts): Drawn => {
    const scene = sprite.scene;
    const key = textureKey(parts.image);
    const texture = scene.textures.get(key);
    const box = scene.add.container(0, 0);
    const images = new Map<string, Phaser.GameObjects.Image>();
    for (const name of [...parts.side.order, ...(parts.front?.order ?? [])]) {
      const at = parts.parts[name];
      if (!texture.has(name)) texture.add(name, 0, at.x, at.y, at.w, at.h);
      const image = scene.add.image(0, 0, key, name);
      box.add(image);
      images.set(name, image);
    }
    const parent = sprite.parentContainer;
    if (parent) parent.addAt(box, parent.getIndex(sprite) + 1);
    else scene.children.moveAbove(box as Phaser.GameObjects.GameObject, sprite);
    return { box, images, parent, state: '', since: 0, landed: -1, last: null, from: null };
  };

  const draw = (sprite: Sprite, pet: PetId, state: string) => {
    const parts = petContent(pet).parts!;
    let d = drawn.get(sprite);
    // A scene restart or a move to another container needs a new one.
    if (d && (!d.box.scene || d.parent !== sprite.parentContainer)) {
      d.box.destroy();
      d = undefined;
    }
    if (!d) drawn.set(sprite, (d = build(sprite, parts)));
    const now = sprite.scene.time.now / 1000;
    if (state !== d.state) {
      if ((d.state === 'fall' || d.state === 'apex') && (state === 'idle' || state === 'walk')) d.landed = now;
      d.state = state;
      d.since = now;
      d.from = d.last;
    }
    const s = now - d.since;

    const displayScale = petDisplayScale(pet);
    const refToGame = displayScale / parts.refPxPerSourcePx;
    const view = state === 'select' && parts.front ? parts.front : parts.side;
    let rig: Rig;
    let squashX = 1;
    let squashY = 1;
    if (view === parts.front) {
      d.last = null;
      // A paused card (the pet not selected) holds the first pose.
      ({ rig, sx: squashX, sy: squashY } = frontRig(sprite.anims.isPlaying ? s : 0, parts.front));
    } else {
      let pose = sidePose(state, s, parts.side);
      if (d.from && s < BLEND_S) pose = mix(d.from, pose, Phaser.Math.Easing.Sine.InOut(s / BLEND_S));
      d.last = pose;
      rig = sideRig(pose, parts.side, PET_BODY.width / 2 / refToGame);
      // Stretch and squash keep the feet where they are.
      const stretch = pose.stretch + (d.landed < 0 ? 0 : landing(now - d.landed));
      squashY = 1 + stretch;
      squashX = 1 - 0.6 * stretch;
    }

    // The sprite may be scaled by a screen or squashed by a landing; follow it.
    const visual = getPetVisual(sprite.scene, pet);
    const own = visual.extra && sprite.texture.key === visual.extra.textureKey ? visual.extra : visual;
    const scale = refToGame / parts.pxPerRefPx / own.spriteScale;
    d.box
      .setVisible(true)
      .setPosition(sprite.x, sprite.y)
      .setScale(sprite.scaleX * scale * squashX * (sprite.flipX ? -1 : 1), sprite.scaleY * scale * squashY)
      .setRotation(sprite.rotation)
      .setAlpha(sprite.alpha)
      .setDepth(sprite.depth)
      .setScrollFactor(sprite.scrollFactorX, sprite.scrollFactorY);
    if (sprite.mask) d.box.setMask(sprite.mask);
    for (const [name, image] of d.images) {
      const placed = rig[name];
      image.setVisible(!!placed);
      if (!placed) continue;
      const at = parts.parts[name];
      image
        .setOrigin(((placed.joint.x - at.left) * parts.pxPerRefPx) / at.w, ((placed.joint.y - at.top) * parts.pxPerRefPx) / at.h)
        .setPosition((placed.at.x - view.pivot.x) * parts.pxPerRefPx, (placed.at.y - view.pivot.y) * parts.pxPerRefPx)
        .setAngle(placed.angle)
        .setScale(1, placed.sy ?? 1)
        .setScrollFactor(sprite.scrollFactorX, sprite.scrollFactorY);
      if (sprite.isTinted) image.setTint(sprite.tintTopLeft);
      else image.clearTint();
    }
  };

  game.events.on(Phaser.Core.Events.PRE_RENDER, () => {
    const seen = new Set<Sprite>();
    for (const scene of game.scene.getScenes(false)) {
      if (!scene.sys.settings.visible) continue;
      for (const [sprite, pet, state] of found(scene.children.list, [])) {
        // A state the pet draws from its own frames: the sprite shows as it is.
        if (petContent(pet).parts!.framed?.includes(state)) {
          const d = drawn.get(sprite);
          if (d) Object.assign(d, { state, last: null, from: null });
          continue;
        }
        draw(sprite, pet, state);
        seen.add(sprite);
      }
    }
    for (const [sprite, d] of drawn) {
      if (seen.has(sprite)) continue;
      if (!sprite.scene || !d.box.scene) {
        d.box.destroy();
        drawn.delete(sprite);
      } else d.box.setVisible(false);
    }
    hidden = [...seen];
    for (const sprite of hidden) sprite.visible = false;
  });
  game.events.on(Phaser.Core.Events.POST_RENDER, () => {
    for (const sprite of hidden) sprite.visible = true;
    hidden = [];
  });
}
