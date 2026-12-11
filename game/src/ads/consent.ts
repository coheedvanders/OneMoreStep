import { AdMob, AdmobConsentDebugGeography, AdmobConsentStatus, type AdmobConsentInfo } from '@capacitor-community/admob';
import { Capacitor } from '@capacitor/core';
import { ADS } from '../config/adConfig';
import { consentApplies, CONSENT_KEY, modeFromConsent, playModeNow, parseConsentRecord, serializeConsentRecord, setPlayMode, startMode, type ConsentFacts, type ConsentRecord, type PlayMode } from '../state/limitedPlay';
import { setAdsAllowed } from './ads';
import { resumeOnline } from '../online/online';

// Google's consent step through the User Messaging Platform (owner, 2026-12-12; GAME_DESIGN §13b
// "Ads consent"; the rules are state/limitedPlay.ts). On the first start, and on later ones when
// Google says it needs asking again, the form shows where the SDK says consent is needed (the EEA,
// the UK, Switzerland); everywhere else it says "not required" and nothing shows. A player who
// accepts gets the full game with ads, one who declines the limited play mode. The privacy options
// form (a menu entry, only where consent applies) lets the player change their mind.
//
// Nothing here can throw into the game: no answer means the last answer, and the limited game if
// there is none (no network on a first start). Only the Android app asks; the iOS app and a browser
// play as before (GAME_DESIGN §14 asks about iOS).

const platform = Capacitor.getPlatform();
const asks = consentApplies(platform);

const GEOGRAPHY: Record<string, AdmobConsentDebugGeography> = { EEA: AdmobConsentDebugGeography.EEA, US: AdmobConsentDebugGeography.US, OTHER: AdmobConsentDebugGeography.OTHER };

function requestOptions() {
  const debug = GEOGRAPHY[ADS.consent.debugGeography];
  return { ...(debug !== undefined ? { debugGeography: debug } : {}), ...(ADS.testDevices.length ? { testDeviceIdentifiers: [...ADS.testDevices] } : {}) };
}

function factsOf(info: Pick<AdmobConsentInfo, 'status' | 'canRequestAds' | 'privacyOptionsRequirementStatus'>): ConsentFacts {
  return { status: info.status, canRequestAds: info.canRequestAds, privacyOptionsRequired: info.privacyOptionsRequirementStatus === 'REQUIRED' };
}

function loadRecord(): ConsentRecord | null {
  try {
    return parseConsentRecord(window.localStorage.getItem(CONSENT_KEY));
  } catch {
    return null;
  }
}

function saveRecord(record: ConsentRecord): void {
  try {
    window.localStorage.setItem(CONSENT_KEY, serializeConsentRecord(record));
  } catch {
    // The session's mode holds.
  }
}

const within = <T>(work: Promise<T>, ms: number): Promise<T> =>
  new Promise<T>((done, fail) => {
    const timer = window.setTimeout(() => fail(new Error('No answer from the consent SDK in time.')), ms);
    work.then(done, fail).finally(() => window.clearTimeout(timer));
  });

// Asks the SDK, and shows the form when it is needed and there is one. null: no answer.
async function ask(): Promise<ConsentFacts | null> {
  try {
    const info = await within(AdMob.requestConsentInfo(requestOptions()), ADS.consent.waitMs);
    if (!(info.isConsentFormAvailable && info.status === AdmobConsentStatus.REQUIRED)) return factsOf(info);
    // The form waits for the player, so it has no time limit; closing it without answering leaves
    // canRequestAds false, which is the limited game.
    try {
      return factsOf(await AdMob.showConsentForm());
    } catch {
      return factsOf(info);
    }
  } catch {
    return null;
  }
}

// Makes the mode current: the flag, the ads, and the online sync that only runs in the full game.
function apply(mode: PlayMode, privacyOptionsRequired: boolean): void {
  setPlayMode(mode, privacyOptionsRequired);
  setAdsAllowed(mode === 'full');
  if (mode === 'full') resumeOnline();
}

// At launch, before the first screen. Bounded: the SDK's request has a time limit, and the form
// waits only for the player.
export async function startPlayMode(): Promise<void> {
  // The dev server only (never in a build): `?limited` plays the limited mode in a browser, with the
  // privacy options entry showing, to check it without Google's form.
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('limited')) return apply('limited', true);
  if (!asks) return apply('full', false);
  const record = loadRecord();
  const facts = await ask();
  const answer = modeFromConsent(facts);
  if (facts && answer) saveRecord({ mode: answer, privacyOptionsRequired: facts.privacyOptionsRequired });
  apply(startMode(answer, record), facts?.privacyOptionsRequired ?? record?.privacyOptionsRequired ?? false);
  // No answer yet and nothing to go on: ask again whenever the network may be back.
  if (!answer && !record) retryWhenOnline();
}

let retrying = false;
function retryWhenOnline(): void {
  if (retrying) return;
  retrying = true;
  const again = async () => {
    const facts = await ask();
    const answer = modeFromConsent(facts);
    if (!facts || !answer) return;
    window.removeEventListener('online', again);
    retrying = false;
    saveRecord({ mode: answer, privacyOptionsRequired: facts.privacyOptionsRequired });
    apply(answer, facts.privacyOptionsRequired);
  };
  window.addEventListener('online', again);
}

// The menu entry's action: Google's privacy options form, then the mode follows the answer.
// Resolves with the mode now in force, and whether it changed.
export async function openPrivacyOptions(): Promise<{ mode: PlayMode; changed: boolean }> {
  const before = playModeNow();
  try {
    await AdMob.showPrivacyOptionsForm();
    const facts = factsOf(await within(AdMob.requestConsentInfo(requestOptions()), ADS.consent.waitMs));
    const answer = modeFromConsent(facts);
    if (answer) {
      saveRecord({ mode: answer, privacyOptionsRequired: facts.privacyOptionsRequired });
      apply(answer, facts.privacyOptionsRequired);
      return { mode: answer, changed: answer !== before };
    }
  } catch {
    // The form or the answer failed: the mode stays as it was.
  }
  return { mode: before, changed: false };
}
