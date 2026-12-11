// The treat code and the two links that carry it (owner, 2026-12-11): the Dex page's address,
// shared and shown as a QR, and the app's own scheme, which that page's "Open in game" uses.
// No game imports, so it can be unit-tested (tests/treatLink.test.ts).

// The API's alphabet: no I, L, O, 0 or 1.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

// A typed or linked code, ignoring case, spaces and hyphens; null when it can't be one.
export function normalizeTreatCode(typed: string, length: number): string | null {
  const code = typed.replace(/[\s-]/g, '').toUpperCase();
  return code.length === length && [...code].every((c) => ALPHABET.includes(c)) ? code : null;
}

// The code in `onemorestep://treat/CODE` or `<linkBase>CODE`; null for any other address.
export function treatCodeFromUrl(url: string, cfg: { appScheme: string; linkBase: string; codeLength: number }): string | null {
  for (const prefix of [`${cfg.appScheme}://treat/`, cfg.linkBase]) {
    if (url.startsWith(prefix)) return normalizeTreatCode(url.slice(prefix.length).split(/[?#/]/)[0], cfg.codeLength);
  }
  return null;
}
