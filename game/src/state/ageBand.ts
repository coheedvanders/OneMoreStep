// The neutral age screen's answer (owner, 2027-01-01; GAME_DESIGN §13b): only whether the player
// counts as a child or an adult is kept, never the year. It picks how ads are requested.
// Pure, no imports (tests/ageBand.test.ts). The screen is ui/ageScreen.ts.
export type AgeBand = 'child' | 'adult';

export const AGE_KEY = 'one-more-step:age';
const VERSION = 1;
export const ADULT_AGE = 13;

// Only the year is asked, so the youngest age it can mean is one less than the difference:
// adult only when that is still 13.
export function bandFromYear(birthYear: number, thisYear: number): AgeBand {
  return thisYear - birthYear - 1 >= ADULT_AGE ? 'adult' : 'child';
}

export function parseAgeBand(raw: string | null): AgeBand | null {
  if (raw === null) return null;
  try {
    const value = JSON.parse(raw) as Record<string, unknown> | null;
    if (!value || typeof value !== 'object' || value.v !== VERSION) return null;
    return value.band === 'child' || value.band === 'adult' ? value.band : null;
  } catch {
    return null;
  }
}

export function serializeAgeBand(band: AgeBand): string {
  return JSON.stringify({ v: VERSION, band });
}

let current: AgeBand | null = null;
export const setAgeBand = (band: AgeBand): void => {
  current = band;
};
// Until an adult answer is known, the player is treated as a child.
export const isChildPlayer = (): boolean => current !== 'adult';
