import '@fontsource/fredoka/latin-600.css';
import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/nunito/latin-800.css';
import '@fontsource/sniglet/latin-800.css';
import '@fontsource/chewy/latin-400.css';
import type { TextFontId } from '../../../shared/src/levels/climb';

// The five fonts a climb's free text can use (owner, 2026-10-26: rounded, friendly
// faces that match the game's toy-like art), bundled with the game through pinned
// @fontsource packages (latin letters only), so no network is needed. Phaser draws text
// on a canvas, so a font must be loaded before its text is drawn: loadTextFonts() starts
// them at boot, and a text drawn before its font arrived is redrawn once it has.

export interface TextFont {
  id: TextFontId;
  label: string;
  family: string;
  weight: number;
}

export const TEXT_FONTS: readonly TextFont[] = [
  { id: 'fredoka', label: 'Fredoka', family: 'Fredoka', weight: 600 },
  { id: 'baloo', label: 'Baloo 2', family: '"Baloo 2"', weight: 700 },
  { id: 'nunito', label: 'Nunito', family: 'Nunito', weight: 800 },
  { id: 'sniglet', label: 'Sniglet', family: 'Sniglet', weight: 800 },
  { id: 'chewy', label: 'Chewy', family: 'Chewy', weight: 400 },
];

export function textFont(id: string): TextFont {
  return TEXT_FONTS.find((f) => f.id === id) ?? TEXT_FONTS[0];
}

const spec = (f: TextFont) => `${f.weight} 32px ${f.family}`;

// Start loading every text font (call once at boot).
export function loadTextFonts(): Promise<unknown> {
  if (typeof document === 'undefined' || !document.fonts) return Promise.resolve();
  return Promise.all(TEXT_FONTS.map((f) => document.fonts.load(spec(f)).catch(() => undefined)));
}

// Calls redraw once the font is ready (at once if it already is).
export function whenFontReady(id: string, redraw: () => void): void {
  const f = textFont(id);
  if (typeof document === 'undefined' || !document.fonts || document.fonts.check(spec(f))) return;
  document.fonts.load(spec(f)).then(redraw, () => undefined);
}
