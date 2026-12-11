// The limited play mode (owner, 2026-12-12; GAME_DESIGN §13b "Ads consent"; **Recommended**, built
// as version 4): the offline atlas mode only. A player in the EU, UK or Switzerland who declines
// Google's ads consent gets World 1's atlas climb and a choice of pet, and nothing that calls the
// server or a web page. ONE flag lives here so the rest of the game asks `isLimited()` /
// `allows(feature)` and nothing else; a second reason for being limited (the owner's "any player
// who doesn't want ads", Open) would be one more input to `modeFor`, nothing more.
//
// Pure, no imports (tests/limitedPlay.test.ts). The Google side is ads/consent.ts.

export type PlayMode = 'full' | 'limited';

// What a part of the game needs. Everything is allowed in the full game; the limited game allows none
// of these (its atlas climb, pet choice, settings, tips and local saves need no permission).
export type Feature =
  | 'server' // every call to the game's API: guest, runs, wallet, boards, reports, treat gifts, help, issues
  | 'ads' // Google's ads
  | 'endless' // endless climbs
  | 'challenge' // the custom climbs
  | 'otherWorlds' // any world but the first
  | 'webPages' // a web page shown inside the game (the story reader, the Dex)
  | 'treatReward' // the daily share reward (paid through the wallet)
  | 'ratingCard'; // Google Play's rating card

const LIMITED_ALLOWS: Readonly<Record<Feature, boolean>> = {
  server: false,
  ads: false,
  endless: false,
  challenge: false,
  otherWorlds: false,
  webPages: false,
  treatReward: false,
  ratingCard: false,
};

// What the SDK says after it has been asked (and the form shown if one was needed).
export interface ConsentFacts {
  status: 'NOT_REQUIRED' | 'OBTAINED' | 'REQUIRED' | 'UNKNOWN';
  canRequestAds: boolean;
  // Google's "privacy options" entry point must be offered (a menu entry that reopens the form).
  privacyOptionsRequired: boolean;
}

// The mode the SDK's answer means, or null when it hasn't answered. Ads may be requested only when
// the SDK says so: not needed here, or given. Declining (or closing the form) leaves canRequestAds
// false, which is the limited game. An answer that says UNKNOWN with no ads allowed is no answer.
export function modeFromConsent(facts: ConsentFacts | null): PlayMode | null {
  if (!facts) return null;
  if (facts.canRequestAds) return 'full';
  return facts.status === 'UNKNOWN' ? null : 'limited';
}

// The last answer the SDK gave, kept so a start with no network (the SDK can't be asked) plays as
// before, and the menu entry is still there.
export interface ConsentRecord {
  mode: PlayMode;
  privacyOptionsRequired: boolean;
}

export const CONSENT_KEY = 'one-more-step:ads-consent';
const VERSION = 1;

export function parseConsentRecord(raw: string | null): ConsentRecord | null {
  if (raw === null) return null;
  try {
    const value = JSON.parse(raw) as Record<string, unknown> | null;
    if (!value || typeof value !== 'object' || value.v !== VERSION) return null;
    if (value.mode !== 'full' && value.mode !== 'limited') return null;
    return { mode: value.mode, privacyOptionsRequired: value.privacyOptionsRequired === true };
  } catch {
    return null;
  }
}

export function serializeConsentRecord(record: ConsentRecord): string {
  return JSON.stringify({ v: VERSION, ...record });
}

// The mode to play in at a start. The SDK's answer wins. With none: the last answer, and with no
// last answer (a first start with no network) the limited game, the safe side, until a later start
// or the network coming back gets an answer (TEMPORARY default, owner to confirm).
export function startMode(answer: PlayMode | null, record: ConsentRecord | null): PlayMode {
  return answer ?? record?.mode ?? 'limited';
}

// Where consent applies at all: the Android app (the iOS app and a browser play as they did; GAME_DESIGN §14).
export function consentApplies(platform: string): boolean {
  return platform === 'android';
}

let mode: PlayMode = 'full';
let optionsRequired = false;
const listeners = new Set<(mode: PlayMode) => void>();

export const playModeNow = (): PlayMode => mode;
export const isLimited = (): boolean => mode === 'limited';
export const allows = (feature: Feature): boolean => (mode === 'limited' ? LIMITED_ALLOWS[feature] : true);
// The menu entry for Google's privacy options form: only where consent applies.
export const privacyOptionsShown = (): boolean => optionsRequired;

export function setPlayMode(next: PlayMode, privacyOptionsRequired = optionsRequired): void {
  optionsRequired = privacyOptionsRequired;
  if (next === mode) return;
  mode = next;
  for (const listener of listeners) listener(next);
}

// Told when the mode changes. Returns the way to stop listening.
export function onPlayModeChange(listener: (mode: PlayMode) => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

// A fetch that refuses in the limited mode: the last line of defence, under every other check.
// Every call to the game's API goes through the one `send` in online/online.ts.
export function guardedFetch<A extends unknown[], R>(fetchFn: (...args: A) => Promise<R>, limited: () => boolean = isLimited): (...args: A) => Promise<R> {
  return (...args: A) => (limited() ? Promise.reject(new Error('The limited play mode makes no network calls.')) : fetchFn(...args));
}
