import { adsEnabled } from '../ads/ads';
import { ADS } from '../config/adConfig';
import { OPENING } from '../config/openingConfig';
import { RUN } from '../config/runConfig';

// The world's manga story (owner, 2026-10-27: the atlas's Story button opens it; its web
// address is world.json `atlas.story`, set in the World Builder's world editor). It is a
// web page of its own (the adventure reader), shown inside the game in a frame over the
// paused run, so reading it never leaves the game: a header with the world's name, the
// story filling the rest, CLOSE (or Esc) back to the atlas, and a link to open it in a
// new tab for a reader that can't be framed or a player who wants it full size. It needs
// an internet connection (the game's own art doesn't). Look TEMPORARY, in the run
// menu's colours.

const CSS = `
.story-reader { position: fixed; inset: 0; z-index: 50; display: flex; align-items: center; justify-content: center; box-sizing: border-box; padding: env(safe-area-inset-top, 0px) 0 env(safe-area-inset-bottom, 0px);
  background: rgba(29, 58, 43, 0.82); touch-action: auto; }
.story-reader .card { box-sizing: border-box; width: min(760px, calc(100vw - 16px)); height: calc(100vh - 16px); height: calc(100dvh - 16px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px));
  display: flex; flex-direction: column; background: #fff6e6; border: 5px solid #3f7a5a; border-radius: 22px; overflow: hidden;
  font: 700 16px/1.3 ${OPENING.text.fontFamily}; color: #3f2a1a; }
.story-reader .head { display: flex; align-items: center; gap: 10px; padding: 8px 10px 8px 16px; border-bottom: 3px solid #e3d3b6; }
.story-reader .title { flex: 1; min-width: 0; font-size: 20px; color: #3f7a5a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.story-reader a { color: #7a6a55; font-size: 14px; white-space: nowrap; }
.story-reader button { font: inherit; background: #3f7a5a; color: #fff; border: 0; border-radius: 16px; padding: 8px 16px; cursor: pointer; }
.story-reader .frame { position: relative; flex: 1; background: #f3e6cf; }
.story-reader .frame .loading { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; color: #7a6a55; }
.story-reader iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; background: transparent; }
`;

export class StoryReader {
  private readonly root: HTMLDivElement;
  private readonly onKey = (event: KeyboardEvent) => {
    // Keys are the reader's while it's open: P must not open the run's menu under it. Esc
    // closes the story only (not that menu too).
    event.stopImmediatePropagation();
    if (event.key === 'Escape') this.close();
  };
  private closed = false;

  constructor(
    url: string,
    title: string,
    private readonly onClosed: () => void,
  ) {
    if (!document.getElementById('story-reader-style')) {
      const style = document.createElement('style');
      style.id = 'story-reader-style';
      style.textContent = CSS;
      document.head.append(style);
    }
    const copy = RUN.copy.atlas.story;
    const root = (this.root = document.createElement('div'));
    root.className = 'story-reader';
    const card = document.createElement('div');
    card.className = 'card';
    // The atlas's banner stays up below the story (GAME_DESIGN §13b).
    if (adsEnabled) {
      root.style.paddingBottom = `calc(${ADS.bannerRoomPx + ADS.storyGapPx}px + env(safe-area-inset-bottom, 0px))`;
      card.style.height = `calc(100dvh - 16px - ${ADS.bannerRoomPx + ADS.storyGapPx}px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px))`;
    }
    const head = document.createElement('div');
    head.className = 'head';
    const name = document.createElement('div');
    name.className = 'title';
    name.textContent = title;
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = copy.newTab;
    const close = document.createElement('button');
    close.textContent = copy.close;
    close.addEventListener('click', () => this.close());
    head.append(name, link, close);
    const frameBox = document.createElement('div');
    frameBox.className = 'frame';
    const loading = document.createElement('div');
    loading.className = 'loading';
    loading.textContent = copy.loading;
    const frame = document.createElement('iframe');
    frame.src = url;
    frame.title = title;
    frame.allow = 'fullscreen';
    frame.referrerPolicy = 'no-referrer';
    frame.addEventListener('load', () => loading.remove());
    frameBox.append(loading, frame);
    card.append(head, frameBox);
    root.append(card);
    // Phaser listens on the window, so without this a press here would also press what's
    // behind the reader.
    for (const type of ['mousedown', 'touchstart']) root.addEventListener(type, (event) => event.stopPropagation());
    // Taps on the shade around the card close it too (on the click: closing on the press would
    // drop the rest of the click on the game); taps inside stay with the story.
    root.addEventListener('click', (event) => {
      if (event.target === root) this.close();
    });
    document.body.append(root);
    window.addEventListener('keydown', this.onKey, true);
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    window.removeEventListener('keydown', this.onKey, true);
    this.root.remove();
    this.onClosed();
  }
}
