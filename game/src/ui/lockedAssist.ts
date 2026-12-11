import { HELP } from '../config/helpConfig';
import { GAME } from '../content/content';
import { avatar, el } from './OnlinePanel';

// Why assisting is closed, as a picture a young child can follow (owner, 2026-12-11): a pet hops
// to the top, gets the book, then a friend comes up too. Three numbered lines light up with it.

const SECONDS = 7;

const CSS = `
.locked-stage { position: relative; width: 280px; height: 190px; margin: 8px auto; }
.locked-stage .ledge { position: absolute; width: 90px; height: 18px; border-radius: 10px; background: #8a5a34; border-top: 7px solid #6fbf73; box-sizing: border-box; }
.online-panel .locked-stage .avatar { width: 46px; height: 46px; font-size: 20px; border: 3px solid #fff6e6; box-shadow: 0 2px 6px rgba(0, 0, 0, 0.3); box-sizing: border-box; }
.locked-stage .climber, .locked-stage .friend { position: absolute; left: 0; bottom: 0; width: 46px; height: 46px; }
.locked-stage .climber { animation: locked-climb ${SECONDS}s ease-in-out infinite; }
.locked-stage .friend { animation: locked-friend ${SECONDS}s ease-in-out infinite; }
.locked-stage .book { position: absolute; left: 236px; bottom: 124px; font-size: 38px; line-height: 1; animation: locked-book ${SECONDS}s ease-in-out infinite; }
.locked-stage .love { position: absolute; left: 192px; bottom: 170px; font-size: 26px; line-height: 1; animation: locked-love ${SECONDS}s ease-in-out infinite; }
@keyframes locked-climb {
  0%, 8% { transform: translate(22px, -28px); } 13% { transform: translate(66px, -102px); } 18%, 24% { transform: translate(112px, -76px); }
  29% { transform: translate(150px, -150px); } 34%, 100% { transform: translate(188px, -124px); }
}
@keyframes locked-friend {
  0%, 52% { transform: translate(22px, -28px); opacity: 0; } 58% { transform: translate(22px, -28px); opacity: 1; } 63% { transform: translate(66px, -102px); opacity: 1; }
  68%, 72% { transform: translate(112px, -76px); opacity: 1; } 77% { transform: translate(134px, -150px); opacity: 1; } 82%, 100% { transform: translate(150px, -124px); opacity: 1; }
}
@keyframes locked-book { 0%, 34% { transform: scale(1); } 40% { transform: scale(1.6) rotate(-10deg); } 46% { transform: scale(1.4) rotate(10deg); } 52%, 100% { transform: scale(1.1); } }
@keyframes locked-love { 0%, 82% { opacity: 0; transform: translateY(14px) scale(0.4); } 88%, 100% { opacity: 1; transform: none; } }
.locked-steps { display: flex; flex-direction: column; gap: 6px; margin: 6px 0; }
.locked-steps div { padding: 8px 12px; border-radius: 12px; background: #f3e6cd; font-weight: 800; font-size: 17px; text-align: center; animation: ${SECONDS}s linear infinite; }
.locked-steps div:nth-child(1) { animation-name: locked-one; }
.locked-steps div:nth-child(2) { animation-name: locked-two; }
.locked-steps div:nth-child(3) { animation-name: locked-three; }
@keyframes locked-one { 0%, 33% { background: #ffd66b; } 34%, 100% { background: #f3e6cd; } }
@keyframes locked-two { 0%, 33% { background: #f3e6cd; } 34%, 52% { background: #ffd66b; } 53%, 100% { background: #f3e6cd; } }
@keyframes locked-three { 0%, 52% { background: #f3e6cd; } 53%, 100% { background: #ffd66b; } }
/* Less motion: the end of the story, held still. */
@media (prefers-reduced-motion: reduce) {
  .locked-stage *, .locked-steps div { animation: none !important; }
  .locked-stage .climber { transform: translate(188px, -124px); }
  .locked-stage .friend { transform: translate(150px, -124px); }
}
`;

function addStyle(): void {
  if (document.getElementById('locked-assist-style')) return;
  const style = el('style', '', CSS);
  style.id = 'locked-assist-style';
  document.head.append(style);
}

export function lockedAssist(): HTMLElement[] {
  addStyle();
  const stage = el('div', 'locked-stage');
  stage.setAttribute('aria-hidden', 'true');
  for (const [left, bottom] of [[0, 10], [90, 58], [180, 106]]) {
    const ledge = el('div', 'ledge');
    ledge.style.cssText = `left: ${left}px; bottom: ${bottom}px;`;
    stage.append(ledge);
  }
  const [first, second = first] = Object.keys(GAME.profilePictures);
  const friend = el('div', 'friend');
  friend.append(avatar(second, '🐰'));
  const climber = el('div', 'climber');
  climber.append(avatar(first, '🐶'));
  stage.append(el('div', 'book', '📖'), friend, climber, el('div', 'love', '💛'));

  const steps = el('div', 'locked-steps');
  steps.append(...HELP.copy.lockedSteps.map((words) => el('div', '', words)));
  return [stage, steps];
}
