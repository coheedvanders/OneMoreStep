import { pictureCrop, profilePictureOf, type ProfilePicture } from '../../../shared/src/content/schema';
import { ONLINE } from '../config/apiConfig';
import { assetUrl, GAME } from '../content/content';

// The players' pictures (owner, 2026-11-04): profilePictureRef is only ever a key into
// game.json `profilePictures`, never part of a path or address. Each is drawn once, its art (on
// its background colour, if it has one), so the big sheet it comes from needn't stay in memory.

const drawn = new Map<string, Promise<string | null>>();

function draw(picture: ProfilePicture): Promise<string | null> {
  return new Promise((done) => {
    const image = new Image();
    image.onerror = () => done(null);
    image.onload = () => {
      const px = ONLINE.pictureBakePx;
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = px;
      const context = canvas.getContext('2d');
      if (!context) return done(null);
      const [x0, y0, x1, y1] = pictureCrop(picture, image.width, image.height);
      if (picture.background) {
        context.fillStyle = picture.background;
        context.fillRect(0, 0, px, px);
      }
      context.drawImage(image, x0, y0, x1 - x0, y1 - y0, 0, 0, px, px);
      done(canvas.toDataURL('image/png'));
    };
    image.src = assetUrl(picture.image);
  });
}

// An image address for the name's picture, or null: draw the fallback then.
export function profilePictureUrl(ref: string | null | undefined): Promise<string | null> {
  const picture = profilePictureOf(GAME.profilePictures, ref);
  if (!picture) return Promise.resolve(null);
  const key = ref as string;
  let url = drawn.get(key);
  if (!url) {
    url = draw(picture).then((result) => {
      if (!result) drawn.delete(key); // a failed load may work next time
      return result;
    });
    drawn.set(key, url);
  }
  return url;
}
