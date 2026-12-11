import { adsEnabled } from '../ads/ads';
import { ADS } from '../config/adConfig';
import { HELP } from '../config/helpConfig';
import { el } from './OnlinePanel';

// The countdown over a helper's run (owner, 2026-12-11). Wall-clock time, so pausing or leaving
// the app doesn't stop it. Returns what takes it down.
export function startHelpTimer(name: string, reached: () => boolean, timeUp: () => void): () => void {
  const end = Date.now() + HELP.runMinutes * 60_000;
  const node = el('div');
  node.style.cssText = `position:fixed;left:50%;top:calc(env(safe-area-inset-top, 0px) + ${86 + (adsEnabled ? ADS.bannerRoomPx : 0)}px);transform:translateX(-50%);z-index:5;pointer-events:none;white-space:nowrap;padding:4px 14px;border-radius:14px;background:rgba(16,38,27,0.8);color:#fff6e6;font:700 14px Nunito,sans-serif;`;
  document.body.append(node);
  const stop = () => {
    window.clearInterval(timer);
    node.remove();
  };
  const tick = () => {
    if (reached()) return stop();
    const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    node.textContent = HELP.copy.timer(`${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, name);
    if (left > 0) return;
    stop();
    timeUp();
  };
  const timer = window.setInterval(tick, 500);
  tick();
  return stop;
}
