import Phaser from 'phaser';
import { OPENING } from './config/openingConfig';

// Log every failed asset load with its key and URL so missing art is never silent.
export function reportLoadErrors(scene: Phaser.Scene): void {
  scene.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file: Phaser.Loader.File) => {
    console.error(`Failed to load asset "${file.key}" from ${file.url}`);
  });
}

// The loading screen (owner, 2026-10-27: a preloader on every screen with the real-time
// status of what is being loaded). Call in a scene's preload: when the scene has files to
// load, a screen-fixed shade covers it with LOADING, a bar filling with the loader's
// progress, and the file being loaded with how many are done; it goes when the last file
// is in. Nothing shows when everything is already loaded (Phaser skips loading then).
// Drawn with the scene's own objects, so it needs no art. Look and wording: OPENING.loading.
export function showLoading(scene: Phaser.Scene): void {
  const cfg = OPENING.loading;
  const { fontFamily } = OPENING.text;
  scene.load.once(Phaser.Loader.Events.START, (loader: Phaser.Loader.LoaderPlugin) => {
    const { width, height } = scene.scale;
    const scale = Math.min(width, (height * 9) / 16) / 720;
    const bar = cfg.bar;
    const shade = scene.add.rectangle(0, 0, width, height, cfg.shade, cfg.shadeAlpha).setOrigin(0);
    const title = scene.add
      .text(width / 2, height / 2 - 70 * scale, cfg.title, { fontFamily, fontStyle: 'bold', fontSize: `${Math.round(56 * scale)}px`, color: OPENING.text.titleColor, stroke: OPENING.text.titleStroke, strokeThickness: Math.round(8 * scale) })
      .setOrigin(0.5);
    const g = scene.add.graphics();
    const status = scene.add
      .text(width / 2, height / 2 + 60 * scale, '', { fontFamily, fontStyle: 'bold', fontSize: `${Math.round(24 * scale)}px`, color: '#e6efe9', align: 'center', wordWrap: { width: width - 40 } })
      .setOrigin(0.5, 0);
    const parts: (Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth)[] = [shade, title, g, status];
    for (const o of parts) o.setScrollFactor(0).setDepth(100000);
    const bw = Math.min(bar.width * scale, width - 60);
    const bh = bar.height * scale;
    const draw = (value: number) => {
      const x = width / 2 - bw / 2;
      const y = height / 2 - bh / 2;
      g.clear();
      g.fillStyle(bar.back, 1).fillRoundedRect(x, y, bw, bh, bh / 2);
      if (value > 0) g.fillStyle(bar.fill, 1).fillRoundedRect(x, y, Math.max(bh, bw * value), bh, bh / 2);
      g.lineStyle(Math.max(2, 4 * scale), bar.edge, 1).strokeRoundedRect(x, y, bw, bh, bh / 2);
    };
    // The file seen downloading last, and how many are done.
    let current = '';
    const show = () => {
      const done = loader.totalComplete + loader.totalFailed;
      const total = Math.max(done, loader.totalToLoad);
      status.setText(current ? cfg.status.replace('{done}', String(done)).replace('{total}', String(total)).replace('{file}', current) : cfg.finishing);
    };
    const first = loader.list.entries[0] as Phaser.Loader.File | undefined;
    if (first) current = fileName(first);
    draw(0);
    show();
    const onProgress = (value: number) => draw(value);
    const onFile = (file: Phaser.Loader.File) => {
      current = fileName(file);
      show();
    };
    loader.on(Phaser.Loader.Events.PROGRESS, onProgress);
    loader.on(Phaser.Loader.Events.FILE_PROGRESS, onFile);
    loader.on(Phaser.Loader.Events.FILE_COMPLETE, show);
    loader.once(Phaser.Loader.Events.COMPLETE, () => {
      loader.off(Phaser.Loader.Events.PROGRESS, onProgress);
      loader.off(Phaser.Loader.Events.FILE_PROGRESS, onFile);
      loader.off(Phaser.Loader.Events.FILE_COMPLETE, show);
      for (const o of parts) o.destroy();
    });
  });
}

// A file's name for the status line: the asset's file name (its key is `asset:<path>`).
function fileName(file: Phaser.Loader.File): string {
  const key = String(file.key);
  const path = key.includes(':') ? key.slice(key.indexOf(':') + 1) : key;
  return path.slice(path.lastIndexOf('/') + 1);
}
