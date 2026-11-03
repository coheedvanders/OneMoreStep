import Phaser from 'phaser';
import { adsEnabled, hideBanner, showBanner } from './ads/ads';
import { ADS } from './config/adConfig';
import { OPENING } from './config/openingConfig';
import { RUN } from './config/runConfig';
import { currentWorld, GAME, loadImage, textureKey } from './content/content';
import { getPetVisual, hasPetVisual, petAnimKey } from './pets/petAtlas';
import { getSelectedPet } from './state/petSelectionStore';
import { coverImage } from './ui/coverImage';
import { LOGO_DISPLAY_KEY } from './ui/logo';
import { safeAreaInsets } from './ui/safeArea';

// Log every failed asset load with its key and URL so missing art is never silent.
export function reportLoadErrors(scene: Phaser.Scene): void {
  scene.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file: Phaser.Loader.File) => {
    console.error(`Failed to load asset "${file.key}" from ${file.url}`);
  });
}

const PLATFORM_KEY = 'loading-platform';
export const TREAT_KEY = 'loading-treat';
const DEPTH = 100000;

// Queue the art the loading screen needs of its own (call once, at the game's start).
export function loadLoadingArt(scene: Phaser.Scene): void {
  loadImage(scene, currentWorld().platforms.standard.image);
  loadImage(scene, GAME.items.treat.image);
}

// Cut that art small and free the big sources (the run loads them again when it needs them).
export function prepareLoadingArt(scene: Phaser.Scene): void {
  const { platform, treat } = OPENING.loading;
  const { image, bbox } = currentWorld().platforms.standard;
  bake(scene, PLATFORM_KEY, image, bbox, platform.bakeWidth);
  bake(scene, TREAT_KEY, GAME.items.treat.image, GAME.items.treat.frames[0], treat.bakeWidth);
}

function bake(scene: Phaser.Scene, key: string, image: string, box: readonly number[], width: number): void {
  const sourceKey = textureKey(image);
  if (scene.textures.exists(key) || !scene.textures.exists(sourceKey)) return;
  const source = scene.textures.get(sourceKey).getSourceImage() as HTMLImageElement;
  const [x0, y0, x1, y1] = box;
  const canvas = scene.textures.createCanvas(key, width, Math.round((width * (y1 - y0)) / (x1 - x0)));
  if (!canvas) return;
  const ctx = canvas.getContext();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, x0, y0, x1 - x0, y1 - y0, 0, 0, canvas.width, canvas.height);
  canvas.refresh();
  scene.textures.remove(sourceKey);
}

// The loading screen, the Trail Walk (owner, 2026-11-03; GAME_DESIGN §10). Call in a scene's
// preload: when the scene has files to load, it covers the scene with the home tree, and the
// selected pet walks along a platform as the files load, eating treats, with the percent and
// the game's tips. A tap makes the pet hop, for fun only. It goes when the last file is in.
// Nothing shows when everything is already loaded (Phaser skips loading then). Each piece of
// art shows only if it is already in memory: before pet selection a treat rolls in the pet's
// place, and the first load of all has just a plain colour and the percent. Visual only: the
// walk follows the loader's progress and touches nothing else. Look and wording: OPENING.loading.
export function showLoading(scene: Phaser.Scene): void {
  const cfg = OPENING.loading;
  const { fontFamily, titleColor, titleStroke } = OPENING.text;
  scene.load.once(Phaser.Loader.Events.START, (loader: Phaser.Loader.LoaderPlugin) => {
    const { width, height } = scene.scale;
    const scale = Math.min(width, (height * 9) / 16) / 720;
    const withBanner = adsEnabled && loader.list.size >= cfg.bannerFromFiles;
    if (withBanner) showBanner();
    // The tip and the trail keep above the banner.
    const room = height - (withBanner ? ADS.bannerRoomPx * scene.scale.displayScale.y : 0);
    const parts: (Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth)[] = [];
    const add = <T extends (typeof parts)[number]>(o: T): T => {
      o.setScrollFactor(0).setDepth(DEPTH);
      parts.push(o);
      return o;
    };
    const textStyle = (size: number): Phaser.Types.GameObjects.Text.TextStyle => ({ fontFamily, fontStyle: 'bold', fontSize: `${Math.round(size * scale)}px`, color: titleColor, stroke: titleStroke, strokeThickness: Math.round(6 * scale) });

    const home = textureKey(GAME.opening.home.image);
    if (scene.textures.exists(home)) {
      coverImage(add(scene.add.image(0, 0, home)), width, height);
      add(scene.add.rectangle(0, 0, width, height, cfg.shade, cfg.artShadeAlpha).setOrigin(0));
    } else {
      add(scene.add.rectangle(0, 0, width, height, cfg.shade, 1).setOrigin(0));
    }
    if (scene.textures.exists(LOGO_DISPLAY_KEY)) {
      const logo = add(scene.add.image(width / 2, safeAreaInsets(scene.scale).top + cfg.logo.top * scale, LOGO_DISPLAY_KEY).setOrigin(0.5, 0));
      logo.setScale((cfg.logo.width * scale) / logo.width);
    }

    // The tip, on a card.
    const tipY = room * cfg.tip.centerOfHeight;
    const card = add(scene.add.graphics());
    const tipText = add(
      scene.add
        .text(width / 2, tipY, '', { fontFamily, fontStyle: 'bold', fontSize: `${Math.round(cfg.tip.fontSize * scale)}px`, color: cfg.tip.color, align: 'center', wordWrap: { width: Math.min(cfg.tip.maxWidth * scale, width - 80 * scale) } })
        .setOrigin(0.5),
    );
    let tipIndex = Math.floor(Math.random() * cfg.tipIds.length);
    const showTip = () => {
      tipText.setText(RUN.copy.tips[cfg.tipIds[tipIndex % cfg.tipIds.length]]());
      const w = tipText.width + cfg.tip.padding * 2 * scale;
      const h = tipText.height + cfg.tip.padding * 2 * scale;
      const r = cfg.tip.radius * scale;
      card.clear();
      card.fillStyle(cfg.tip.fill, 1).fillRoundedRect(width / 2 - w / 2, tipY - h / 2, w, h, r);
      card.lineStyle(Math.max(2, 4 * scale), cfg.tip.edge, 1).strokeRoundedRect(width / 2 - w / 2, tipY - h / 2, w, h, r);
    };
    showTip();

    // The trail: a platform with treats along it, and the pet (or a rolling treat) walking it.
    const platformTop = room * cfg.platform.topOfHeight;
    const platformW = Math.min(cfg.platform.width * scale, width - 40 * scale);
    const std = currentWorld().platforms.standard;
    const sourceScale = platformW / (std.bbox[2] - std.bbox[0]);
    const trailLeft = width / 2 - platformW / 2 + (std.surfaceX[0] - std.bbox[0]) * sourceScale;
    const trailWidth = (std.surfaceX[1] - std.surfaceX[0]) * sourceScale;
    const feetY = platformTop + (std.walkableTop - std.bbox[1]) * sourceScale;
    let belowTrail = platformTop;
    if (scene.textures.exists(PLATFORM_KEY)) {
      const platform = add(scene.add.image(width / 2, platformTop, PLATFORM_KEY).setOrigin(0.5, 0));
      platform.setScale(platformW / platform.width);
      belowTrail = platformTop + platform.displayHeight;
    }
    const treatW = cfg.treat.width * scale;
    const treats: { x: number; image: Phaser.GameObjects.Image }[] = [];
    let walker: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite | null = null;
    let walkerRolls = false;
    const pet = getSelectedPet();
    if (hasPetVisual(scene, pet)) {
      const visual = getPetVisual(scene, pet);
      const sprite = add(scene.add.sprite(trailLeft, feetY, visual.textureKey));
      sprite.setOrigin(visual.originX, visual.originY).setScale(visual.spriteScale * scale);
      sprite.play(petAnimKey(pet, 'walk'));
      walker = sprite;
    } else if (scene.textures.exists(TREAT_KEY)) {
      const rolling = add(scene.add.image(trailLeft, feetY - treatW / 2, TREAT_KEY));
      rolling.setScale(treatW / rolling.width);
      walker = rolling;
      walkerRolls = true;
    }
    if (walker && !walkerRolls && scene.textures.exists(TREAT_KEY)) {
      for (let i = 0; i < cfg.treat.count; i++) {
        const at = cfg.treat.firstAt + ((cfg.treat.lastAt - cfg.treat.firstAt) * i) / Math.max(1, cfg.treat.count - 1);
        const x = trailLeft + trailWidth * at;
        const image = add(scene.add.image(x, feetY - cfg.treat.above * scale, TREAT_KEY));
        image.setScale(treatW / image.width);
        scene.tweens.add({ targets: image, y: image.y - cfg.treat.bobPx * scale, duration: cfg.treat.bobMs, delay: i * 120, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
        treats.push({ x, image });
      }
    }
    const restY = walker?.y ?? 0;

    const percent = add(scene.add.text(width / 2, belowTrail + cfg.percent.gap * scale, '', textStyle(cfg.percent.fontSize)).setOrigin(0.5, 0));
    if (walker) add(scene.add.text(width / 2, percent.y + percent.height + cfg.hint.gap * scale, cfg.hint.text, textStyle(cfg.hint.fontSize)).setOrigin(0.5, 0));

    let target = 0;
    let shown = 0;
    let tipMs = 0;
    let hopping = false;
    const showPercent = () => percent.setText(target >= 1 ? cfg.finishing : cfg.percent.text.replace('{percent}', String(Math.round(target * 100))));
    showPercent();
    const onProgress = (value: number) => {
      target = value;
      showPercent();
    };
    const hop = () => {
      if (!walker || hopping) return;
      hopping = true;
      scene.tweens.add({ targets: walker, y: restY - cfg.hop.px * scale, duration: cfg.hop.ms, yoyo: true, ease: 'Sine.Out', onComplete: () => (hopping = false) });
    };
    // The walker keeps to a walking pace, so a jump in progress doesn't teleport it.
    const onUpdate = (_time: number, delta: number) => {
      shown = Math.min(target, shown + (cfg.walkPerSecond * delta) / 1000);
      if (walker) {
        walker.x = trailLeft + trailWidth * shown;
        if (walkerRolls) walker.rotation += (cfg.rollPerSecond * delta) / 1000;
      }
      for (let i = treats.length - 1; i >= 0; i--) {
        if (walker && walker.x < treats[i].x) continue;
        const { image } = treats[i];
        treats.splice(i, 1);
        scene.tweens.killTweensOf(image);
        scene.tweens.add({ targets: image, scale: image.scale * cfg.treat.eatGrow, alpha: 0, duration: cfg.treat.eatMs });
      }
      tipMs += delta;
      if (tipMs >= cfg.tipMs) {
        tipMs = 0;
        tipIndex++;
        showTip();
      }
    };
    loader.on(Phaser.Loader.Events.PROGRESS, onProgress);
    scene.input.on(Phaser.Input.Events.POINTER_DOWN, hop);
    scene.events.on(Phaser.Scenes.Events.UPDATE, onUpdate);
    const finish = () => {
      if (withBanner) hideBanner();
      loader.off(Phaser.Loader.Events.PROGRESS, onProgress);
      loader.off(Phaser.Loader.Events.COMPLETE, finish);
      scene.input.off(Phaser.Input.Events.POINTER_DOWN, hop);
      scene.events.off(Phaser.Scenes.Events.UPDATE, onUpdate);
      scene.events.off(Phaser.Scenes.Events.SHUTDOWN, finish);
      for (const o of parts) {
        scene.tweens.killTweensOf(o);
        o.destroy();
      }
    };
    loader.once(Phaser.Loader.Events.COMPLETE, finish);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, finish);
  });
}
