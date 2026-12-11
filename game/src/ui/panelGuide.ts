import { adsEnabled } from '../ads/ads';
import { ADS } from '../config/adConfig';
import { el } from './OnlinePanel';

// The wisp inside a DOM panel (owner, 2026-12-11: the maker): one thing at a time stays bright
// while the rest dims, with a few words. A tap moves on; SKIP ends it. The same little light as
// on the home screen (ui/homeGuide.ts), drawn in code.

export interface PanelStep {
  target: HTMLElement;
  text: string;
}

const STYLE = `
.panel-guide { position: fixed; inset: 0; z-index: 30; }
.panel-guide .ring { position: fixed; border: 5px solid #ffd35c; border-radius: 22px; box-shadow: 0 0 0 200vmax rgba(16, 38, 27, 0.68); transition: all 0.3s ease; pointer-events: none; }
.panel-guide .say { position: fixed; left: 50%; transform: translateX(-50%); width: min(300px, 84vw); display: flex; flex-direction: column; align-items: center; gap: 8px; transition: top 0.3s ease; pointer-events: none; }
.panel-guide .say svg { width: 66px; height: 66px; animation: wisp-bob 1.3s ease-in-out infinite; filter: drop-shadow(0 0 14px #ffe28a); }
.panel-guide .words { background: #fff6e6; border: 4px solid #3f7a5a; border-radius: 22px; padding: 12px 18px; text-align: center; font: 700 20px 'Nunito', system-ui, sans-serif; color: #3f2a1a; }
.panel-guide .words small { display: block; margin-top: 4px; font-size: 13px; font-weight: 600; color: #7a6a55; }
.panel-guide button.skip { position: fixed; right: 14px; bottom: calc(14px + env(safe-area-inset-bottom, 0px)); border: 0; border-radius: 999px; padding: 12px 22px; background: #3f2a1a; color: #fff6e6; font: 700 16px system-ui, sans-serif; }
@keyframes wisp-bob { 50% { transform: translateY(8px); } }
`;

const WISP =
  '<svg viewBox="-40 -40 80 80"><circle r="34" fill="#fff6c9"/><circle cx="-11" cy="-4" r="5.5" fill="#3f2a1a"/><circle cx="11" cy="-4" r="5.5" fill="#3f2a1a"/><path d="M-10 9q10 10 20 0" fill="none" stroke="#3f2a1a" stroke-width="4.5" stroke-linecap="round"/></svg>';

// Shows the steps over `host`; returns what takes it away early.
export function panelGuide(host: HTMLElement, steps: PanelStep[], words: { next: string; skip: string }, onEnd: () => void): () => void {
  if (!document.getElementById('panel-guide-style')) {
    const style = el('style', '', STYLE);
    style.id = 'panel-guide-style';
    document.head.append(style);
  }
  const root = el('div', 'panel-guide');
  const ring = el('div', 'ring');
  const say = el('div', 'say');
  const bubble = el('div', 'words');
  const text = el('span');
  bubble.append(text, el('small', '', words.next));
  say.innerHTML = WISP;
  say.append(bubble);
  const skip = el('button', 'skip', words.skip);
  // Above the banner, which would otherwise cover it and take the tap.
  if (adsEnabled) skip.style.bottom = `calc(${ADS.bannerRoomPx + ADS.storyGapPx}px + env(safe-area-inset-bottom, 0px))`;
  root.append(ring, say, skip);
  host.append(root);

  let at = 0;
  let timer = 0;
  const remove = () => {
    window.clearTimeout(timer);
    root.remove();
  };
  const show = () => {
    const step = steps[at];
    step.target.scrollIntoView({ block: 'center' });
    const box = step.target.getBoundingClientRect();
    Object.assign(ring.style, { left: `${box.left - 8}px`, top: `${box.top - 8}px`, width: `${box.width + 6}px`, height: `${box.height + 6}px` });
    text.textContent = step.text;
    // The words go on whichever side of the thing has more room.
    const below = box.top + box.height / 2 < window.innerHeight / 2;
    say.style.top = `${below ? box.bottom + 16 : Math.max(8, box.top - say.offsetHeight - 20)}px`;
  };
  const end = () => {
    remove();
    onEnd();
  };
  root.addEventListener('click', (event) => {
    event.stopPropagation();
    if (event.target === skip || ++at >= steps.length) return end();
    show();
  });
  // After the panel has laid itself out.
  timer = window.setTimeout(show, 60);
  return remove;
}
