// A climb card's colours (owner, 2026-12-11): the custom colour sliders' conversions and the
// random set. Colours are '#rrggbb'; '' is the usual look.

export interface CardLook {
  cardColor: string;
  overlayColor: string;
  textColor: string;
  borderColor: string;
}

export interface Hsl {
  h: number; // 0–359
  s: number; // 0–100
  l: number; // 0–100
}

export function hslToHex({ h, s, l }: Hsl): string {
  const light = l / 100;
  const amount = (s / 100) * Math.min(light, 1 - light);
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    const value = light - amount * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(value * 255).toString(16).padStart(2, '0');
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

const channels = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

export function hexToHsl(hex: string): Hsl {
  const [r, g, b] = channels(hex);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (!d) return { h: 0, s: 0, l: Math.round(l * 100) };
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: Math.round(h * 60) % 360, s: Math.round((d / (1 - Math.abs(2 * l - 1))) * 100), l: Math.round(l * 100) };
}

// How light a colour looks (WCAG relative luminance, 0–1).
export function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

// The outline that keeps words of this colour readable over a picture.
export const wordsOutline = (text: string): string => (luminance(text) < 0.2 ? '#fff6e6' : '#10261b');

// A set that goes together: a deep card colour, pale words on it, a bright frame and a tint near
// the card's own hue.
export function randomLook(random: () => number = Math.random): CardLook {
  const between = (from: number, to: number) => Math.round(from + random() * (to - from));
  const h = between(0, 359);
  return {
    cardColor: hslToHex({ h, s: between(45, 70), l: between(18, 26) }),
    textColor: hslToHex({ h: (h + between(0, 60)) % 360, s: between(60, 100), l: between(90, 96) }),
    borderColor: hslToHex({ h: (h + between(120, 240)) % 360, s: between(65, 90), l: between(55, 68) }),
    overlayColor: hslToHex({ h: (h + between(330, 390)) % 360, s: between(55, 80), l: between(48, 60) }),
  };
}
