import { ONLINE } from '../config/apiConfig.ts';

// New ids and names, and the API's rules for them. Pure, so it can be unit-tested.

type CryptoLike = Partial<Pick<Crypto, 'randomUUID' | 'getRandomValues'>>;

// A lowercase UUID v4. crypto.randomUUID needs a secure context, so a phone testing over
// plain HTTP falls back to getRandomValues, which doesn't.
export function newUuid(source: CryptoLike | undefined = globalThis.crypto): string {
  if (source?.randomUUID) return source.randomUUID().toLowerCase();
  const bytes = new Uint8Array(16);
  if (source?.getRandomValues) source.getRandomValues(bytes);
  else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function isDeviceId(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9._:-]{8,128}$/.test(value);
}

export function isUsername(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_]{3,16}$/.test(value);
}

const NAME_LETTERS = 'abcdefghijkmnpqrstuvwxyz23456789';

// A name of the shape the API counts as generated: it needs no terms, and can't be reported.
export function isGeneratedName(name: string): boolean {
  const { prefix, suffixLength } = ONLINE.username;
  const suffix = name.slice(prefix.length);
  return name.startsWith(prefix) && suffix.length === suffixLength && [...suffix].every((c) => NAME_LETTERS.includes(c));
}

export function newUsername(random: () => number = Math.random): string {
  const { prefix, suffixLength } = ONLINE.username;
  const letters = NAME_LETTERS;
  let suffix = '';
  for (let i = 0; i < suffixLength; i++) suffix += letters[Math.floor(random() * letters.length)];
  return prefix + suffix;
}

// The first region named by the browser's languages ('en-SG' → 'SG'); null when none has one.
export function countryFromLocales(locales: readonly string[]): string | null {
  for (const locale of locales) {
    try {
      const region = new Intl.Locale(locale).region;
      if (region && /^[A-Z]{2}$/.test(region)) return region;
    } catch {
      // Not a real language tag: try the next.
    }
  }
  return null;
}

// A message's length as people see it (and as the API counts): an emoji is one.
export function messageLength(text: string): number {
  const trimmed = text.trim();
  if (typeof Intl !== 'undefined' && Intl.Segmenter) return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(trimmed)].length;
  return [...trimmed].length;
}
