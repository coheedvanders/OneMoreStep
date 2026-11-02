// Measuring art for the world editor (owner, 2026-10-26: a world's assets are picked in
// the editor and their frames detected): from an image's pixels, the boxes around its
// poses, its visible box, and a platform's walkable top and surface. Pure, so it can be
// tested; the world editor reads the pixels from a canvas. These are first guesses from
// the transparency: check them by eye, as ASSET_INVENTORY.md does for the art.

export type Pixels = { width: number; height: number; data: ArrayLike<number> };
export type Box = [number, number, number, number]; // left, top, right, bottom (exclusive)

// A pixel counts as art from this alpha up.
const ALPHA = 16;

const alphaAt = (px: Pixels, x: number, y: number) => px.data[(y * px.width + x) * 4 + 3];

// The box around every visible pixel, or null for an empty image.
export function visibleBox(px: Pixels, x0 = 0, x1 = px.width): Box | null {
  let left = Infinity;
  let right = -1;
  let top = Infinity;
  let bottom = -1;
  for (let y = 0; y < px.height; y++) {
    for (let x = x0; x < x1; x++) {
      if (alphaAt(px, x, y) < ALPHA) continue;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  return right < 0 ? null : [left, top, right + 1, bottom + 1];
}

// The poses of a sheet laid out side by side: runs of columns holding art, split where
// at least `gap` empty columns separate them; each pose's box is its own run's. Poses
// that touch or overlap come out as one (cut those by hand). Specks narrower than
// `minWidth` are dropped. With `shareRows`, every box gets the sheet's common top and
// bottom (as the storm and bee sheets do, so the poses don't jump).
export function sheetFrames(px: Pixels, opts: { gap?: number; minWidth?: number; shareRows?: boolean } = {}): Box[] {
  const gap = opts.gap ?? 8;
  const minWidth = opts.minWidth ?? 12;
  const filled: boolean[] = [];
  for (let x = 0; x < px.width; x++) {
    let any = false;
    for (let y = 0; y < px.height && !any; y++) any = alphaAt(px, x, y) >= ALPHA;
    filled.push(any);
  }
  const runs: [number, number][] = [];
  let start = -1;
  let empty = 0;
  for (let x = 0; x <= px.width; x++) {
    if (x < px.width && filled[x]) {
      if (start < 0) start = x;
      empty = 0;
    } else if (start >= 0) {
      empty++;
      if (empty >= gap || x === px.width) {
        runs.push([start, x - empty + 1]);
        start = -1;
        empty = 0;
      }
    }
  }
  const boxes = runs
    .filter(([a, b]) => b - a >= minWidth)
    .map(([a, b]) => visibleBox(px, a, b))
    .filter((b): b is Box => b !== null);
  if (!opts.shareRows || !boxes.length) return boxes;
  const top = Math.min(...boxes.map((b) => b[1]));
  const bottom = Math.max(...boxes.map((b) => b[3]));
  return boxes.map((b) => [b[0], top, b[2], bottom]);
}

// A platform image: its visible box, its walkable top (the first row where the art
// spans at least `cover` of the box's width, under tufts of grass sticking up) and the
// surface's left and right a few pixels under it.
export function platformSurface(px: Pixels, cover = 0.6): { bbox: Box; walkableTop: number; surfaceX: [number, number] } | null {
  const bbox = visibleBox(px);
  if (!bbox) return null;
  const [left, top, right, bottom] = bbox;
  const extent = (y: number): [number, number, number] => {
    let a = -1;
    let b = -1;
    let n = 0;
    for (let x = left; x < right; x++) {
      if (alphaAt(px, x, y) < ALPHA) continue;
      if (a < 0) a = x;
      b = x;
      n++;
    }
    return [a, b, n];
  };
  let walkableTop = top;
  for (let y = top; y < bottom; y++) {
    if (extent(y)[2] >= (right - left) * cover) {
      walkableTop = y;
      break;
    }
  }
  const [a, b] = extent(Math.min(bottom - 1, walkableTop + 8));
  return { bbox, walkableTop, surfaceX: [Math.max(left, a), Math.max(a, b) + 1] };
}

// How far a side anchor's art runs at walkable height, from its bare end (the box's left)
// through the surface to where nothing is left within `tolerance` px of the top: the
// stretch the pet can stand on (owner, 2026-11-02).
export function anchorSolidX(px: Pixels, s: { bbox: Box; walkableTop: number; surfaceX: [number, number] }, tolerance = 20, alpha = 128): [number, number] {
  const near = (x: number): boolean => {
    for (let y = Math.max(0, s.walkableTop - tolerance); y <= Math.min(px.height - 1, s.walkableTop + tolerance); y++) if (alphaAt(px, x, y) >= alpha) return true;
    return false;
  };
  let end = s.surfaceX[1];
  while (end < s.bbox[2] && near(end)) end++;
  return [s.bbox[0], end];
}
