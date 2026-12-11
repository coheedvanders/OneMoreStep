import { RATING } from '../config/ratingConfig';
import { shareScore } from '../rating/rating';
import type { Score } from '../rating/shareMessage';
import { el } from './OnlinePanel';

// The gold SHARE button on a panel, showing a finished climb's score (owner, 2026-12-11).
export function scoreButton(score: Score, url?: string): HTMLButtonElement {
  const button = el('button', '', `📤 ${RATING.score.button(score.floors, score.time)}`);
  button.style.cssText = 'width:100%;background:#d9920f;color:#fff;font-weight:900;border:3px solid #fff6e6;';
  button.addEventListener('click', () => void shareScore(score, url));
  return button;
}
