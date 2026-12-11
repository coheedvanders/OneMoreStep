// The preset words a custom climb can show on a platform (game/content/phrases.json; owner,
// 2026-11-12: preset phrases only). A climb stores the phrase's id; it is turned into the words
// when the climb is played. No Phaser, so it can be unit-tested.
import file from '../../content/phrases.json' with { type: 'json' };
import type { Climb } from '../../../shared/src/levels/climb.ts';

export interface Phrase {
  id: string;
  type: string;
  text: string;
}

export const PHRASES: readonly Phrase[] = file.phrases;

export const phraseText = (id: string): string | null => PHRASES.find((p) => p.id === id)?.text ?? null;

// The climb as it is played: ids as words, unknown ones left out.
export function withWords(climb: Climb): Climb {
  const texts = (climb.texts ?? []).flatMap((t) => {
    const words = phraseText(t.text);
    return words ? [{ ...t, text: words }] : [];
  });
  return { ...climb, texts };
}
