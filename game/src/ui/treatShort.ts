import { CUSTOM_CLIMBS } from '../config/customClimbConfig';
import { el } from './OnlinePanel';

// The ways out of "not enough treats" (owner, 2026-12-11), as big picture buttons: ask for
// some, or go and earn them in the endless or atlas climb.

export interface TreatShortHooks {
  onAskTreats(): void;
  onEarn(mode: 'atlas' | 'endless'): void;
}

const STYLE = `
.online-panel .treat-short { display: flex; flex-direction: column; gap: 8px; }
.online-panel .treat-short button { display: flex; align-items: center; justify-content: center; gap: 10px; min-height: 56px; font-size: 17px; border-radius: 18px; }
.online-panel .treat-short button.earn { background: #46a566; }
.online-panel .treat-short svg { flex: none; width: 30px; height: 30px; }
`;

const ICONS = {
  ask: '<path d="M6 14h36v26H6z" fill="#fff6e6"/><path d="M4 12h40v8H4z" fill="#f6c945"/><path d="M21 12h6v28h-6z" fill="#e8684a"/><path d="M24 12C18 0 8 4 14 12zM24 12C30 0 40 4 34 12z" fill="#e8684a"/>',
  endless: '<path d="M24 24c-6-12-20-12-20 0s14 12 20 0c6-12 20-12 20 0s-14 12-20 0z" fill="none" stroke="#fff6e6" stroke-width="6" stroke-linejoin="round"/>',
  atlas: '<path d="M6 10c8-5 14-3 18 2 4-5 10-7 18-2v28c-8-4-14-2-18 2-4-4-10-6-18-2z" fill="#fff6e6"/><path d="M24 12v28" stroke="#3f7a5a" stroke-width="4"/>',
} as const;

export function treatShortButtons(hooks: TreatShortHooks): HTMLElement {
  if (!document.getElementById('treat-short-style')) {
    const style = el('style', '', STYLE);
    style.id = 'treat-short-style';
    document.head.append(style);
  }
  const copy = CUSTOM_CLIMBS.copy;
  const button = (icon: keyof typeof ICONS, words: string, className: string, onPress: () => void) => {
    const node = el('button', className);
    node.innerHTML = `<svg viewBox="0 0 48 48">${ICONS[icon]}</svg>`;
    node.append(el('span', '', words));
    node.addEventListener('click', onPress);
    return node;
  };
  const box = el('div', 'treat-short');
  box.append(
    button('ask', copy.askTreats, '', () => hooks.onAskTreats()),
    button('endless', copy.playEndless, 'earn', () => hooks.onEarn('endless')),
    button('atlas', copy.playAtlas, 'earn', () => hooks.onEarn('atlas')),
  );
  return box;
}
