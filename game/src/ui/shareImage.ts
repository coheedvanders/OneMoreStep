import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { OPENING } from '../config/openingConfig';
import { RATING } from '../config/ratingConfig';
import { assetUrl, GAME, petContent } from '../content/content';
import { petPortrait } from '../pets/petAtlas';
import type { ShareCard } from '../rating/shareCard';
import { getSelectedPet } from '../state/petSelectionStore';

// The picture that goes with a shared message: a score card drawn from the game's own art
// (owner, 2027-01-02). The home picture behind, the logo, the selected pet standing on a
// cream card with the words. Drawn when SHARE is pressed; values RATING.card.

const load = (path: string): Promise<HTMLImageElement> =>
  new Promise((done, fail) => {
    const image = new Image();
    image.onload = () => done(image);
    image.onerror = () => fail(new Error(`no picture ${path}`));
    image.src = assetUrl(path);
  });

export async function drawShareCard(card: ShareCard): Promise<HTMLCanvasElement> {
  const { width, height, logo, panel, pet, lines } = RATING.card;
  const petId = getSelectedPet();
  const { sheets, animations } = petContent(petId);
  const pose = animations.select ?? animations.celebrate ?? animations.idle;
  const [background, title, sheet] = await Promise.all([load(GAME.opening.home.image), load(GAME.opening.home.logo.image), load(sheets[pose.sheet].image), document.fonts.ready]);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  ctx.imageSmoothingQuality = 'high';

  const cover = Math.max(width / background.width, height / background.height);
  ctx.drawImage(background, (width - background.width * cover) / 2, (height - background.height * cover) / 2, background.width * cover, background.height * cover);

  const [x0, y0, x1, y1] = GAME.opening.home.logo.visibleBox;
  const logoScale = logo.width / (x1 - x0);
  ctx.drawImage(title, x0, y0, x1 - x0, y1 - y0, (width - logo.width) / 2, logo.y, logo.width, (y1 - y0) * logoScale);

  const left = (width - panel.width) / 2;
  // Rounded by hand: roundRect arrived in iOS 16, and the app runs on 15.
  const right = left + panel.width;
  const bottom = panel.y + panel.height;
  ctx.beginPath();
  ctx.moveTo(left + panel.radius, panel.y);
  ctx.arcTo(right, panel.y, right, bottom, panel.radius);
  ctx.arcTo(right, bottom, left, bottom, panel.radius);
  ctx.arcTo(left, bottom, left, panel.y, panel.radius);
  ctx.arcTo(left, panel.y, right, panel.y, panel.radius);
  ctx.closePath();
  ctx.fillStyle = panel.fill;
  ctx.fill();
  ctx.lineWidth = panel.border;
  ctx.strokeStyle = panel.stroke;
  ctx.stroke();

  const portrait = petPortrait(sheet, petId, pose.sheet, pose.frames[0]);
  const fit = Math.min(pet.height / portrait.height, pet.width / portrait.width);
  ctx.drawImage(portrait, (width - portrait.width * fit) / 2, panel.y + pet.overlap - portrait.height * fit, portrait.width * fit, portrait.height * fit);

  // The lines there are, shared out evenly down the card.
  const rows: { text: string; size: number; color: string }[] = [{ text: card.title, ...lines.title }];
  if (card.floors !== null) rows.push({ text: String(card.floors), ...lines.floors }, { text: card.floorsWord, ...lines.word });
  if (card.time) rows.push({ text: `⏱ ${card.time}`, ...lines.time });
  if (card.where) rows.push({ text: card.where, ...lines.where });
  const inner = panel.height - panel.pad * 2;
  const gap = (inner - rows.reduce((sum, r) => sum + r.size, 0)) / (rows.length + 1);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let y = panel.y + panel.pad + gap;
  for (const row of rows) {
    ctx.font = `bold ${row.size}px ${OPENING.text.fontFamily}`;
    ctx.fillStyle = row.color;
    // A long name is squeezed to the card's width.
    ctx.fillText(row.text, width / 2, y + row.size / 2, panel.width - panel.pad * 2);
    y += row.size + gap;
  }
  return canvas;
}

// The card as a file the share sheet can attach, or null where files aren't shared (a
// browser). The one file in the app's cache is written over each time.
export async function shareCardFile(card: ShareCard): Promise<string | null> {
  if (!Capacitor.isNativePlatform()) return null;
  const canvas = await drawShareCard(card);
  const data = canvas.toDataURL('image/jpeg', RATING.card.quality).split(',')[1];
  const { uri } = await Filesystem.writeFile({ path: RATING.card.fileName, data, directory: Directory.Cache });
  return uri;
}
